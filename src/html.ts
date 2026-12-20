import {
	type DatastarRunConfig,
	formatDatastarModifiers,
	isDatastarObjectAttr,
	isModifiableRunAttr,
	normalizeDataAttr,
} from "./datastar";
import { escapeAttr, escapeHtml } from "./escape";

/** Trusted, already-rendered HTML fragment. Inserted unescaped inside JSX. */
export class Html {
	readonly html: string;

	constructor(html: string) {
		this.html = html;
	}

	toString(): string {
		return this.html;
	}

	[Symbol.for("Bun.inspect.custom")](): string {
		return `Html(${this.html})`;
	}
}

export type Child =
	Html | string | number | bigint | boolean | null | undefined | readonly Child[];

export type Children = Child;

export type PropsWithChildren<P = Record<string, never>> = P & {
	children?: Child;
};

export type Component<P = Record<string, never>> = (props: PropsWithChildren<P>) => Html;

export type ClassValue =
	| string
	| number
	| false
	| null
	| undefined
	| readonly ClassValue[]
	| Record<string, unknown>;

export type StyleValue =
	| string
	| false
	| null
	| undefined
	| Record<string, string | number | false | null | undefined>;

export type DatastarExprMap = Record<
	string,
	string | boolean | number | null | undefined
>;

/** Marks a trusted HTML string so it renders without escaping. */
export function raw(html: string): Html {
	return new Html(html);
}

/** Prepends the standard HTML5 doctype to a rendered document element. */
export function doctype(node: Html | string): string {
	return "<!doctype html>" + (node instanceof Html ? node.html : node);
}

/**
 * Returns true if `tag` is an HTML5 void element.
 * Ordered roughly by frequency in web applications.
 */
export function isVoidElement(tag: string): boolean {
	return (
		tag === "input" ||
		tag === "meta" ||
		tag === "link" ||
		tag === "img" ||
		tag === "br" ||
		tag === "hr" ||
		tag === "source" ||
		tag === "area" ||
		tag === "base" ||
		tag === "col" ||
		tag === "embed" ||
		tag === "param" ||
		tag === "track" ||
		tag === "wbr"
	);
}

const CACHE_LIMIT = 1024;
const CAMEL_RE = /[a-z][A-Z]/;

type TagParts = {
	readonly open: string;
	readonly close: string;
	readonly void: boolean;
};

const TAG_CACHE = new Map<string, TagParts>();
const ATTR_CACHE = new Map<string, string>();
const STYLE_CACHE = new Map<string, string>();

function tagParts(name: string): TagParts {
	let parts = TAG_CACHE.get(name);
	if (parts === undefined) {
		parts = {
			open: "<" + name,
			close: "</" + name + ">",
			void: isVoidElement(name),
		};
		if (TAG_CACHE.size < CACHE_LIMIT) {
			TAG_CACHE.set(name, parts);
		}
	}
	return parts;
}

function attrPrefix(key: string): string {
	let prefix = ATTR_CACHE.get(key);
	if (prefix === undefined) {
		prefix = " " + key + '="';
		if (ATTR_CACHE.size < CACHE_LIMIT) {
			ATTR_CACHE.set(key, prefix);
		}
	}
	return prefix;
}

function isUpper(str: string, index: number): boolean {
	const code = str.charCodeAt(index);
	return code >= 65 && code <= 90;
}

function toKebabCase(camel: string): string {
	if (!CAMEL_RE.test(camel)) {
		return camel;
	}

	const len = camel.length;
	let start = 0;
	let kebab = camel.startsWith("ms") && isUpper(camel, 2) ? "-" : "";
	let prev = !isUpper(camel, 0) || isUpper(camel, 1);
	let curr = isUpper(camel, 0);

	for (let end = 0; end < len; end++) {
		const next = isUpper(camel, end + 1);
		if (!prev && curr && !next) {
			kebab += camel.slice(start, end) + "-" + camel[end]!.toLowerCase();
			start = end + 1;
		}
		prev = curr;
		curr = next;
	}

	return kebab + camel.slice(start);
}

function styleProperty(key: string): string {
	let prop = STYLE_CACHE.get(key);
	if (prop === undefined) {
		prop = key.startsWith("--") ? key : toKebabCase(key);
		if (STYLE_CACHE.size < CACHE_LIMIT) {
			STYLE_CACHE.set(key, prop);
		}
	}
	return prop;
}

function serializeClass(value: ClassValue): string {
	if (!value) {
		return "";
	}
	if (typeof value === "string") {
		return value.trim();
	}
	if (typeof value === "number") {
		return String(value);
	}
	if (Array.isArray(value)) {
		const items = value as readonly ClassValue[];
		let out = "";
		for (let i = 0; i < items.length; i++) {
			const part = serializeClass(items[i]);
			if (part) {
				out = out ? out + " " + part : part;
			}
		}
		return out;
	}
	const record = value as Record<string, unknown>;
	let out = "";
	for (const key in record) {
		if (record[key]) {
			const trimmed = key.trim();
			if (trimmed) {
				out = out ? out + " " + trimmed : trimmed;
			}
		}
	}
	return out;
}

function serializeStyle(value: StyleValue): string {
	if (!value) {
		return "";
	}
	if (typeof value === "string") {
		return escapeAttr(value);
	}
	let out = "";
	for (const key in value) {
		const val = value[key];
		if (val === null || val === undefined || val === false) {
			continue;
		}
		out +=
			styleProperty(key) +
			":" +
			(typeof val === "string" ? escapeAttr(val) : String(val)) +
			";";
	}
	return out;
}

function serializeDatastarObject(obj: DatastarExprMap): string {
	let out = "{";
	let first = true;
	for (const key in obj) {
		const val = obj[key];
		if (val === null || val === undefined) {
			continue;
		}
		if (!first) {
			out += ",";
		}
		first = false;
		const safeKey = key.replaceAll("\\", "\\\\").replaceAll("'", "\\'");
		out += "'" + safeKey + "':" + String(val);
	}
	return out + "}";
}

function serializeAttr(key: string, value: unknown): string {
	if (value === null || value === undefined || value === false) {
		return "";
	}
	if (key.charCodeAt(0) === 100 && key.startsWith("data-")) {
		key = normalizeDataAttr(key);
	}
	if (value === true) {
		return " " + key;
	}
	if (key === "class") {
		return _cls(value as ClassValue);
	}
	if (key === "style") {
		return _sty(value as StyleValue);
	}

	if (
		typeof value === "object" &&
		key.charCodeAt(0) === 100 &&
		key.startsWith("data-")
	) {
		if (key === "data-preserve-attr" && Array.isArray(value)) {
			const joined = serializeClass(value);
			return joined ? attrPrefix(key) + escapeAttr(joined) + '"' : "";
		}
		if (
			key === "data-on-signal-patch-filter" ||
			key === "data-json-signals" ||
			key.startsWith("data-json-signals__")
		) {
			const filter = value as { include?: RegExp; exclude?: RegExp };
			const parts: string[] = [];
			if (filter.include) parts.push("include:" + filter.include.toString());
			if (filter.exclude) parts.push("exclude:" + filter.exclude.toString());
			return parts.length > 0
				? attrPrefix(key) + escapeAttr("{" + parts.join(",") + "}") + '"'
				: "";
		}
		if (
			key === "data-signals" ||
			key.startsWith("data-signals__") ||
			key.startsWith("data-signals:")
		) {
			return attrPrefix(key) + escapeAttr(JSON.stringify(value)) + '"';
		}
		if (isModifiableRunAttr(key) && "run" in value) {
			const cfg = value as DatastarRunConfig;
			if (typeof cfg.run === "function") {
				throw new TypeError(
					`Functions are not valid HTML attribute values (received for "${key}.run"). Enable frag/plugin to compile Datastar arrow functions.`,
				);
			}
			const fullKey = key + formatDatastarModifiers(cfg);
			return attrPrefix(fullKey) + escapeAttr(cfg.run) + '"';
		}
		if (isDatastarObjectAttr(key)) {
			return (
				attrPrefix(key) +
				escapeAttr(serializeDatastarObject(value as DatastarExprMap)) +
				'"'
			);
		}
	}

	switch (typeof value) {
		case "string":
			return attrPrefix(key) + escapeAttr(value) + '"';
		case "number":
		case "bigint":
			return attrPrefix(key) + value + '"';
		case "function":
			throw new TypeError(
				`Functions are not valid HTML attribute values (received for "${key}"). Enable frag/plugin to compile Datastar arrow functions.`,
			);
		default:
			// eslint-disable-next-line @typescript-eslint/no-base-to-string
			return attrPrefix(key) + escapeAttr(String(value)) + '"';
	}
}

function renderArray(items: readonly Child[]): string {
	let out = "";
	for (let i = 0; i < items.length; i++) {
		const item = items[i];
		if (item instanceof Html) {
			out += item.html;
		} else if (typeof item === "string") {
			out += escapeHtml(item);
		} else if (typeof item === "number" || typeof item === "bigint") {
			out += item;
		} else if (item === null || item === undefined || typeof item === "boolean") {
			continue;
		} else if (Array.isArray(item)) {
			out += renderArray(item);
		} else {
			throw new TypeError("Objects and promises are not valid frag children.");
		}
	}
	return out;
}

/** Renders any `Child` value into a plain HTML string. */
export function render(child: Child): string {
	if (child instanceof Html) {
		return child.html;
	}
	if (typeof child === "string") {
		return escapeHtml(child);
	}
	if (typeof child === "number" || typeof child === "bigint") {
		return String(child);
	}
	if (child === null || child === undefined || typeof child === "boolean") {
		return "";
	}
	if (Array.isArray(child)) {
		return renderArray(child);
	}
	throw new TypeError("Objects and promises are not valid frag children.");
}

function wrapTag(name: string, attrs: string, children: Child): Html {
	const tag = tagParts(name);
	if (tag.void) {
		return new Html(tag.open + attrs + ">");
	}
	if (children === undefined || children === null || typeof children === "boolean") {
		return new Html(tag.open + attrs + ">" + tag.close);
	}
	return new Html(tag.open + attrs + ">" + render(children) + tag.close);
}

/** Renders multiple children without a wrapper element. */
export function Fragment(props: { children?: Child }): Html {
	return new Html(render(props.children));
}

/** Internal helper for compiled JSX: serializes a dynamic `class` attribute. */
export function _cls(value: ClassValue): string {
	const cls = serializeClass(value);
	return cls ? ' class="' + escapeAttr(cls) + '"' : "";
}

/** Internal helper for compiled JSX: serializes a dynamic `style` attribute. */
export function _sty(value: StyleValue): string {
	const css = serializeStyle(value);
	return css ? ' style="' + css + '"' : "";
}

/** Internal helper for compiled JSX: serializes any single dynamic attribute. */
export const _attr = serializeAttr;

/** Internal helper for compiled JSX: fast plain attribute serializer (non-class, non-style, non-special data-*). */
export function _pa(prefix: string, value: unknown): string {
	if (typeof value === "string") {
		return prefix + escapeAttr(value) + '"';
	}
	if (value === null || value === undefined || value === false) {
		return "";
	}
	if (value === true) {
		return prefix.slice(0, -2);
	}
	if (typeof value === "number" || typeof value === "bigint") {
		return prefix + value + '"';
	}
	if (typeof value === "function") {
		throw new TypeError(
			`Functions are not valid HTML attribute values (received for "${prefix.slice(1, -2)}").`,
		);
	}
	// eslint-disable-next-line @typescript-eslint/no-base-to-string
	return prefix + escapeAttr(String(value)) + '"';
}

/** Internal helper for compiled JSX: fallback element renderer (spreads / dynamic tags). */
export function _el(
	tag: string,
	props: Record<string, unknown> | null,
	...children: Child[]
): Html {
	let attrs = "";
	let propChildren: Child;
	if (props !== null) {
		for (const key in props) {
			if (key === "children") {
				propChildren = props[key] as Child;
				continue;
			}
			attrs += serializeAttr(key, props[key]);
		}
	}
	const body: Child =
		children.length === 0
			? propChildren
			: children.length === 1
				? children[0]
				: children;
	return wrapTag(tag, attrs, body);
}

const EMPTY_PROPS: Record<string, unknown> = Object.freeze({});

/** Internal helper for compiled JSX: calls a function component with props and children. */
export function _comp(
	fn: (props: Record<string, unknown>) => Html,
	props: Record<string, unknown> | null,
	...children: Child[]
): Html {
	if (children.length === 0) {
		return fn(props ?? EMPTY_PROPS);
	}
	const child = children.length === 1 ? children[0] : children;
	return fn(props === null ? { children: child } : { ...props, children: child });
}

/** Internal helper for compiled JSX: renders a function component directly to an HTML string in child position. */
export function _cr(
	fn: (props: Record<string, unknown>) => Html,
	props: Record<string, unknown> | null,
	...children: Child[]
): string {
	const res = _comp(fn, props, ...children);
	return res instanceof Html ? res.html : render(res);
}
