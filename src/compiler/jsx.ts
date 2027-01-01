import {
	isDatastarObjectAttr,
	isModifiableRunAttr,
	normalizeDataAttr,
} from "../datastar";
import { escapeAttr, escapeHtml } from "../escape";
import { _attr, isVoidElement } from "../html";
import {
	collectModuleScope,
	collectScopeAt,
	compileDatastarAttrInto,
	compileDatastarBodyInto,
	extractPatternNames,
	parseDatastarArrow,
	rewriteDatastarPropsInExpr,
} from "./datastar";
import {
	emitParts,
	findMatchingBrace,
	findTopLevelOp,
	isIdentPart,
	isSimpleIdent,
	isStandaloneStart,
	parseCallArgs,
	parseObjectProps,
	parseStaticLiteral,
	parseStaticValue,
	parseStringLiteral,
	type Part,
	pushStatic,
	skipNonCode,
	skipRegex,
	splitTopLevel,
	stripOuterParens,
	type UsedHelpers,
} from "./scanner";

export const FACTORY = "__frag_h";
export const FRAGMENT = "__frag_f";

// Characters that cannot appear at depth 0 before `.map(` in a standalone call receiver.
const DISALLOWED_MAP_PREFIX_CHARS = new Set([
	58, 44, 59, 61, 38, 124, 33, 43, 45, 42, 47, 37, 60, 62, 94, 126,
]);

function matchFactoryCall(expr: string): string[] | null {
	const trimmed = expr.trim();
	if (!trimmed.startsWith(FACTORY + "(")) {
		return null;
	}
	const parsed = parseCallArgs(trimmed, FACTORY.length);
	return parsed && parsed.end === trimmed.length ? parsed.args : null;
}

function compileClassArrayInto(
	valueExpr: string,
	parts: Part[],
	used: UsedHelpers,
): boolean {
	const trimmed = valueExpr.trim();
	if (trimmed.charCodeAt(0) !== 91 || trimmed.charCodeAt(trimmed.length - 1) !== 93) {
		return false;
	}
	const parsed = parseCallArgs(trimmed, 0);
	if (!parsed || parsed.end !== trimmed.length || parsed.args.length === 0) {
		return false;
	}

	const items: Array<
		{ kind: "static"; value: string } | { kind: "cond"; test: string; value: string }
	> = [];
	let hasStaticBase = false;

	for (const arg of parsed.args) {
		const lit = parseStaticLiteral(arg);
		if (lit.ok) {
			if (typeof lit.value === "string") {
				const cls = lit.value.trim();
				if (cls) {
					hasStaticBase = true;
					items.push({ kind: "static", value: cls });
				}
			}
			continue;
		}

		// Match `cond && "class-name"`
		const andIdx = findTopLevelOp(arg, "&&");
		if (andIdx !== -1) {
			const rhs = parseStringLiteral(arg.slice(andIdx + 2));
			if (rhs !== null) {
				const cls = rhs.trim();
				if (cls) {
					items.push({
						kind: "cond",
						test: arg.slice(0, andIdx).trim(),
						value: cls,
					});
				}
				continue;
			}
		}

		return false;
	}

	if (!hasStaticBase) {
		return false;
	}

	pushStatic(parts, ' class="');
	let first = true;
	for (const item of items) {
		if (item.kind === "static") {
			pushStatic(parts, (first ? "" : " ") + escapeAttr(item.value));
			first = false;
		} else {
			const cond = transformExpr(item.test, used);
			const prefix = first ? "" : " ";
			parts.push({
				kind: "dynamic",
				code: `(${cond} ? ${JSON.stringify(prefix + escapeAttr(item.value))} : "")`,
			});
			first = false;
		}
	}
	pushStatic(parts, '"');
	return true;
}

function compileElementInto(
	args: string[],
	parts: Part[],
	used: UsedHelpers,
	serverScope: ReadonlySet<string>,
): boolean {
	const tagExpr = args[0];
	const propsExpr = args[1] ?? "null";
	const childExprs = args.slice(2);
	if (!tagExpr) {
		return false;
	}

	if (tagExpr === FRAGMENT) {
		for (const child of childExprs) {
			compileChildInto(child, parts, used, serverScope);
		}
		return true;
	}

	const tag = parseStringLiteral(tagExpr);
	if (tag === null) {
		return false;
	}

	const props = parseObjectProps(propsExpr);
	if (props === null) {
		return false;
	}

	pushStatic(parts, "<" + tag);

	let propChildren: string | null = null;
	for (const prop of props) {
		if (prop.key === "children") {
			propChildren = prop.value;
			continue;
		}
		if (prop.key === "key") {
			continue;
		}
		const lit = parseStaticLiteral(prop.value);
		if (lit.ok) {
			pushStatic(parts, _attr(prop.key, lit.value));
			continue;
		}
		if (
			prop.key === "style" ||
			prop.key === "data-signals" ||
			prop.key.startsWith("data-signals__") ||
			prop.key.startsWith("data-signals:") ||
			prop.key === "data-preserve-attr"
		) {
			const staticVal = parseStaticValue(prop.value);
			if (staticVal.ok) {
				pushStatic(parts, _attr(prop.key, staticVal.value));
				continue;
			}
		}
		if (
			prop.key === "data-on-signal-patch-filter" ||
			prop.key === "data-json-signals" ||
			prop.key.startsWith("data-json-signals__")
		) {
			const entries = parseObjectProps(prop.value);
			if (entries) {
				const filterParts: string[] = [];
				let allStatic = true;
				for (const entry of entries) {
					if (entry.key !== "include" && entry.key !== "exclude") {
						allStatic = false;
						break;
					}
					const v = entry.value.trim();
					if (v.charCodeAt(0) === 47 && skipRegex(v, 0) === v.length) {
						filterParts.push(entry.key + ":" + v);
					} else {
						allStatic = false;
						break;
					}
				}
				if (allStatic && filterParts.length > 0) {
					const attrKey = normalizeDataAttr(prop.key);
					pushStatic(
						parts,
						" " +
							attrKey +
							'="' +
							escapeAttr("{" + filterParts.join(",") + "}") +
							'"',
					);
					continue;
				}
			}
		}
		if (
			prop.key.startsWith("data-") &&
			compileDatastarAttrInto(
				prop.key,
				prop.value,
				parts,
				used,
				serverScope,
				transformExpr,
			)
		) {
			continue;
		}

		if (prop.key === "class" && compileClassArrayInto(prop.value, parts, used)) {
			continue;
		}

		const transformed = transformExpr(prop.value, used, serverScope);
		if (prop.key === "class") {
			used.add("_cls as __fc");
			parts.push({ kind: "dynamic", code: `__fc(${transformed})` });
		} else if (prop.key === "style") {
			used.add("_sty as __fs");
			parts.push({ kind: "dynamic", code: `__fs(${transformed})` });
		} else if (!isSpecialDataAttr(prop.key)) {
			const attrKey = prop.key.startsWith("data-")
				? normalizeDataAttr(prop.key)
				: prop.key;
			used.add("_pa as __fp");
			parts.push({
				kind: "dynamic",
				code: `__fp(${JSON.stringify(" " + attrKey + '="')}, ${transformed})`,
			});
		} else {
			used.add("_attr as __fa");
			parts.push({
				kind: "dynamic",
				code: `__fa(${JSON.stringify(prop.key)}, ${transformed})`,
			});
		}
	}

	pushStatic(parts, ">");

	if (isVoidElement(tag)) {
		return true;
	}

	if (childExprs.length > 0) {
		for (const child of childExprs) {
			compileChildInto(child, parts, used, serverScope);
		}
	} else if (propChildren !== null) {
		compileChildInto(propChildren, parts, used, serverScope);
	}

	pushStatic(parts, "</" + tag + ">");
	return true;
}

function isSpecialDataAttr(key: string): boolean {
	if (!key.startsWith("data-")) {
		return false;
	}
	const norm = normalizeDataAttr(key);
	return (
		norm === "data-preserve-attr" ||
		norm === "data-on-signal-patch-filter" ||
		norm === "data-json-signals" ||
		norm.startsWith("data-json-signals__") ||
		norm === "data-signals" ||
		norm.startsWith("data-signals__") ||
		norm.startsWith("data-signals:") ||
		isModifiableRunAttr(norm) ||
		isDatastarObjectAttr(norm)
	);
}

/** Splits a top-level ternary `test ? cons : alt`, or returns null. */
function splitTopLevelTernary(
	code: string,
): { test: string; cons: string; alt: string } | null {
	let depth = 0;
	let qPos = -1;
	let ternaryDepth = 0;
	let i = 0;
	while (i < code.length) {
		const skipped = skipNonCode(code, i);
		if (skipped !== -1) {
			i = skipped;
			continue;
		}
		const ch = code.charCodeAt(i);
		if (ch === 40 || ch === 91 || ch === 123) {
			depth++;
		} else if (ch === 41 || ch === 93 || ch === 125) {
			depth--;
		} else if (depth === 0) {
			if (ch === 63) {
				// Ignore optional chaining `?.` and nullish coalescing `??`
				const next = code.charCodeAt(i + 1);
				if (next === 46 || next === 63) {
					i += 2;
					continue;
				}
				if (qPos === -1) {
					qPos = i;
				}
				ternaryDepth++;
			} else if (ch === 58 && ternaryDepth > 0) {
				ternaryDepth--;
				if (ternaryDepth === 0 && qPos !== -1) {
					return {
						test: code.slice(0, qPos).trim(),
						cons: code.slice(qPos + 1, i).trim(),
						alt: code.slice(i + 1).trim(),
					};
				}
			}
		}
		i++;
	}
	return null;
}

/** Compiles a single child branch directly into a JS string expression if it is static, a compiled JSX element, a compiled .map(), or a nested inline ternary. */
function compileInlineChildToString(
	expr: string,
	used: UsedHelpers,
	serverScope: ReadonlySet<string>,
): string | null {
	const unwrapped = stripOuterParens(expr);
	const nestedArgs = matchFactoryCall(unwrapped);
	if (nestedArgs) {
		const nestedParts: Part[] = [];
		if (compileElementInto(nestedArgs, nestedParts, used, serverScope)) {
			return emitParts(nestedParts);
		}
		return null;
	}
	const lit = parseStaticLiteral(unwrapped);
	if (lit.ok) {
		if (
			lit.value === null ||
			lit.value === undefined ||
			typeof lit.value === "boolean"
		) {
			return '""';
		}
		if (typeof lit.value === "string") {
			return JSON.stringify(escapeHtml(lit.value));
		}
		if (typeof lit.value === "number") {
			return JSON.stringify(String(lit.value));
		}
	}
	const mapped = compileMapChild(unwrapped, used, serverScope);
	if (mapped !== null) {
		return mapped;
	}
	const ternary = splitTopLevelTernary(unwrapped);
	if (ternary) {
		const consStr = compileInlineChildToString(ternary.cons, used, serverScope);
		const altStr = compileInlineChildToString(ternary.alt, used, serverScope);
		if (consStr !== null && altStr !== null) {
			const testCode = transformExpr(ternary.test, used, serverScope);
			return `(${testCode} ? ${consStr} : ${altStr})`;
		}
	}
	return null;
}

/** Inlines `arr.map((params) => <jsx>)` directly into `arr.map((params) => "...").join("")`. */
function compileMapChild(
	expr: string,
	used: UsedHelpers,
	serverScope: ReadonlySet<string>,
): string | null {
	const trimmed = stripOuterParens(expr);
	if (!trimmed.endsWith(")")) {
		return null;
	}
	// Find the top-level `.map(` whose closing `)` is the end of `trimmed`
	let depth = 0;
	let mapDotPos = -1;
	let mapArg: string | null = null;
	let i = 0;
	while (i < trimmed.length) {
		const skipped = skipNonCode(trimmed, i);
		if (skipped !== -1) {
			i = skipped;
			continue;
		}
		const ch = trimmed.charCodeAt(i);
		if (ch === 40 || ch === 91 || ch === 123) {
			depth++;
		} else if (ch === 41 || ch === 93 || ch === 125) {
			depth--;
		} else if (depth === 0) {
			// Reject expressions with a top-level operator before `.map(` (e.g. `cond ? a : arr.map(...)`, `cond && arr.map(...)`).
			if (
				(ch === 63 && trimmed.charCodeAt(i + 1) !== 46) ||
				DISALLOWED_MAP_PREFIX_CHARS.has(ch)
			) {
				return null;
			}
			if (
				ch === 46 &&
				trimmed.startsWith(".map(", i) &&
				(i === 0 || trimmed.charCodeAt(i - 1) !== 63)
			) {
				const parsed = parseCallArgs(trimmed, i + 4);
				if (parsed && parsed.end === trimmed.length && parsed.args.length === 1) {
					mapDotPos = i;
					mapArg = parsed.args[0]!;
					break;
				}
			}
		}
		i++;
	}
	if (mapDotPos === -1 || mapArg === null) {
		return null;
	}
	const cb = stripOuterParens(mapArg);
	if (cb.startsWith("async ") || cb.startsWith("async(")) {
		return null;
	}
	const arrowIdx = findTopLevelOp(cb, "=>");
	if (arrowIdx === -1) {
		return null;
	}
	const rawParams = cb.slice(0, arrowIdx).trim();
	const rawBody = cb.slice(arrowIdx + 2).trim();
	if (rawBody.startsWith("{")) {
		return null;
	}
	const bodyArgs = matchFactoryCall(stripOuterParens(rawBody));
	if (!bodyArgs) {
		return null;
	}
	const paramNames: string[] = [];
	if (rawParams.startsWith("(") && rawParams.endsWith(")")) {
		for (const item of splitTopLevel(rawParams.slice(1, -1))) {
			extractPatternNames(item, paramNames);
		}
	} else if (isSimpleIdent(rawParams)) {
		paramNames.push(rawParams);
	} else {
		return null;
	}
	const mapScope = new Set(serverScope);
	for (const name of paramNames) {
		mapScope.add(name);
	}
	const bodyParts: Part[] = [];
	if (!compileElementInto(bodyArgs, bodyParts, used, mapScope)) {
		return null;
	}
	const arrExpr = transformExpr(trimmed.slice(0, mapDotPos), used, serverScope);
	return `${arrExpr}.map(${rawParams} => ${emitParts(bodyParts)}).join("")`;
}

function compileChildInto(
	childExpr: string,
	parts: Part[],
	used: UsedHelpers,
	serverScope: ReadonlySet<string>,
): void {
	const unwrapped = stripOuterParens(childExpr);
	const nestedArgs = matchFactoryCall(unwrapped);
	if (nestedArgs) {
		const nestedParts: Part[] = [];
		if (compileElementInto(nestedArgs, nestedParts, used, serverScope)) {
			for (const p of nestedParts) {
				if (p.kind === "static") {
					pushStatic(parts, p.value);
				} else {
					parts.push(p);
				}
			}
			return;
		}
		// Function component in child position: render directly to string via _cr
		const tagExpr = nestedArgs[0]!;
		if (parseStringLiteral(tagExpr) === null) {
			const propsExpr = transformExpr(nestedArgs[1] ?? "null", used, serverScope);
			const childExprs = nestedArgs
				.slice(2)
				.map((c) => transformExpr(c, used, serverScope));
			used.add("_cr as __fcr");
			parts.push({
				kind: "dynamic",
				code: `__fcr(${[transformExpr(tagExpr, used, serverScope), propsExpr, ...childExprs].join(", ")})`,
			});
			return;
		}
	}

	const lit = parseStaticLiteral(unwrapped);
	if (lit.ok) {
		if (typeof lit.value === "string") {
			pushStatic(parts, escapeHtml(lit.value));
		} else if (typeof lit.value === "number") {
			pushStatic(parts, String(lit.value));
		}
		return;
	}

	// Inline `cond ? <a/> : <b/>` when both branches compile to strings
	const ternary = splitTopLevelTernary(unwrapped);
	if (ternary) {
		const consStr = compileInlineChildToString(ternary.cons, used, serverScope);
		const altStr = compileInlineChildToString(ternary.alt, used, serverScope);
		if (consStr !== null && altStr !== null) {
			const testCode = transformExpr(ternary.test, used, serverScope);
			parts.push({
				kind: "dynamic",
				code: `(${testCode} ? ${consStr} : ${altStr})`,
			});
			return;
		}
	}

	// Inline `cond && <jsx/>` and `cond && arr.map(...)` when the right-hand side compiles to a string
	const andIdx = findTopLevelOp(unwrapped, "&&", true);
	if (andIdx !== -1) {
		const rhs = stripOuterParens(unwrapped.slice(andIdx + 2).trim());
		const rhsArgs = matchFactoryCall(rhs);
		let rhsCode: string | null = null;
		if (rhsArgs) {
			const rhsParts: Part[] = [];
			if (compileElementInto(rhsArgs, rhsParts, used, serverScope)) {
				rhsCode = emitParts(rhsParts);
			}
		} else {
			rhsCode = compileMapChild(rhs, used, serverScope);
		}
		if (rhsCode !== null) {
			const lhsCode = transformExpr(
				unwrapped.slice(0, andIdx).trim(),
				used,
				serverScope,
			);
			parts.push({
				kind: "dynamic",
				code: `(${lhsCode} ? ${rhsCode} : "")`,
			});
			return;
		}
	}

	// Inline `items.map((item) => <jsx/>)` directly to `.join("")`
	const mapped = compileMapChild(unwrapped, used, serverScope);
	if (mapped !== null) {
		parts.push({ kind: "dynamic", code: mapped });
		return;
	}

	const transformed = transformExpr(childExpr, used, serverScope);
	used.add("render as __fn");
	parts.push({ kind: "dynamic", code: `__fn(${transformed})` });
}

function compileFactoryCall(
	args: string[],
	used: UsedHelpers,
	serverScope: ReadonlySet<string>,
): string {
	const parts: Part[] = [];
	if (compileElementInto(args, parts, used, serverScope)) {
		used.add("raw as __fr");
		return `__fr(${emitParts(parts)})`;
	}

	const tagExpr = args[0]!;
	const propsExpr = transformExpr(args[1] ?? "null", used, serverScope);
	const childExprs = args.slice(2).map((c) => transformExpr(c, used, serverScope));
	const tag = parseStringLiteral(tagExpr);

	if (tag !== null) {
		const compiledProps =
			propsExpr.includes("data-") && propsExpr.includes("=>")
				? rewriteDatastarPropsInExpr(propsExpr, used, serverScope, transformExpr)
				: propsExpr;
		used.add("_el as __fe");
		return `__fe(${[JSON.stringify(tag), compiledProps, ...childExprs].join(", ")})`;
	}

	used.add("_comp as __fk");
	return `__fk(${[transformExpr(tagExpr, used, serverScope), propsExpr, ...childExprs].join(", ")})`;
}

function transformTemplate(
	code: string,
	start: number,
	used: UsedHelpers,
	serverScope: ReadonlySet<string>,
): { out: string; end: number } {
	let out = "`";
	let i = start + 1;
	while (i < code.length) {
		const ch = code.charCodeAt(i);
		if (ch === 92) {
			out += code.slice(i, i + 2);
			i += 2;
			continue;
		}
		if (ch === 96) {
			return { out: out + "`", end: i + 1 };
		}
		if (ch === 36 && code.charCodeAt(i + 1) === 123) {
			const end = findMatchingBrace(code, i + 1);
			out +=
				"${" + transformExpr(code.slice(i + 2, end - 1), used, serverScope) + "}";
			i = end;
			continue;
		}
		out += code[i];
		i++;
	}
	return { out, end: code.length };
}

export function transformExpr(
	code: string,
	used: UsedHelpers,
	baseScope?: ReadonlySet<string>,
	hasFragRender = false,
): string {
	const hasFactory = code.includes(FACTORY + "(");
	const hasDs = code.includes("ds(");
	const hasRender = hasFragRender && hasFactory && code.includes("render(");
	if (!hasFactory && !hasDs) {
		return code;
	}
	const rootScope = baseScope ?? collectModuleScope(code);

	let out = "";
	let last = 0;
	let i = 0;

	while (i < code.length) {
		const ch = code.charCodeAt(i);
		if (ch === 96) {
			const tpl = transformTemplate(
				code,
				i,
				used,
				collectScopeAt(code, i, rootScope),
			);
			out += code.slice(last, i) + tpl.out;
			i = tpl.end;
			last = i;
			continue;
		}
		const skipped = skipNonCode(code, i);
		if (skipped !== -1) {
			i = skipped;
			continue;
		}

		// Unwrap `render(<el ...>)` directly to a plain string expression (no Html wrapper allocation)
		if (
			hasRender &&
			ch === 114 &&
			code.startsWith("render(", i) &&
			isStandaloneStart(code, i)
		) {
			const parsed = parseCallArgs(code, i + 6);
			if (parsed && parsed.args.length === 1) {
				const innerArgs = matchFactoryCall(stripOuterParens(parsed.args[0]!));
				if (innerArgs) {
					const scope = collectScopeAt(code, i, rootScope);
					const rParts: Part[] = [];
					if (compileElementInto(innerArgs, rParts, used, scope)) {
						out += code.slice(last, i) + "(" + emitParts(rParts) + ")";
						i = parsed.end;
						last = i;
						continue;
					}
				}
			}
		}

		if (
			hasFactory &&
			ch === 95 &&
			code.startsWith(FACTORY + "(", i) &&
			(i === 0 || !isIdentPart(code.charCodeAt(i - 1)))
		) {
			const parsed = parseCallArgs(code, i + FACTORY.length);
			if (parsed) {
				const scope = collectScopeAt(code, i, rootScope);
				out += code.slice(last, i) + compileFactoryCall(parsed.args, used, scope);
				i = parsed.end;
				last = i;
				continue;
			}
		}

		// Compile standalone `ds(() => ...)` calls into Datastar expression strings
		if (
			hasDs &&
			ch === 100 &&
			code.startsWith("ds(", i) &&
			isStandaloneStart(code, i)
		) {
			const parsed = parseCallArgs(code, i + 2);
			if (parsed && parsed.args.length === 1) {
				const arrow = parseDatastarArrow(parsed.args[0]!, true);
				if (arrow !== null) {
					const scope = collectScopeAt(code, i, rootScope);
					const dsParts: Part[] = [];
					compileDatastarBodyInto(
						arrow,
						dsParts,
						used,
						scope,
						false,
						transformExpr,
					);
					out += code.slice(last, i) + "(" + emitParts(dsParts) + ")";
					i = parsed.end;
					last = i;
					continue;
				}
			}
		}
		i++;
	}

	return out + code.slice(last);
}
