export type Part = { kind: "static"; value: string } | { kind: "dynamic"; code: string };
type ParsedProp = { key: string; value: string };
export type UsedHelpers = Set<string>;

const REGEX_PREV_KEYWORDS = new Set([
	"return",
	"throw",
	"case",
	"in",
	"of",
	"instanceof",
	"typeof",
	"void",
	"delete",
	"new",
	"yield",
	"await",
	"else",
	"do",
]);

export function isIdentStart(code: number): boolean {
	return (
		(code >= 65 && code <= 90) ||
		(code >= 97 && code <= 122) ||
		code === 95 ||
		code === 36
	);
}

export function isIdentPart(code: number): boolean {
	return isIdentStart(code) || (code >= 48 && code <= 57);
}

export function isWhitespace(code: number): boolean {
	return code === 32 || code === 9 || code === 10 || code === 13;
}

export function canStartRegex(code: string, pos: number): boolean {
	let i = pos - 1;
	while (i >= 0 && isWhitespace(code.charCodeAt(i))) {
		i--;
	}
	if (i < 0) {
		return true;
	}
	const ch = code.charCodeAt(i);
	if (isIdentPart(ch)) {
		let start = i;
		while (start > 0 && isIdentPart(code.charCodeAt(start - 1))) {
			start--;
		}
		return REGEX_PREV_KEYWORDS.has(code.slice(start, i + 1));
	}
	return ch !== 41 && ch !== 93 && ch !== 34 && ch !== 39 && ch !== 96;
}

export function skipString(code: string, start: number): number {
	const quote = code.charCodeAt(start);
	let i = start + 1;
	while (i < code.length) {
		const ch = code.charCodeAt(i);
		if (ch === 92) {
			i += 2;
			continue;
		}
		if (ch === quote) {
			return i + 1;
		}
		i++;
	}
	return code.length;
}

export function skipRegex(code: string, start: number): number {
	let i = start + 1;
	let inClass = false;
	while (i < code.length) {
		const ch = code.charCodeAt(i);
		if (ch === 92) {
			i += 2;
			continue;
		}
		if (ch === 91) {
			inClass = true;
		} else if (ch === 93) {
			inClass = false;
		} else if (ch === 47 && !inClass) {
			i++;
			while (i < code.length && isIdentStart(code.charCodeAt(i))) {
				i++;
			}
			return i;
		}
		i++;
	}
	return code.length;
}

export function skipComment(code: string, start: number): number {
	const next = code.charCodeAt(start + 1);
	if (next === 47) {
		const nl = code.indexOf("\n", start + 2);
		return nl === -1 ? code.length : nl + 1;
	}
	if (next === 42) {
		const end = code.indexOf("*/", start + 2);
		return end === -1 ? code.length : end + 2;
	}
	return start + 1;
}

export function skipTemplate(code: string, start: number): number {
	let i = start + 1;
	while (i < code.length) {
		const ch = code.charCodeAt(i);
		if (ch === 92) {
			i += 2;
			continue;
		}
		if (ch === 96) {
			return i + 1;
		}
		if (ch === 36 && code.charCodeAt(i + 1) === 123) {
			i = findMatchingBrace(code, i + 1);
			continue;
		}
		i++;
	}
	return code.length;
}

/** Skips a string, template literal, comment, or regex at `i`; returns next index or -1. */
export function skipNonCode(code: string, i: number): number {
	const ch = code.charCodeAt(i);
	if (ch === 34 || ch === 39) {
		return skipString(code, i);
	}
	if (ch === 96) {
		return skipTemplate(code, i);
	}
	if (ch === 47) {
		const next = code.charCodeAt(i + 1);
		if (next === 47 || next === 42) {
			return skipComment(code, i);
		}
		if (canStartRegex(code, i)) {
			return skipRegex(code, i);
		}
	}
	return -1;
}

export function findMatchingBrace(code: string, openPos: number): number {
	let depth = 1;
	let i = openPos + 1;
	while (i < code.length && depth > 0) {
		const skipped = skipNonCode(code, i);
		if (skipped !== -1) {
			i = skipped;
			continue;
		}
		const ch = code.charCodeAt(i);
		if (ch === 123) {
			depth++;
		} else if (ch === 125) {
			depth--;
		}
		i++;
	}
	return i;
}

export function parseCallArgs(
	code: string,
	openParen: number,
): { args: string[]; end: number } | null {
	const args: string[] = [];
	let depth = 1;
	let i = openParen + 1;
	let argStart = i;

	while (i < code.length && depth > 0) {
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
			if (depth === 0) {
				const slice = code.slice(argStart, i).trim();
				if (slice.length > 0) {
					args.push(slice);
				}
				return { args, end: i + 1 };
			}
		} else if (ch === 44 && depth === 1) {
			args.push(code.slice(argStart, i).trim());
			argStart = i + 1;
		}
		i++;
	}
	return null;
}

export function parseStringLiteral(expr: string): string | null {
	const trimmed = expr.trim();
	if (trimmed.length < 2) {
		return null;
	}
	const first = trimmed.charCodeAt(0);
	if (
		(first !== 34 && first !== 39) ||
		trimmed.charCodeAt(trimmed.length - 1) !== first ||
		skipString(trimmed, 0) !== trimmed.length
	) {
		return null;
	}
	try {
		if (first === 34) {
			return JSON.parse(trimmed) as string;
		}
		return JSON.parse(
			'"' +
				trimmed.slice(1, -1).replaceAll('"', '\\"').replaceAll("\\'", "'") +
				'"',
		) as string;
	} catch {
		return null;
	}
}

export function parseStaticLiteral(
	expr: string,
): { ok: true; value: string | number | boolean | null | undefined } | { ok: false } {
	const trimmed = expr.trim();
	if (trimmed === "true") return { ok: true, value: true };
	if (trimmed === "false") return { ok: true, value: false };
	if (trimmed === "null") return { ok: true, value: null };
	if (trimmed === "undefined") return { ok: true, value: undefined };

	const str = parseStringLiteral(trimmed);
	if (str !== null) {
		return { ok: true, value: str };
	}
	if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(trimmed)) {
		return { ok: true, value: Number(trimmed) };
	}
	return { ok: false };
}

export function parseObjectProps(expr: string): ParsedProp[] | null {
	const trimmed = expr.trim();
	if (trimmed === "null") {
		return [];
	}
	if (trimmed.charCodeAt(0) !== 123 || trimmed.charCodeAt(trimmed.length - 1) !== 125) {
		return null;
	}
	const inner = trimmed.slice(1, -1).trim();
	if (inner.length === 0) {
		return [];
	}

	const entries: string[] = [];
	let depth = 0;
	let start = 0;
	let i = 0;
	while (i < inner.length) {
		const skipped = skipNonCode(inner, i);
		if (skipped !== -1) {
			i = skipped;
			continue;
		}
		const ch = inner.charCodeAt(i);
		if (ch === 40 || ch === 91 || ch === 123) {
			depth++;
		} else if (ch === 41 || ch === 93 || ch === 125) {
			depth--;
		} else if (ch === 44 && depth === 0) {
			const entry = inner.slice(start, i).trim();
			if (entry.length > 0) {
				entries.push(entry);
			}
			start = i + 1;
		}
		i++;
	}
	const tail = inner.slice(start).trim();
	if (tail.length > 0) {
		entries.push(tail);
	}

	const props: ParsedProp[] = [];
	for (const entry of entries) {
		if (entry.startsWith("...")) {
			// Inline static object spreads like `{...{ "data-on:input__debounce.50ms": ... }}`
			const spreadProps = parseObjectProps(entry.slice(3).trim());
			if (spreadProps === null) {
				return null;
			}
			for (const sp of spreadProps) {
				props.push(sp);
			}
			continue;
		}
		if (entry.startsWith("[")) {
			return null;
		}
		let key: string;
		let restStart: number;
		const first = entry.charCodeAt(0);
		if (first === 34 || first === 39) {
			const end = skipString(entry, 0);
			const parsedKey = parseStringLiteral(entry.slice(0, end));
			if (parsedKey === null) {
				return null;
			}
			key = parsedKey;
			restStart = end;
		} else if (isIdentStart(first)) {
			let end = 1;
			while (end < entry.length && isIdentPart(entry.charCodeAt(end))) {
				end++;
			}
			key = entry.slice(0, end);
			restStart = end;
		} else {
			return null;
		}

		const rest = entry.slice(restStart).trim();
		if (rest.length === 0) {
			props.push({ key, value: key });
		} else if (rest.charCodeAt(0) === 58) {
			props.push({ key, value: rest.slice(1).trim() });
		} else {
			return null;
		}
	}

	return props;
}

export function pushStatic(parts: Part[], value: string): void {
	if (!value) {
		return;
	}
	const last = parts[parts.length - 1];
	if (last && last.kind === "static") {
		last.value += value;
	} else {
		parts.push({ kind: "static", value });
	}
}

export function emitParts(parts: Part[]): string {
	if (parts.length === 0) {
		return '""';
	}
	return parts
		.map((part) => (part.kind === "static" ? JSON.stringify(part.value) : part.code))
		.join(" + ");
}

export function isStandaloneStart(code: string, i: number): boolean {
	if (i === 0) return true;
	const prev = code.charCodeAt(i - 1);
	if (isIdentPart(prev)) return false;
	if (prev === 46) {
		// Allow spread/rest `...ident`, reject member access `.ident`
		return i >= 3 && code.charCodeAt(i - 2) === 46 && code.charCodeAt(i - 3) === 46;
	}
	return true;
}

export function splitTopLevel(code: string): string[] {
	const parts: string[] = [];
	let depth = 0;
	let start = 0;
	let i = 0;
	while (i < code.length) {
		const skipped = skipNonCode(code, i);
		if (skipped !== -1) {
			i = skipped;
			continue;
		}
		const ch = code.charCodeAt(i);
		if (ch === 40 || ch === 91 || ch === 123) depth++;
		else if (ch === 41 || ch === 93 || ch === 125) depth--;
		else if (depth === 0 && ch === 44) {
			parts.push(code.slice(start, i));
			start = i + 1;
		}
		i++;
	}
	if (start < code.length) parts.push(code.slice(start));
	return parts;
}

export function skipWs(code: string, i: number): number {
	while (i < code.length && isWhitespace(code.charCodeAt(i))) i++;
	return i;
}

export function readIdent(code: string, start: number): { ident: string; end: number } {
	let end = start + 1;
	while (end < code.length && isIdentPart(code.charCodeAt(end))) end++;
	return { ident: code.slice(start, end), end };
}

export function isSimpleIdent(s: string): boolean {
	if (s.length === 0 || !isIdentStart(s.charCodeAt(0))) return false;
	for (let i = 1; i < s.length; i++) {
		if (!isIdentPart(s.charCodeAt(i))) return false;
	}
	return true;
}

export function stripOuterParens(expr: string): string {
	let cur = expr.trim();
	while (cur.charCodeAt(0) === 40 && cur.charCodeAt(cur.length - 1) === 41) {
		const parsed = parseCallArgs(cur, 0);
		if (!parsed || parsed.end !== cur.length || parsed.args.length !== 1) {
			break;
		}
		cur = parsed.args[0]!.trim();
	}
	return cur;
}

/** Checks whether `source` imports any symbol matching `namePattern` from `importSource`. */
export function importsFrom(
	source: string,
	importSource: string,
	namePattern: string,
): boolean {
	const escaped = importSource.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
	return new RegExp(
		`import\\s*\\{[^}]*(?<![A-Za-z0-9_$])(${namePattern})(?![A-Za-z0-9_$])[^}]*\\}\\s*from\\s*["']${escaped}["']`,
	).test(source);
}

export function findTopLevelOp(code: string, op: string, last = false): number {
	let depth = 0;
	let found = -1;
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
		} else if (depth === 0 && code.startsWith(op, i)) {
			if (!last) {
				return i;
			}
			found = i;
			i += op.length;
			continue;
		}
		i++;
	}
	return found;
}

/** Parses a static primitive, array, or plain object literal for compile-time folding. */
export function parseStaticValue(
	expr: string,
): { ok: true; value: unknown } | { ok: false } {
	const lit = parseStaticLiteral(expr);
	if (lit.ok) return lit;
	const trimmed = expr.trim();
	if (trimmed.charCodeAt(0) === 91 && trimmed.charCodeAt(trimmed.length - 1) === 93) {
		const parsed = parseCallArgs(trimmed, 0);
		if (!parsed || parsed.end !== trimmed.length) return { ok: false };
		const arr: unknown[] = [];
		for (const item of parsed.args) {
			const v = parseStaticValue(item);
			if (!v.ok) return { ok: false };
			arr.push(v.value);
		}
		return { ok: true, value: arr };
	}
	if (trimmed.charCodeAt(0) === 123 && trimmed.charCodeAt(trimmed.length - 1) === 125) {
		const entries = parseObjectProps(trimmed);
		if (!entries) return { ok: false };
		const obj: Record<string, unknown> = {};
		for (const entry of entries) {
			const v = parseStaticValue(entry.value);
			if (!v.ok) return { ok: false };
			obj[entry.key] = v.value;
		}
		return { ok: true, value: obj };
	}
	return { ok: false };
}
