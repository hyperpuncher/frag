import { escapeAttr } from "./escape.ts";

/**
 * Augment this interface in your app to get full TypeScript type checking,
 * autocomplete, hover docs, and rename for Datastar `$` signals:
 *
 * ```ts
 * declare module "frag" {
 *   interface Signals {
 *     count: number;
 *     prompt: string;
 *   }
 * }
 * ```
 */
export interface Signals {}

/** Augment this interface to add typed custom DOM events for `data-on:*`. */
export interface CustomEvents {}

/** Resolves to `Signals` when augmented, or `Record<string, any>` by default. */
export type SignalsRecord = keyof Signals extends never ? Record<string, any> : Signals;

/** Converts a camelCase signal name (e.g. `_sessionRenameInput`) to Datastar's kebab-case attribute key (`_session-rename-input`). */
export type CamelToKebab<S extends string> = S extends `${infer H}${infer T}`
	? H extends "_"
		? `_${CamelToKebab<T>}`
		: H extends Lowercase<H>
			? `${H}${CamelToKebab<T>}`
			: `-${Lowercase<H>}${CamelToKebab<T>}`
	: S;

/** Kebab-case keys of `Signals` when augmented, or `string` by default. */
export type SignalAttrKey = keyof Signals extends never
	? string
	: CamelToKebab<Extract<keyof Signals, string>> | (string & {});

/** Resolves a DOM interface when `lib: ["DOM"]` is enabled, or falls back cleanly. */
export type DomType<
	Name extends string,
	Fallback = Record<string, any>,
> = Name extends keyof typeof globalThis
	? (typeof globalThis)[Name] extends abstract new (...args: any[]) => infer Instance
		? Instance
		: Fallback
	: Fallback;

type DatastarFetchEventDetail = {
	type: "started" | "finished" | "error" | "retrying" | "retries-failed";
	el: DomType<"HTMLElement">;
	argsRaw: Record<string, string>;
};

export type DatastarFetchEvent = DomType<"Event"> & {
	readonly detail: DatastarFetchEventDetail;
};

export type DatastarFetchOptions = {
	contentType?: "json" | "form";
	filterSignals?: {
		include?: RegExp | string;
		exclude?: RegExp | string;
	};
	selector?: string;
	headers?: Record<string, string>;
	openWhenHidden?: boolean;
	payload?: Record<string, unknown>;
	retry?: "auto" | "error" | "always" | "never";
	retryInterval?: number;
	retryScaler?: number;
	retryMaxWaitMs?: number;
	retryMaxCount?: number;
	requestCancellation?: "auto" | "cleanup" | "disabled" | AbortController;
};

/** Typed Datastar `@action(...)` helpers (compiled from `$$.action(...)`). */
export interface DatastarActions {
	get(url: string, options?: DatastarFetchOptions): void;
	post(url: string, options?: DatastarFetchOptions): void;
	put(url: string, options?: DatastarFetchOptions): void;
	patch(url: string, options?: DatastarFetchOptions): void;
	delete(url: string, options?: DatastarFetchOptions): void;
	peek<T>(fn: () => T): T;
	setAll(
		value: unknown,
		filter?: { include?: RegExp | string; exclude?: RegExp | string },
	): void;
	toggleAll(filter?: { include?: RegExp | string; exclude?: RegExp | string }): void;
	// Datastar Pro actions
	clipboard(text: string, isBase64?: boolean): void;
	fit(
		v: number,
		oldMin: number,
		oldMax: number,
		newMin: number,
		newMax: number,
		shouldClamp?: boolean,
		shouldRound?: boolean,
	): number;
	intl(
		type: string,
		value: unknown,
		options?: Record<string, unknown>,
		locales?: string | string[],
	): string;
}

function createAmbientGuard<T extends object>(name: string): T {
	const fail = () => {
		throw new TypeError(
			`${name} can only be used inside a compiled Datastar expression (data-* arrow or ds()). Enable frag/preload or fragPlugin().`,
		);
	};
	return new Proxy({} as T, { get: fail, set: fail, has: fail });
}

/**
 * Ambient typed Datastar signals store (compiles `$.foo` -> `$foo`).
 * Use inside `data-*` arrow functions or `ds(...)`.
 */
export const $: SignalsRecord = createAmbientGuard<SignalsRecord>("$");

/**
 * Ambient Datastar Rocket component-scoped signals (compiles `$$.foo` -> `$$foo`).
 * Use inside `data-*` arrow functions or `ds(...)`.
 */
export const $$: Record<string, any> = createAmbientGuard<Record<string, any>>("$$");

export type DatastarDuration = `${number}ms` | `${number}s`;

export type DatastarTimingModifier =
	| DatastarDuration
	| {
			wait: DatastarDuration;
			leading?: boolean;
			notrail?: boolean;
			noleading?: boolean;
			trail?: boolean;
	  };

/** Handler function for non-event Datastar attributes (`data-show`, `data-init`, `data-effect`, etc.). */
export type DatastarElFn<El = DomType<"HTMLElement">> = (el: El) => unknown;

/** Handler function for event Datastar attributes (`data-on:*`). */
export type DatastarEventFn<El = DomType<"HTMLElement">, Evt = DomType<"Event">> = (
	evt: Evt,
	el: El,
) => unknown;

export type DatastarRun<El = DomType<"HTMLElement">> = string | DatastarElFn<El>;

export type DatastarEventRun<El = DomType<"HTMLElement">, Evt = DomType<"Event">> =
	string | DatastarEventFn<El, Evt>;

/** Typed modifier + handler object for `data-on:*`. */
export type DatastarOnConfig<El = DomType<"HTMLElement">, Evt = DomType<"Event">> = {
	run: DatastarEventRun<El, Evt>;
	prevent?: boolean;
	stop?: boolean;
	once?: boolean;
	passive?: boolean;
	capture?: boolean;
	window?: boolean;
	document?: boolean;
	outside?: boolean;
	viewtransition?: boolean;
	debounce?: DatastarTimingModifier;
	throttle?: DatastarTimingModifier;
	delay?: DatastarDuration;
	case?: "camel" | "kebab" | "snake" | "pascal";
};

/** Typed modifier + handler object for `data-init`. */
export type DatastarInitConfig<El = DomType<"HTMLElement">> = {
	run: DatastarRun<El>;
	delay?: DatastarDuration;
	viewtransition?: boolean;
};

/** Typed modifier + handler object for `data-on-interval`. */
export type DatastarIntervalConfig<El = DomType<"HTMLElement">> = {
	run: DatastarRun<El>;
	duration?: DatastarDuration | { wait: DatastarDuration; leading?: boolean };
	viewtransition?: boolean;
};

/** Typed modifier + handler object for `data-on-intersect`. */
export type DatastarIntersectConfig<El = DomType<"HTMLElement">> = {
	run: DatastarRun<El>;
	once?: boolean;
	exit?: boolean;
	half?: boolean;
	full?: boolean;
	threshold?: number;
	delay?: DatastarDuration;
	debounce?: DatastarTimingModifier;
	throttle?: DatastarTimingModifier;
	viewtransition?: boolean;
};

/** Typed filter object for `data-on-signal-patch-filter` and `data-json-signals`. */
export type DatastarSignalPatchFilter = {
	include?: RegExp;
	exclude?: RegExp;
};

/** Typed modifier + handler object for `data-on-signal-patch`. */
export type DatastarSignalPatchConfig<El = DomType<"HTMLElement">> = {
	run: DatastarRun<El>;
	delay?: DatastarDuration;
	debounce?: DatastarTimingModifier;
	throttle?: DatastarTimingModifier;
};

/** Typed modifier + handler object for Pro `data-on-raf`. */
export type DatastarRafConfig<El = DomType<"HTMLElement">> = {
	run: DatastarRun<El>;
	throttle?: DatastarTimingModifier;
};

/** Typed modifier + handler object for Pro `data-on-resize`. */
export type DatastarResizeConfig<El = DomType<"HTMLElement">> = {
	run: DatastarRun<El>;
	debounce?: DatastarTimingModifier;
	throttle?: DatastarTimingModifier;
};

type DatastarEase =
	| "linear"
	| "inquad"
	| "outquad"
	| "inoutquad"
	| "incubic"
	| "outcubic"
	| "inoutcubic"
	| "inquart"
	| "outquart"
	| "inoutquart"
	| "inquint"
	| "outquint"
	| "inoutquint"
	| "insine"
	| "outsine"
	| "inoutsine"
	| "inexpo"
	| "outexpo"
	| "inoutexpo"
	| "incirc"
	| "outcirc"
	| "inoutcirc"
	| "inelastic"
	| "outelastic"
	| "inoutelastic"
	| "inback"
	| "outback"
	| "inoutback"
	| "inbounce"
	| "outbounce"
	| "inoutbounce"
	| "ingolden"
	| "outgolden"
	| "inoutgolden";

/** Typed modifier + handler object for Pro `data-animate:*`. */
export type DatastarAnimateConfig<El = DomType<"HTMLElement">> = {
	run: DatastarRun<El>;
	duration?: DatastarDuration;
	delay?: DatastarDuration;
	ease?: DatastarEase;
	loop?: boolean;
	pingpong?: boolean;
};

export type DatastarRunConfig = {
	run: DatastarRun | DatastarEventRun;
	[mod: string]: unknown;
};

/** A non-event Datastar expression: either a raw string or a typed arrow `(el) => ...` compiled by `frag/plugin`. */
export type DatastarExpr<El = DomType<"HTMLElement">> =
	string | DatastarElFn<El> | false | null | undefined;

/** An event Datastar expression: either a raw string or a typed arrow `(evt, el) => ...` compiled by `frag/plugin`. */
export type DatastarEventExpr<El = DomType<"HTMLElement">, Evt = DomType<"Event">> =
	string | DatastarEventFn<El, Evt> | false | null | undefined;

/** Event attribute value: expression string, typed arrow, or typed modifier config object. */
export type DatastarOnAttr<El = DomType<"HTMLElement">, Evt = DomType<"Event">> =
	DatastarEventExpr<El, Evt> | DatastarOnConfig<El, Evt>;

/** Object map for `data-class`, `data-attr`, `data-style`, and `data-animate`. */
export type DatastarTypedExprMap<El = DomType<"HTMLElement">> = Record<
	string,
	string | boolean | number | DatastarElFn<El> | null | undefined
>;

export type DsHelper = (<El = DomType<"HTMLElement">, Evt = DomType<"Event">>(
	fn: DatastarEventFn<El, Evt>,
) => string) &
	DatastarActions;

/**
 * Datastar helper & actions namespace:
 * - Call `ds(() => ...)` to compile a standalone typed Datastar expression string.
 * - Call `ds.get(...)`, `ds.post(...)`, `ds.peek(...)`, etc. inside `data-*` arrows or `ds()` (compiles `ds.post` -> `@post`).
 */
export const ds: DsHelper = new Proxy(
	function ds() {
		throw new TypeError(
			"ds() must be compiled by frag/plugin. Enable frag/preload or fragPlugin().",
		);
	} as unknown as DsHelper,
	{
		get() {
			throw new TypeError(
				"ds.<action> can only be used inside a compiled Datastar expression (data-* arrow or ds()). Enable frag/preload or fragPlugin().",
			);
		},
	},
);

// Fast path: strings with no quotes, backslashes, `<`, control chars, or line separators
// oxlint-disable-next-line no-control-regex
const SAFE_SQ_RE = /^[^'"\\<\x00-\x1f\u2028\u2029]*$/;

/** Internal helper: serializes a captured server value into a safe JS literal. */
export function _val(value: unknown): string {
	if (value === null) {
		return "null";
	}
	switch (typeof value) {
		case "boolean":
			return value ? "true" : "false";
		case "number":
			return Number.isFinite(value) ? String(value) : "null";
		case "undefined":
			return "undefined";
		case "bigint":
			return value.toString() + "n";
	}
	const json = JSON.stringify(value);
	if (json === undefined) {
		throw new TypeError(
			`Cannot serialize value of type ${typeof value} for Datastar expression.`,
		);
	}
	return json
		.replaceAll("</", "<\\/")
		.replaceAll("\u2028", "\\u2028")
		.replaceAll("\u2029", "\\u2029");
}

/** Serializes a JS string as a single-quoted JS literal (avoids `&quot;` inside HTML attributes). */
function singleQuoteJs(value: string): string {
	if (SAFE_SQ_RE.test(value)) {
		return "'" + value + "'";
	}
	const json = JSON.stringify(value)
		.slice(1, -1)
		.replaceAll('\\"', '"')
		.replaceAll("'", "\\'")
		.replaceAll("</", "<\\/")
		.replaceAll("\u2028", "\\u2028")
		.replaceAll("\u2029", "\\u2029");
	return "'" + json + "'";
}

/** Internal helper: serializes a captured server value in Datastar expressions (prefers single quotes). */
export function _sval(value: unknown): string {
	if (typeof value === "string") {
		return singleQuoteJs(value);
	}
	return _val(value);
}

/** Internal helper: serializes a captured server value inside double-quoted HTML attributes. */
export function _dval(value: unknown): string {
	if (typeof value === "string" && SAFE_SQ_RE.test(value)) {
		return "'" + value + "'";
	}
	return escapeAttr(_sval(value));
}

const SINGLE_UNDERSCORE_RE = /(?<!_)_(?!_)/g;

/**
 * Normalizes JSX-friendly Datastar modifier arguments: single `_` after `__` becomes `.`.
 * Example: `data-on:input__debounce_50ms_leading` -> `data-on:input__debounce.50ms.leading`.
 */
export function normalizeDataAttr(key: string): string {
	const idx = key.indexOf("__");
	if (idx === -1) {
		return key;
	}
	const mods = key.slice(idx);
	if (!SINGLE_UNDERSCORE_RE.test(mods)) {
		return key;
	}
	SINGLE_UNDERSCORE_RE.lastIndex = 0;
	return key.slice(0, idx) + mods.replace(SINGLE_UNDERSCORE_RE, ".");
}

const BOOLEAN_MODS = [
	"once",
	"passive",
	"capture",
	"window",
	"document",
	"outside",
	"prevent",
	"stop",
	"exit",
	"half",
	"full",
	"loop",
	"pingpong",
	"viewtransition",
] as const;

function formatTimingMod(name: string, value: DatastarTimingModifier): string {
	if (typeof value === "string") {
		return `__${name}.${value}`;
	}
	let out = `__${name}.${value.wait}`;
	if (value.leading) out += ".leading";
	if (value.notrail) out += ".notrail";
	if (value.noleading) out += ".noleading";
	if (value.trail) out += ".trail";
	return out;
}

/** Returns true for Datastar attributes that accept a typed `{ run, ...mods }` modifier object. */
export function isModifiableRunAttr(key: string): boolean {
	return (
		key.startsWith("data-on:") ||
		key === "data-init" ||
		key === "data-on-interval" ||
		key === "data-on-intersect" ||
		key === "data-on-signal-patch" ||
		key === "data-on-raf" ||
		key === "data-on-resize" ||
		key.startsWith("data-animate:")
	);
}

/** Builds Datastar `__modifier.arg` suffix from any typed `{ run, ...mods }` config object. */
export function formatDatastarModifiers(config: Record<string, unknown>): string {
	let suffix = "";
	for (const mod of BOOLEAN_MODS) {
		if (config[mod]) {
			suffix += "__" + mod;
		}
	}
	if (typeof config.case === "string") {
		suffix += "__case." + config.case;
	}
	if (typeof config.ease === "string") {
		suffix += "__ease." + config.ease;
	}
	if (typeof config.threshold === "number") {
		suffix += "__threshold." + config.threshold;
	}
	if (config.duration) {
		suffix += formatTimingMod("duration", config.duration as DatastarTimingModifier);
	}
	if (typeof config.delay === "string") {
		suffix += "__delay." + config.delay;
	}
	if (config.debounce) {
		suffix += formatTimingMod("debounce", config.debounce as DatastarTimingModifier);
	}
	if (config.throttle) {
		suffix += formatTimingMod("throttle", config.throttle as DatastarTimingModifier);
	}
	return suffix;
}

/** Returns true for Datastar attributes that accept object-expression syntax (`{'k':expr}`). */
export function isDatastarObjectAttr(key: string): boolean {
	return (
		key === "data-class" ||
		key.startsWith("data-class__") ||
		key === "data-attr" ||
		key === "data-style" ||
		key === "data-animate" ||
		key.startsWith("data-animate__")
	);
}
