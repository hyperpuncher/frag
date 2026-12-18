import {
	_dval,
	_sval,
	type DatastarTimingModifier,
	formatDatastarModifiers,
	isDatastarObjectAttr,
	isModifiableRunAttr,
	normalizeDataAttr,
} from "../datastar";
import { escapeAttr } from "../escape";
type ExprTransformer = (
	code: string,
	used: UsedHelpers,
	baseScope: ReadonlySet<string>,
) => string;

import {
	canStartRegex,
	emitParts,
	findMatchingBrace,
	findTopLevelOp,
	importsFrom,
	isIdentPart,
	isIdentStart,
	isSimpleIdent,
	isStandaloneStart,
	isWhitespace,
	parseCallArgs,
	parseObjectProps,
	parseStaticLiteral,
	parseStringLiteral,
	type Part,
	pushStatic,
	readIdent,
	skipComment,
	skipNonCode,
	skipRegex,
	skipString,
	skipTemplate,
	skipWs,
	splitTopLevel,
	stripOuterParens,
	type UsedHelpers,
} from "./scanner";

type ParsedDatastarArrow = {
	body: string;
	isBlock: boolean;
	paramNames: string[];
	renames: Map<string, string> | null;
};

type BlockWrapMode = "none" | "return-iife" | "iife";

/**
 * Datastar attributes whose plugin sets `returnsValue: true`.
 * Datastar's `genRx` splits these on `;` and wraps the last segment in `return (...)`,
 * unless the expression starts with `return `. Block-bodied arrows on these attributes
 * compile to `return (() => { ... })()` so statements like `if (...) { ...; }` parse cleanly.
 */
const RETURNS_VALUE_ATTRS = new Set([
	"data-on-signal-patch",
	"data-text",
	"data-show",
	"data-attr",
	"data-class",
	"data-style",
	"data-computed",
	"data-signals",
	"data-animate",
	"data-custom-validity",
	"data-replace-url",
	"data-view-transition",
	"data-persist",
	"data-query-string",
	"data-if",
	"data-else-if",
]);

function isReturnsValueAttr(key: string): boolean {
	const noMod = key.split("__", 1)[0]!;
	const base = noMod.split(":", 1)[0]!;
	return RETURNS_VALUE_ATTRS.has(base);
}

const FRAG_AMBIENT_EXPORTS = new Set([
	"$",
	"$$",
	"ds",
	"raw",
	"render",
	"doctype",
	"Fragment",
]);

const BROWSER_GLOBALS = new Set([
	"window",
	"document",
	"evt",
	"el",
	"self",
	"globalThis",
	"navigator",
	"location",
	"history",
	"localStorage",
	"sessionStorage",
	"console",
]);

const DEFAULT_SERVER_SCOPE: ReadonlySet<string> = new Set(["Bun"]);

/** Extracts bound variable names from a JS destructuring/parameter pattern. */
export function extractPatternNames(pattern: string, out: string[]): void {
	let trimmed = pattern.trim();
	if (!trimmed) return;
	if (trimmed.startsWith("...")) {
		trimmed = trimmed.slice(3).trim();
	}
	// Strip default value `= expr` at depth 0
	const eqIdx = findTopLevelOp(trimmed, "=");
	if (eqIdx !== -1) {
		trimmed = trimmed.slice(0, eqIdx).trim();
	}
	if (!trimmed) return;
	if (isSimpleIdent(trimmed)) {
		out.push(trimmed);
		return;
	}
	if (trimmed.charCodeAt(0) === 91 && trimmed.charCodeAt(trimmed.length - 1) === 93) {
		for (const item of splitTopLevel(trimmed.slice(1, -1))) {
			extractPatternNames(item, out);
		}
		return;
	}
	if (trimmed.charCodeAt(0) === 123 && trimmed.charCodeAt(trimmed.length - 1) === 125) {
		for (const item of splitTopLevel(trimmed.slice(1, -1))) {
			const s = item.trim();
			if (!s) continue;
			if (s.startsWith("...")) {
				extractPatternNames(s.slice(3), out);
				continue;
			}
			const colon = findTopLevelOp(s, ":");
			if (colon !== -1) {
				extractPatternNames(s.slice(colon + 1), out);
			} else {
				extractPatternNames(s, out);
			}
		}
	}
}

const IMPORT_FROM_RE = /\bfrom\s*["']/g;

function readBindingDecl(code: string, start: number, out: string[]): number {
	if (start >= code.length) return start;
	const ch = code.charCodeAt(start);
	if (ch === 123 || ch === 91) {
		const patEnd =
			ch === 123
				? findMatchingBrace(code, start)
				: (parseCallArgs(code, start)?.end ?? start + 1);
		extractPatternNames(code.slice(start, patEnd), out);
		return patEnd;
	}
	if (isIdentStart(ch)) {
		const id = readIdent(code, start);
		out.push(id.ident);
		return id.end;
	}
	return start;
}

/**
 * Collects top-level bindings across an entire transpiled JS module
 * (`import`, `function`, `class`, `const`/`let`/`var`), skipping nested blocks.
 * Captures hoisted functions and bottom-of-file helpers referenced by earlier components.
 */
export function collectModuleScope(
	code: string,
	baseScope: ReadonlySet<string> = DEFAULT_SERVER_SCOPE,
): Set<string> {
	const names = new Set<string>(baseScope);
	const addName = (n: string) => {
		if (n && !FRAG_AMBIENT_EXPORTS.has(n)) names.add(n);
	};
	let i = 0;

	while (i < code.length) {
		const skipped = skipNonCode(code, i);
		if (skipped !== -1) {
			i = skipped;
			continue;
		}
		const ch = code.charCodeAt(i);
		if (ch === 123) {
			i = findMatchingBrace(code, i);
			continue;
		}
		if (ch === 40 || ch === 91) {
			i = parseCallArgs(code, i)?.end ?? i + 1;
			continue;
		}

		if (
			isIdentStart(ch) &&
			(i === 0 ||
				(!isIdentPart(code.charCodeAt(i - 1)) && code.charCodeAt(i - 1) !== 46))
		) {
			const { ident, end } = readIdent(code, i);
			const after = skipWs(code, end);

			if (ident === "import") {
				const c = code.charCodeAt(after);
				if (c !== 40 && c !== 34 && c !== 39) {
					IMPORT_FROM_RE.lastIndex = after;
					const fromMatch = IMPORT_FROM_RE.exec(code);
					if (fromMatch) {
						const clause = code.slice(after, fromMatch.index).trim();
						const braceStart = clause.indexOf("{");
						const braceEnd = clause.lastIndexOf("}");
						if (braceStart !== -1 && braceEnd > braceStart) {
							for (const spec of clause
								.slice(braceStart + 1, braceEnd)
								.split(",")) {
								const s = spec.trim();
								if (!s) continue;
								const asParts = s.split(/\s+as\s+/);
								const local = (asParts[1] ?? asParts[0]!).trim();
								if (isSimpleIdent(local)) addName(local);
							}
						}
						const prefix = (
							braceStart !== -1 ? clause.slice(0, braceStart) : clause
						)
							.replace(/,\s*$/, "")
							.trim();
						if (prefix.startsWith("*")) {
							const ns = prefix.replace(/^\*\s+as\s+/, "").trim();
							if (isSimpleIdent(ns)) addName(ns);
						} else if (isSimpleIdent(prefix)) {
							addName(prefix);
						}
						i = fromMatch.index + 4;
						continue;
					}
				}
			} else if (ident === "function") {
				let j = after;
				if (code.charCodeAt(j) === 42) j = skipWs(code, j + 1);
				if (j < code.length && isIdentStart(code.charCodeAt(j))) {
					const fn = readIdent(code, j);
					addName(fn.ident);
					i = fn.end;
					continue;
				}
			} else if (ident === "class") {
				if (after < code.length && isIdentStart(code.charCodeAt(after))) {
					const cls = readIdent(code, after);
					addName(cls.ident);
					i = cls.end;
					continue;
				}
			} else if (ident === "const" || ident === "let" || ident === "var") {
				const bound: string[] = [];
				const next = readBindingDecl(code, after, bound);
				if (next !== after) {
					for (const n of bound) addName(n);
					i = next;
					continue;
				}
			}

			i = end;
			continue;
		}

		i++;
	}

	return names;
}

export function collectScopeAt(
	code: string,
	targetOffset: number,
	baseScope: ReadonlySet<string>,
): Set<string> {
	const frames: Array<{ closePos: number; names: string[] }> = [
		{ closePos: code.length, names: [...baseScope] },
	];
	let i = 0;

	const addToTop = (names: string[]) => {
		const top = frames[frames.length - 1]!;
		for (const n of names) {
			if (n && !FRAG_AMBIENT_EXPORTS.has(n)) top.names.push(n);
		}
	};

	while (i < targetOffset) {
		while (frames.length > 1 && i >= frames[frames.length - 1]!.closePos) {
			frames.pop();
		}
		const skipped = skipNonCode(code, i);
		if (skipped !== -1) {
			i = skipped;
			continue;
		}
		const ch = code.charCodeAt(i);

		// Skip sibling brace blocks that close before targetOffset
		if (ch === 123) {
			const end = findMatchingBrace(code, i);
			if (targetOffset >= end) {
				i = end;
				continue;
			}
			frames.push({ closePos: end, names: [] });
			i++;
			continue;
		}

		// Arrow function with parenthesized params: `(a, b) => ...`
		if (ch === 40) {
			const parsed = parseCallArgs(code, i);
			if (parsed) {
				const after = skipWs(code, parsed.end);
				if (code.startsWith("=>", after)) {
					const bodyStart = skipWs(code, after + 2);
					const bodyEnd =
						code.charCodeAt(bodyStart) === 123
							? findMatchingBrace(code, bodyStart)
							: findArrowExprEnd(code, bodyStart);
					if (targetOffset >= bodyEnd) {
						i = bodyEnd;
						continue;
					}
					const paramNames: string[] = [];
					for (const p of parsed.args) extractPatternNames(p, paramNames);
					frames.push({
						closePos: bodyEnd,
						names: paramNames.filter((n) => !FRAG_AMBIENT_EXPORTS.has(n)),
					});
					i = code.charCodeAt(bodyStart) === 123 ? bodyStart + 1 : bodyStart;
					continue;
				}
			}
			i++;
			continue;
		}

		if (
			isIdentStart(ch) &&
			(i === 0 ||
				(!isIdentPart(code.charCodeAt(i - 1)) && code.charCodeAt(i - 1) !== 46))
		) {
			const { ident, end } = readIdent(code, i);

			// Bare arrow param: `item => ...`
			const afterIdent = skipWs(code, end);
			if (code.startsWith("=>", afterIdent)) {
				const bodyStart = skipWs(code, afterIdent + 2);
				const bodyEnd =
					code.charCodeAt(bodyStart) === 123
						? findMatchingBrace(code, bodyStart)
						: findArrowExprEnd(code, bodyStart);
				if (targetOffset >= bodyEnd) {
					i = bodyEnd;
					continue;
				}
				frames.push({
					closePos: bodyEnd,
					names: FRAG_AMBIENT_EXPORTS.has(ident) ? [] : [ident],
				});
				i = code.charCodeAt(bodyStart) === 123 ? bodyStart + 1 : bodyStart;
				continue;
			}

			// `function name(params) { ... }`
			if (ident === "function") {
				let j = afterIdent;
				if (code.charCodeAt(j) === 42) j = skipWs(code, j + 1);
				if (j < code.length && isIdentStart(code.charCodeAt(j))) {
					const fnName = readIdent(code, j);
					addToTop([fnName.ident]);
					j = skipWs(code, fnName.end);
				}
				if (code.charCodeAt(j) === 40) {
					const parsed = parseCallArgs(code, j);
					if (parsed) {
						const bracePos = skipWs(code, parsed.end);
						if (code.charCodeAt(bracePos) === 123) {
							const bodyEnd = findMatchingBrace(code, bracePos);
							if (targetOffset >= bodyEnd) {
								i = bodyEnd;
								continue;
							}
							const paramNames: string[] = [];
							for (const p of parsed.args)
								extractPatternNames(p, paramNames);
							frames.push({
								closePos: bodyEnd,
								names: paramNames.filter(
									(n) => !FRAG_AMBIENT_EXPORTS.has(n),
								),
							});
							i = bracePos + 1;
							continue;
						}
					}
				}
			}

			// `const` / `let` / `var` declarations
			if (ident === "const" || ident === "let" || ident === "var") {
				const names: string[] = [];
				const next = readBindingDecl(code, afterIdent, names);
				if (next !== afterIdent) {
					addToTop(names);
					i = next;
					continue;
				}
			}

			i = end;
			continue;
		}

		i++;
	}

	const out = new Set<string>();
	for (const frame of frames) {
		for (const n of frame.names) out.add(n);
	}
	return out;
}

/** Collects local variable names declared inside a Datastar arrow body (including inner callbacks). */
function collectArrowLocals(body: string, paramNames: readonly string[]): Set<string> {
	const locals = new Set<string>(paramNames);
	let i = 0;
	while (i < body.length) {
		const skipped = skipNonCode(body, i);
		if (skipped !== -1) {
			i = skipped;
			continue;
		}
		const ch = body.charCodeAt(i);
		if (ch === 40) {
			const parsed = parseCallArgs(body, i);
			if (parsed) {
				const after = skipWs(body, parsed.end);
				if (body.startsWith("=>", after)) {
					const names: string[] = [];
					for (const p of parsed.args) extractPatternNames(p, names);
					for (const n of names) locals.add(n);
				}
			}
			i++;
			continue;
		}
		if (
			isIdentStart(ch) &&
			(i === 0 ||
				(!isIdentPart(body.charCodeAt(i - 1)) && body.charCodeAt(i - 1) !== 46))
		) {
			const { ident, end } = readIdent(body, i);
			const after = skipWs(body, end);
			if (body.startsWith("=>", after)) {
				locals.add(ident);
			} else if (ident === "const" || ident === "let" || ident === "var") {
				const names: string[] = [];
				readBindingDecl(body, after, names);
				for (const n of names) locals.add(n);
			}
			i = end;
			continue;
		}
		i++;
	}
	return locals;
}

function exprHasIdent(
	expr: string,
	match: (ident: string) => boolean,
	checkDatastar = false,
): boolean {
	let i = 0;
	while (i < expr.length) {
		const ch = expr.charCodeAt(i);
		if (ch === 34 || ch === 39) {
			i = skipString(expr, i);
			continue;
		}
		if (ch === 96) {
			const end = skipTemplate(expr, i);
			const tpl = expr.slice(i + 1, end - 1);
			let t = 0;
			while (t < tpl.length) {
				if (tpl.charCodeAt(t) === 92) {
					t += 2;
					continue;
				}
				if (tpl.charCodeAt(t) === 36 && tpl.charCodeAt(t + 1) === 123) {
					const close = findMatchingBrace(tpl, t + 1);
					if (exprHasIdent(tpl.slice(t + 2, close - 1), match, checkDatastar)) {
						return true;
					}
					t = close;
					continue;
				}
				t++;
			}
			i = end;
			continue;
		}
		const skipped = skipNonCode(expr, i);
		if (skipped !== -1) {
			i = skipped;
			continue;
		}
		if (isStandaloneStart(expr, i)) {
			if (checkDatastar) {
				if (
					ch === 36 &&
					(expr.startsWith("$.", i) || expr.startsWith("$$.", i))
				) {
					return true;
				}
				if (ch === 100 && expr.startsWith("ds.", i)) return true;
			}
			if (isIdentStart(ch)) {
				const { ident, end } = readIdent(expr, i);
				if (expr.charCodeAt(skipWs(expr, end)) !== 58 && match(ident)) {
					return true;
				}
				i = end;
				continue;
			}
		}
		i++;
	}
	return false;
}

function hasCodeSemicolon(expr: string): boolean {
	if (!expr.includes(";")) return false;
	let i = 0;
	while (i < expr.length) {
		const skipped = skipNonCode(expr, i);
		if (skipped !== -1) {
			i = skipped;
			continue;
		}
		if (expr.charCodeAt(i) === 59) return true;
		i++;
	}
	return false;
}

function exprUsesBrowser(expr: string, browserLocals: ReadonlySet<string>): boolean {
	let innerLocals: Set<string> | undefined;
	return exprHasIdent(
		expr,
		(id) =>
			BROWSER_GLOBALS.has(id) ||
			(browserLocals.has(id) &&
				!(innerLocals ??= collectArrowLocals(expr, [])).has(id)),
		true,
	);
}

function exprUsesServer(expr: string, serverScope: ReadonlySet<string>): boolean {
	return exprHasIdent(expr, (id) => serverScope.has(id));
}

/** Extends a server identifier through pure-server `.prop`, `?.prop`, `(args)`, `[idx]` chains. */
function scanServerChainEnd(
	body: string,
	startEnd: number,
	browserLocals: ReadonlySet<string>,
): number {
	let end = startEnd;
	while (end < body.length) {
		const ws = skipWs(body, end);
		// `.prop` or `?.prop`
		if (
			body.charCodeAt(ws) === 46 ||
			(body.charCodeAt(ws) === 63 && body.charCodeAt(ws + 1) === 46)
		) {
			const dotEnd = body.charCodeAt(ws) === 63 ? ws + 2 : ws + 1;
			const propStart = skipWs(body, dotEnd);
			if (
				body.charCodeAt(ws) === 63 &&
				(body.charCodeAt(propStart) === 40 || body.charCodeAt(propStart) === 91)
			) {
				const parsed = parseCallArgs(body, propStart);
				if (
					parsed &&
					!exprUsesBrowser(body.slice(propStart, parsed.end), browserLocals)
				) {
					end = parsed.end;
					continue;
				}
				break;
			}
			if (propStart < body.length && isIdentStart(body.charCodeAt(propStart))) {
				const prop = readIdent(body, propStart);
				const afterProp = skipWs(body, prop.end);
				// If followed by `(`, check whether the call args reference browser state
				if (body.charCodeAt(afterProp) === 40) {
					const call = parseCallArgs(body, afterProp);
					if (
						call &&
						!exprUsesBrowser(body.slice(afterProp, call.end), browserLocals)
					) {
						end = call.end;
						continue;
					}
					break;
				}
				end = prop.end;
				continue;
			}
			break;
		}
		// Direct call `fn(args)` or computed access `arr[idx]`
		if (body.charCodeAt(ws) === 40 || body.charCodeAt(ws) === 91) {
			const parsed = parseCallArgs(body, ws);
			if (parsed && !exprUsesBrowser(body.slice(ws, parsed.end), browserLocals)) {
				end = parsed.end;
				continue;
			}
			break;
		}
		break;
	}
	return end;
}

export function parseDatastarArrow(
	expr: string,
	isEvent: boolean,
): ParsedDatastarArrow | null {
	const trimmed = expr.trim();
	const paramNames: string[] = [];
	let i = 0;

	if (trimmed.charCodeAt(0) === 40) {
		const parsedParams = parseCallArgs(trimmed, 0);
		if (!parsedParams || parsedParams.args.length > (isEvent ? 2 : 1)) {
			return null;
		}
		for (const arg of parsedParams.args) {
			const name = arg.trim();
			if (!isSimpleIdent(name)) return null;
			paramNames.push(name);
		}
		i = parsedParams.end;
	} else if (trimmed.length > 0 && isIdentStart(trimmed.charCodeAt(0))) {
		let j = 1;
		while (j < trimmed.length && isIdentPart(trimmed.charCodeAt(j))) j++;
		paramNames.push(trimmed.slice(0, j));
		i = j;
	} else {
		return null;
	}

	while (i < trimmed.length && isWhitespace(trimmed.charCodeAt(i))) {
		i++;
	}
	if (!trimmed.startsWith("=>", i)) {
		return null;
	}
	i += 2;
	while (i < trimmed.length && isWhitespace(trimmed.charCodeAt(i))) {
		i++;
	}

	const rawBody = trimmed.slice(i).trim();
	let body: string;
	let isBlock = false;
	if (
		rawBody.charCodeAt(0) === 123 &&
		rawBody.charCodeAt(rawBody.length - 1) === 125 &&
		findMatchingBrace(rawBody, 0) === rawBody.length
	) {
		// Object literal return `() => ({ a: 1 })` is parenthesized; bare `{ ... }` is a block body.
		body = rawBody.slice(1, -1).trim();
		isBlock = true;
	} else {
		body = stripOuterParens(rawBody);
	}

	const targets = isEvent ? ["evt", "el"] : ["el"];
	let renames: Map<string, string> | null = null;
	for (let p = 0; p < paramNames.length; p++) {
		const from = paramNames[p]!;
		const to = targets[p]!;
		if (from !== to && !from.startsWith("_")) {
			if (!renames) renames = new Map();
			renames.set(from, to);
		}
	}

	return { body, isBlock, paramNames, renames };
}

export function compileDatastarBodyInto(
	arrow: ParsedDatastarArrow,
	parts: Part[],
	used: UsedHelpers,
	serverScope: ReadonlySet<string>,
	escapeQuotesForAttr: boolean,
	transform: ExprTransformer,
	wrapBlock: BlockWrapMode = "none",
): void {
	const { body, isBlock, paramNames, renames } = arrow;
	if (isBlock && wrapBlock !== "none") {
		pushStatic(parts, wrapBlock === "return-iife" ? "return (() => { " : "(() => { ");
	} else if (!isBlock && wrapBlock === "return-iife" && hasCodeSemicolon(body)) {
		pushStatic(parts, "return ");
	}
	const browserLocals = collectArrowLocals(body, paramNames);
	let effectiveServer: Set<string> | null = null;
	for (const name of serverScope) {
		if (!browserLocals.has(name) && !BROWSER_GLOBALS.has(name)) {
			if (!effectiveServer) effectiveServer = new Set();
			effectiveServer.add(name);
		}
	}
	let chunk = "";
	let i = 0;

	const flush = () => {
		if (chunk) {
			pushStatic(parts, escapeQuotesForAttr ? escapeAttr(chunk) : chunk);
			chunk = "";
		}
	};

	const emitServerExpr = (expr: string) => {
		const lit = parseStaticLiteral(expr);
		if (lit.ok) {
			chunk += escapeQuotesForAttr ? _dval(lit.value) : _sval(lit.value);
			return;
		}
		flush();
		const transformed = transform(expr, used, serverScope);
		if (escapeQuotesForAttr) {
			used.add("_dval as __dv");
			parts.push({ kind: "dynamic", code: `__dv(${transformed})` });
		} else {
			used.add("_sval as __sv");
			parts.push({ kind: "dynamic", code: `__sv(${transformed})` });
		}
	};

	while (i < body.length) {
		const ch = body.charCodeAt(i);

		if (ch === 34 || ch === 39) {
			const end = skipString(body, i);
			const rawStr = body.slice(i, end);
			// Prefer single-quoted JS strings in Datastar expressions to avoid &quot; in HTML attributes
			if (ch === 34 && !rawStr.includes("'")) {
				chunk += "'" + rawStr.slice(1, -1).replaceAll('\\"', '"') + "'";
			} else {
				chunk += rawStr;
			}
			i = end;
			continue;
		}
		if (ch === 96) {
			const end = skipTemplate(body, i);
			const tpl = body.slice(i, end);
			if (
				effectiveServer &&
				tpl.includes("${") &&
				exprUsesServer(tpl, effectiveServer) &&
				!exprUsesBrowser(tpl, browserLocals)
			) {
				emitServerExpr(tpl);
			} else {
				chunk += tpl;
			}
			i = end;
			continue;
		}
		if (ch === 47) {
			const next = body.charCodeAt(i + 1);
			if (next === 47 || next === 42) {
				i = skipComment(body, i);
				continue;
			}
			if (canStartRegex(body, i)) {
				const end = skipRegex(body, i);
				chunk += body.slice(i, end);
				i = end;
				continue;
			}
		}

		// Collapse multiline indentation safely outside strings/templates
		if (ch === 10 || ch === 13) {
			while (i < body.length && isWhitespace(body.charCodeAt(i))) {
				i++;
			}
			if (chunk.length > 0 && chunk.charCodeAt(chunk.length - 1) !== 32) {
				chunk += " ";
			}
			continue;
		}

		const prevIsIdent = i > 0 && isIdentPart(body.charCodeAt(i - 1));
		const prevIsDot = i > 0 && body.charCodeAt(i - 1) === 46;

		if (
			!prevIsIdent &&
			!prevIsDot &&
			ch === 100 &&
			body.startsWith("ds.", i) &&
			i + 3 < body.length &&
			isIdentStart(body.charCodeAt(i + 3))
		) {
			chunk += "@";
			i += 3;
			continue;
		}

		if (
			!prevIsIdent &&
			!prevIsDot &&
			ch === 36 &&
			body.startsWith("$$.", i) &&
			i + 3 < body.length &&
			isIdentStart(body.charCodeAt(i + 3))
		) {
			chunk += "$$";
			i += 3;
			continue;
		}

		if (
			!prevIsIdent &&
			!prevIsDot &&
			ch === 36 &&
			body.startsWith("$.", i) &&
			i + 2 < body.length &&
			isIdentStart(body.charCodeAt(i + 2))
		) {
			chunk += "$";
			i += 2;
			continue;
		}

		if (!prevIsIdent && !prevIsDot && isIdentStart(ch)) {
			const { ident, end } = readIdent(body, i);
			const nextWs = skipWs(body, end);
			const isObjKey = body.charCodeAt(nextWs) === 58;

			if (!isObjKey && renames) {
				const mapped = renames.get(ident);
				if (mapped) {
					chunk += mapped;
					i = end;
					continue;
				}
			}

			if (!isObjKey && effectiveServer?.has(ident)) {
				const chainEnd = scanServerChainEnd(body, end, browserLocals);
				if (DEFAULT_SERVER_SCOPE.has(ident)) {
					const after = skipWs(body, chainEnd);
					const nextCh = body.charCodeAt(after);
					if (
						chainEnd === end ||
						nextCh === 46 ||
						nextCh === 40 ||
						nextCh === 91 ||
						(nextCh === 63 && body.charCodeAt(after + 1) === 46)
					) {
						throw new Error(
							`frag: cannot serialize server global "${ident}" into a Datastar expression. Call "${ident}" with server-only arguments or hoist the result to a local const.`,
						);
					}
				}
				const captured = body.slice(i, chainEnd);
				// Preserve shorthand object property: `{ id }` -> `{ id: __dv(id) }`
				if (chainEnd === end) {
					let p = i - 1;
					while (p >= 0 && isWhitespace(body.charCodeAt(p))) p--;
					const prevCh = p >= 0 ? body.charCodeAt(p) : 0;
					const nextCh = body.charCodeAt(nextWs);
					if (
						(prevCh === 123 || prevCh === 44) &&
						(nextCh === 44 || nextCh === 125)
					) {
						chunk += ident + ": ";
					}
				}
				emitServerExpr(captured);
				i = chainEnd;
				continue;
			}

			chunk += ident;
			i = end;
			continue;
		}

		chunk += body[i];
		i++;
	}

	flush();
	if (isBlock && wrapBlock !== "none") {
		pushStatic(parts, " })()");
	}
}

export function compileDatastarAttrInto(
	rawKey: string,
	valueExpr: string,
	parts: Part[],
	used: UsedHelpers,
	serverScope: ReadonlySet<string>,
	transform: ExprTransformer,
): boolean {
	const key = normalizeDataAttr(rawKey);
	const isEvent = key.startsWith("data-on:");
	const blockWrap: BlockWrapMode = isReturnsValueAttr(key) ? "return-iife" : "none";
	const arrow = parseDatastarArrow(valueExpr, isEvent);
	if (arrow !== null) {
		pushStatic(parts, " " + key + '="');
		compileDatastarBodyInto(
			arrow,
			parts,
			used,
			serverScope,
			true,
			transform,
			blockWrap,
		);
		pushStatic(parts, '"');
		return true;
	}

	// 2a. Typed modifier config for all modifier-bearing Datastar run attributes
	if (isModifiableRunAttr(key)) {
		const entries = parseObjectProps(valueExpr);
		if (entries && entries.some((e) => e.key === "run")) {
			const cfg: Record<string, unknown> = {};
			let runExpr: string | null = null;
			let allStaticMods = true;

			for (const entry of entries) {
				if (entry.key === "run") {
					runExpr = entry.value;
					continue;
				}
				const lit = parseStaticLiteral(entry.value);
				if (lit.ok) {
					cfg[entry.key] = lit.value;
					continue;
				}
				const nested = parseObjectProps(entry.value);
				if (nested) {
					const obj: Record<string, unknown> = {};
					for (const ne of nested) {
						const nlit = parseStaticLiteral(ne.value);
						if (!nlit.ok) {
							allStaticMods = false;
							break;
						}
						obj[ne.key] = nlit.value;
					}
					if (!allStaticMods) break;
					cfg[entry.key] = obj as DatastarTimingModifier;
					continue;
				}
				allStaticMods = false;
				break;
			}

			if (allStaticMods && runExpr !== null) {
				const fullKey = key + formatDatastarModifiers(cfg);
				const runArrow = parseDatastarArrow(runExpr, isEvent);
				if (runArrow !== null) {
					pushStatic(parts, " " + fullKey + '="');
					compileDatastarBodyInto(
						runArrow,
						parts,
						used,
						serverScope,
						true,
						transform,
						blockWrap,
					);
					pushStatic(parts, '"');
					return true;
				}
				const runLit = parseStaticLiteral(runExpr);
				if (runLit.ok && typeof runLit.value === "string") {
					pushStatic(
						parts,
						" " + fullKey + '="' + escapeAttr(runLit.value) + '"',
					);
					return true;
				}
				const rewrittenRun = runExpr.includes("=>")
					? rewriteNestedDatastarArrows(
							runExpr,
							isEvent,
							used,
							serverScope,
							transform,
							blockWrap,
						)
					: runExpr;
				used.add("_attr as __fa");
				parts.push({
					kind: "dynamic",
					code: `__fa(${JSON.stringify(fullKey)}, ${transform(rewrittenRun, used, serverScope)})`,
				});
				return true;
			}
		}
	}

	if (isDatastarObjectAttr(key)) {
		const entries = parseObjectProps(valueExpr);
		if (entries && entries.length > 0) {
			const innerParts: Part[] = [];
			let first = true;
			let needsReturn = false;

			for (const entry of entries) {
				const entryArrow = parseDatastarArrow(entry.value, false);
				const entryLit =
					entryArrow === null ? parseStaticLiteral(entry.value) : null;

				if (
					entryLit?.ok &&
					(entryLit.value === null || entryLit.value === undefined)
				) {
					continue;
				}
				if (entryArrow === null && !entryLit?.ok) {
					return false;
				}

				const safeKey = entry.key.replaceAll("\\", "\\\\").replaceAll("'", "\\'");
				if (!first) {
					pushStatic(innerParts, ",");
				}
				first = false;
				pushStatic(innerParts, "'" + safeKey + "':");

				if (entryArrow !== null) {
					if (entryArrow.isBlock || hasCodeSemicolon(entryArrow.body)) {
						needsReturn = true;
					}
					compileDatastarBodyInto(
						entryArrow,
						innerParts,
						used,
						serverScope,
						true,
						transform,
						"iife",
					);
				} else if (entryLit?.ok) {
					pushStatic(innerParts, escapeAttr(String(entryLit.value)));
				}
			}

			pushStatic(parts, " " + key + (needsReturn ? '="return {' : '="{'));
			for (const p of innerParts) {
				if (p.kind === "static") {
					pushStatic(parts, p.value);
				} else {
					parts.push(p);
				}
			}
			pushStatic(parts, '}"');
			return true;
		}
	}

	// 3. Conditional expression with a Datastar arrow: `cond && (() => ...)` or `cond ? (el) => ... : undefined`
	if (valueExpr.includes("=>")) {
		const rewritten = rewriteNestedDatastarArrows(
			valueExpr,
			isEvent,
			used,
			serverScope,
			transform,
			blockWrap,
		);
		if (rewritten !== valueExpr) {
			used.add("_attr as __fa");
			parts.push({
				kind: "dynamic",
				code: `__fa(${JSON.stringify(key)}, ${transform(rewritten, used, serverScope)})`,
			});
			return true;
		}
	}

	return false;
}

function findArrowExprEnd(expr: string, start: number): number {
	let i = start;
	let depth = 0;
	let ternaryDepth = 0;
	while (i < expr.length) {
		const skipped = skipNonCode(expr, i);
		if (skipped !== -1) {
			i = skipped;
			continue;
		}
		const ch = expr.charCodeAt(i);
		if (ch === 40 || ch === 91 || ch === 123) {
			depth++;
		} else if (ch === 41 || ch === 93 || ch === 125) {
			if (depth === 0) return i;
			depth--;
		} else if (depth === 0) {
			if (ch === 63) {
				// `?` (not `?.` or `??`)
				const next = expr.charCodeAt(i + 1);
				if (next !== 46 && next !== 63) ternaryDepth++;
			} else if (ch === 58) {
				if (ternaryDepth === 0) return i;
				ternaryDepth--;
			} else if (ch === 44) {
				return i;
			}
		}
		i++;
	}
	return i;
}

/** Replaces Datastar arrow functions inside a dynamic attr expression (e.g. `cond && (() => ...)` or `cond ? (el) => ... : undefined`). */
function rewriteNestedDatastarArrows(
	expr: string,
	isEvent: boolean,
	used: UsedHelpers,
	serverScope: ReadonlySet<string>,
	transform: ExprTransformer,
	wrapBlock: BlockWrapMode = "none",
): string {
	let out = "";
	let last = 0;
	let i = 0;
	while (i < expr.length) {
		const skipped = skipNonCode(expr, i);
		if (skipped !== -1) {
			i = skipped;
			continue;
		}
		const ch = expr.charCodeAt(i);
		if (ch === 40) {
			const parsed = parseCallArgs(expr, i);
			if (parsed) {
				// Case 1: parenthesized arrow `(() => ...)`
				if (parsed.args.length === 1) {
					const innerArrow = parseDatastarArrow(parsed.args[0]!, isEvent);
					if (innerArrow !== null) {
						const innerParts: Part[] = [];
						compileDatastarBodyInto(
							innerArrow,
							innerParts,
							used,
							serverScope,
							false,
							transform,
							wrapBlock,
						);
						out += expr.slice(last, i) + "(" + emitParts(innerParts) + ")";
						i = parsed.end;
						last = i;
						continue;
					}
				}
				// Case 2: unparenthesized arrow `(el) => ...` or `() => { ... }`
				let afterParams = parsed.end;
				while (
					afterParams < expr.length &&
					isWhitespace(expr.charCodeAt(afterParams))
				) {
					afterParams++;
				}
				if (expr.startsWith("=>", afterParams)) {
					let bodyStart = afterParams + 2;
					while (
						bodyStart < expr.length &&
						isWhitespace(expr.charCodeAt(bodyStart))
					) {
						bodyStart++;
					}
					const bodyEnd =
						expr.charCodeAt(bodyStart) === 123
							? findMatchingBrace(expr, bodyStart)
							: findArrowExprEnd(expr, bodyStart);
					const arrowText = expr.slice(i, bodyEnd);
					const innerArrow = parseDatastarArrow(arrowText, isEvent);
					if (innerArrow !== null) {
						const innerParts: Part[] = [];
						compileDatastarBodyInto(
							innerArrow,
							innerParts,
							used,
							serverScope,
							false,
							transform,
							wrapBlock,
						);
						out += expr.slice(last, i) + "(" + emitParts(innerParts) + ")";
						i = bodyEnd;
						last = i;
						continue;
					}
				}
			}
		}
		i++;
	}
	return out + expr.slice(last);
}

/**
 * Compiles `class={["base", cond && "active"]}` directly into string concatenation
 * with zero array allocation when there is at least one static base class.

/** Compiles `"data-*": (...) => ...` entries inside a fallback props expression (e.g. elements with dynamic spreads). */
export function rewriteDatastarPropsInExpr(
	expr: string,
	used: UsedHelpers,
	serverScope: ReadonlySet<string>,
	transform: ExprTransformer,
): string {
	let out = "";
	let last = 0;
	let i = 0;
	while (i < expr.length) {
		const ch = expr.charCodeAt(i);
		if (ch === 34 || ch === 39) {
			const keyEnd = skipString(expr, i);
			const key = parseStringLiteral(expr.slice(i, keyEnd));
			if (key !== null && key.startsWith("data-")) {
				let j = keyEnd;
				while (j < expr.length && isWhitespace(expr.charCodeAt(j))) j++;
				if (expr.charCodeAt(j) === 58) {
					j++;
					while (j < expr.length && isWhitespace(expr.charCodeAt(j))) j++;
					const valEnd = findArrowExprEnd(expr, j);
					const valExpr = expr.slice(j, valEnd).trim();
					const isEvent = key.startsWith("data-on:");
					const blockWrap: BlockWrapMode = isReturnsValueAttr(key)
						? "return-iife"
						: "none";
					const arrow = parseDatastarArrow(valExpr, isEvent);
					if (arrow !== null) {
						const innerParts: Part[] = [];
						compileDatastarBodyInto(
							arrow,
							innerParts,
							used,
							serverScope,
							false,
							transform,
							blockWrap,
						);
						out += expr.slice(last, j) + "(" + emitParts(innerParts) + ")";
						i = valEnd;
						last = i;
						continue;
					}
					if (valExpr.includes("=>")) {
						const rewritten = rewriteNestedDatastarArrows(
							valExpr,
							isEvent,
							used,
							serverScope,
							transform,
							blockWrap,
						);
						if (rewritten !== valExpr) {
							out += expr.slice(last, j) + rewritten;
							i = valEnd;
							last = i;
							continue;
						}
					}
				}
			}
			i = keyEnd;
			continue;
		}
		const skipped = skipNonCode(expr, i);
		if (skipped !== -1) {
			i = skipped;
			continue;
		}
		i++;
	}
	return out + expr.slice(last);
}

export function assertNoStrayAmbientRefs(
	code: string,
	source: string,
	importSource: string,
	filePath?: string,
): void {
	if (!code.includes("$.") && !code.includes("$$.") && !code.includes("ds.")) {
		return;
	}
	// Only guard files that import `$`, `$$`, or `ds` from frag
	if (!importsFrom(source, importSource, "\\$\\$?|ds")) {
		return;
	}
	const formatLoc = (offset: number): string => {
		let line = 1;
		let lastNl = -1;
		for (let k = 0; k < offset; k++) {
			if (code.charCodeAt(k) === 10) {
				line++;
				lastNl = k;
			}
		}
		const col = offset - lastNl;
		return filePath ? ` (${filePath}:${line}:${col})` : ` (line ${line}:${col})`;
	};
	let i = 0;
	while (i < code.length) {
		const skipped = skipNonCode(code, i);
		if (skipped !== -1) {
			i = skipped;
			continue;
		}
		const ch = code.charCodeAt(i);
		const prev = i > 0 ? code.charCodeAt(i - 1) : 0;
		if (!isIdentPart(prev) && prev !== 46) {
			if (
				ch === 100 &&
				code.startsWith("ds.", i) &&
				i + 3 < code.length &&
				isIdentStart(code.charCodeAt(i + 3))
			) {
				throw new SyntaxError(
					`frag: ds.<action> can only be used inside a data-* arrow or ds()${formatLoc(i)}`,
				);
			}
			if (ch === 36) {
				if (
					code.startsWith("$$.", i) &&
					i + 3 < code.length &&
					isIdentStart(code.charCodeAt(i + 3))
				) {
					throw new SyntaxError(
						`frag: $$ can only be used inside a data-* arrow or ds()${formatLoc(i)}`,
					);
				}
				if (
					code.startsWith("$.", i) &&
					i + 2 < code.length &&
					isIdentStart(code.charCodeAt(i + 2))
				) {
					throw new SyntaxError(
						`frag: $ can only be used inside a data-* arrow or ds()${formatLoc(i)}`,
					);
				}
			}
		}
		i++;
	}
}
