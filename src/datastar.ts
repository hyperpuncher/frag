import { escapeAttr } from "./escape";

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

/** Converts a camelCase signal path (e.g. `_sessionRenameInput` or `lessonDraft.title`) to Datastar's kebab-case attribute key (`_session-rename-input` or `lesson-draft.title`). */
export type CamelToKebab<S extends string> = S extends `${infer H}${infer T}`
	? H extends "_" | "."
		? `${H}${CamelToKebab<T>}`
		: H extends Lowercase<H>
			? `${H}${CamelToKebab<T>}`
			: `-${Lowercase<H>}${CamelToKebab<T>}`
	: S;

/** Dot-separated signal paths of `Signals` (up to 3 levels deep), e.g. `"lessonDraft.title"`. */
export type SignalPath<
	T,
	Prefix extends string = "",
	Depth extends unknown[] = [],
> = Depth["length"] extends 3
	? never
	: {
			[K in Extract<keyof T, string>]: NonNullable<T[K]> extends Record<
				string,
				unknown
			>
				? NonNullable<T[K]> extends
						readonly unknown[] | Date | RegExp | ((...args: any[]) => any)
					? `${Prefix}${K}`
					: | `${Prefix}${K}`
						| SignalPath<NonNullable<T[K]>, `${Prefix}${K}.`, [...Depth, 1]>
				: `${Prefix}${K}`;
		}[Extract<keyof T, string>];

type SignalAttrKeys<T> = SignalPath<T> | CamelToKebab<SignalPath<T>> | (string & {});

/** Signal keys and nested dot-paths of `Signals` (camelCase and kebab-case), or `string` by default. */
export type SignalAttrKey = keyof Signals extends never
	? string
	: SignalAttrKeys<Signals>;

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

/**
 * Options for Datastar backend actions (`ds.get`, `ds.post`, `ds.put`, `ds.patch`, `ds.delete`).
 *
 * @see https://data-star.dev/reference/actions#options
 */
export type DatastarFetchOptions = {
	/** Request body format: `"json"` (default, sends filtered signals as JSON) or `"form"` (submits closest/selected `<form>`). */
	contentType?: "json" | "form";
	/** Filter which signals are sent with the request (defaults to sending all non-underscore-prefixed signals). */
	filterSignals?: {
		/** RegExp matching signal paths to include. */
		include?: RegExp | string;
		/** RegExp matching signal paths to exclude. */
		exclude?: RegExp | string;
	};
	/** CSS selector for the form element when `contentType: "form"`. */
	selector?: string;
	/** Extra HTTP headers to send with the request. */
	headers?: Record<string, string>;
	/** Keep SSE connection open when the page is hidden (default: `false` for GET, `true` for other methods). */
	openWhenHidden?: boolean;
	/** Explicit JSON payload object to send instead of all filtered signals. */
	payload?: Record<string, unknown>;
	/** Retry strategy on failure: `"auto"` (default), `"error"`, `"always"`, or `"never"`. */
	retry?: "auto" | "error" | "always" | "never";
	/** Initial retry interval in milliseconds (default: `1000`). */
	retryInterval?: number;
	/** Backoff multiplier applied to `retryInterval` (default: `2`). */
	retryScaler?: number;
	/** Maximum wait time between retries in milliseconds (default: `30000`). */
	retryMaxWaitMs?: number;
	/** Maximum number of retry attempts (default: `10`). */
	retryMaxCount?: number;
	/** Controls cancellation of in-flight requests on the same element: `"auto"` (default), `"cleanup"`, `"disabled"`, or an `AbortController`. */
	requestCancellation?: "auto" | "cleanup" | "disabled" | AbortController;
};

/**
 * Typed Datastar `@action(...)` helpers (compiled from `ds.action(...)`).
 *
 * @see https://data-star.dev/reference/actions
 */
export interface DatastarActions {
	/**
	 * Sends a `GET` request to the backend and merges any returned SSE / HTML / signal patches.
	 * Compiles to `@get(url, options)`.
	 *
	 * @see https://data-star.dev/reference/actions#get
	 */
	get(url: string, options?: DatastarFetchOptions): void;
	/**
	 * Sends a `POST` request to the backend and merges any returned SSE / HTML / signal patches.
	 * Compiles to `@post(url, options)`.
	 *
	 * @see https://data-star.dev/reference/actions#post
	 */
	post(url: string, options?: DatastarFetchOptions): void;
	/**
	 * Sends a `PUT` request to the backend and merges any returned SSE / HTML / signal patches.
	 * Compiles to `@put(url, options)`.
	 *
	 * @see https://data-star.dev/reference/actions#put
	 */
	put(url: string, options?: DatastarFetchOptions): void;
	/**
	 * Sends a `PATCH` request to the backend and merges any returned SSE / HTML / signal patches.
	 * Compiles to `@patch(url, options)`.
	 *
	 * @see https://data-star.dev/reference/actions#patch
	 */
	patch(url: string, options?: DatastarFetchOptions): void;
	/**
	 * Sends a `DELETE` request to the backend and merges any returned SSE / HTML / signal patches.
	 * Compiles to `@delete(url, options)`.
	 *
	 * @see https://data-star.dev/reference/actions#delete
	 */
	delete(url: string, options?: DatastarFetchOptions): void;
	/**
	 * Reads signals inside `fn` without subscribing the enclosing effect/expression to signal updates.
	 * Compiles to `@peek(() => ...)`.
	 *
	 * @see https://data-star.dev/reference/actions#peek
	 */
	peek<T>(fn: () => T): T;
	/**
	 * Sets the value of all signals matching `filter` (`include` / `exclude` RegExps).
	 * Compiles to `@setAll(value, filter)`.
	 *
	 * @see https://data-star.dev/reference/actions#setall
	 */
	setAll(
		value: unknown,
		filter?: { include?: RegExp | string; exclude?: RegExp | string },
	): void;
	/**
	 * Toggles the boolean value of all signals matching `filter` (`include` / `exclude` RegExps).
	 * Compiles to `@toggleAll(filter)`.
	 *
	 * @see https://data-star.dev/reference/actions#toggleall
	 */
	toggleAll(filter?: { include?: RegExp | string; exclude?: RegExp | string }): void;
	/**
	 * [Pro] Copies `text` (or base64-decoded text when `isBase64` is true) to the clipboard.
	 * Compiles to `@clipboard(text, isBase64)`.
	 *
	 * @see https://data-star.dev/reference/actions#clipboard
	 */
	clipboard(text: string, isBase64?: boolean): void;
	/**
	 * [Pro] Linearly interpolates `v` from `[oldMin, oldMax]` into `[newMin, newMax]`, with optional clamping and rounding.
	 * Compiles to `@fit(...)`.
	 *
	 * @see https://data-star.dev/reference/actions#fit
	 */
	fit(
		v: number,
		oldMin: number,
		oldMax: number,
		newMin: number,
		newMax: number,
		shouldClamp?: boolean,
		shouldRound?: boolean,
	): number;
	/**
	 * [Pro] Formats a value using the browser `Intl` API (`"number"`, `"dateTime"`, `"relativeTime"`, `"list"`, `"pluralRules"`, etc.).
	 * Compiles to `@intl(type, value, options, locales)`.
	 *
	 * @see https://data-star.dev/reference/actions#intl
	 */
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

/** Timing modifier value: a duration string (`"250ms"`, `"1s"`) or an object with edge control flags. */
export type DatastarTimingModifier =
	| DatastarDuration
	| {
			/** Wait duration (e.g. `"250ms"`, `"1s"`). */
			wait: DatastarDuration;
			/** Invoke on the leading edge (for `debounce`). */
			leading?: boolean;
			/** Skip invoking on the trailing edge (for `debounce`). */
			notrail?: boolean;
			/** Skip invoking on the leading edge (for `throttle`). */
			noleading?: boolean;
			/** Invoke on the trailing edge (for `throttle`). */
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

/**
 * Typed modifier + handler object for `data-on:*`.
 *
 * @see https://data-star.dev/reference/attributes#data-on
 */
export type DatastarOnConfig<El = DomType<"HTMLElement">, Evt = DomType<"Event">> = {
	/** Expression string or typed arrow `(evt, el) => ...` to run when the event fires. */
	run: DatastarEventRun<El, Evt>;
	/** Call `evt.preventDefault()` before running the expression (`__prevent`). */
	prevent?: boolean;
	/** Call `evt.stopPropagation()` before running the expression (`__stop`). */
	stop?: boolean;
	/** Run the listener at most once (`__once`). */
	once?: boolean;
	/** Register a passive event listener (`__passive`). */
	passive?: boolean;
	/** Listen during the capture phase instead of bubbling (`__capture`). */
	capture?: boolean;
	/** Attach the listener to `window` instead of the element (`__window`). */
	window?: boolean;
	/** Attach the listener to `document` instead of the element (`__document`). */
	document?: boolean;
	/** Trigger only when the event occurs outside the element (`__outside`). */
	outside?: boolean;
	/** Wrap expression execution in `document.startViewTransition` (`__viewtransition`). */
	viewtransition?: boolean;
	/** Debounce the listener (`__debounce.<wait>[.leading][.notrail]`). */
	debounce?: DatastarTimingModifier;
	/** Throttle the listener (`__throttle.<wait>[.noleading][.trail]`). */
	throttle?: DatastarTimingModifier;
	/** Delay listener execution (`__delay.<wait>`). */
	delay?: DatastarDuration;
	/** Event name casing conversion (`__case.<camel|kebab|snake|pascal>`). */
	case?: "camel" | "kebab" | "snake" | "pascal";
};

/**
 * Typed modifier + handler object for `data-init`.
 *
 * @see https://data-star.dev/reference/attributes#data-init
 */
export type DatastarInitConfig<El = DomType<"HTMLElement">> = {
	/** Expression string or typed arrow `(el) => ...` to run once when the element loads. */
	run: DatastarRun<El>;
	/** Delay execution after load (`__delay.<wait>`). */
	delay?: DatastarDuration;
	/** Wrap execution in `document.startViewTransition` (`__viewtransition`). */
	viewtransition?: boolean;
};

/**
 * Typed modifier + handler object for `data-on-interval`.
 *
 * @see https://data-star.dev/reference/attributes#data-on-interval
 */
export type DatastarIntervalConfig<El = DomType<"HTMLElement">> = {
	/** Expression string or typed arrow `(el) => ...` to run on every interval tick. */
	run: DatastarRun<El>;
	/** Interval duration (default `"1s"`), optionally with `leading: true` to fire immediately (`__duration.<wait>[.leading]`). */
	duration?: DatastarDuration | { wait: DatastarDuration; leading?: boolean };
	/** Wrap execution in `document.startViewTransition` (`__viewtransition`). */
	viewtransition?: boolean;
};

/**
 * Typed modifier + handler object for `data-on-intersect`.
 *
 * @see https://data-star.dev/reference/attributes#data-on-intersect
 */
export type DatastarIntersectConfig<El = DomType<"HTMLElement">> = {
	/** Expression string or typed arrow `(el) => ...` to run when intersection changes. */
	run: DatastarRun<El>;
	/** Fire only once (`__once`). */
	once?: boolean;
	/** Fire when the element exits the viewport instead of entering (`__exit`). */
	exit?: boolean;
	/** Fire when at least 50% of the element is visible (`__half`). */
	half?: boolean;
	/** Fire when 100% of the element is visible (`__full`). */
	full?: boolean;
	/** Custom visibility threshold percentage `0..100` (`__threshold.<n>`). */
	threshold?: number;
	/** Delay execution (`__delay.<wait>`). */
	delay?: DatastarDuration;
	/** Debounce execution (`__debounce.<wait>`). */
	debounce?: DatastarTimingModifier;
	/** Throttle execution (`__throttle.<wait>`). */
	throttle?: DatastarTimingModifier;
	/** Wrap execution in `document.startViewTransition` (`__viewtransition`). */
	viewtransition?: boolean;
};

/**
 * Typed filter object for `data-on-signal-patch-filter` and `data-json-signals`.
 *
 * @see https://data-star.dev/reference/attributes#data-on-signal-patch-filter
 */
export type DatastarSignalPatchFilter = {
	/** RegExp matching signal paths to include. */
	include?: RegExp;
	/** RegExp matching signal paths to exclude. */
	exclude?: RegExp;
};

/**
 * Typed modifier + handler object for `data-on-signal-patch`.
 *
 * @see https://data-star.dev/reference/attributes#data-on-signal-patch
 */
export type DatastarSignalPatchConfig<El = DomType<"HTMLElement">> = {
	/** Expression string or typed arrow `(el) => ...` to run when signals are patched. */
	run: DatastarRun<El>;
	/** Delay execution (`__delay.<wait>`). */
	delay?: DatastarDuration;
	/** Debounce execution (`__debounce.<wait>`). */
	debounce?: DatastarTimingModifier;
	/** Throttle execution (`__throttle.<wait>`). */
	throttle?: DatastarTimingModifier;
};

/**
 * Typed modifier + handler object for Pro `data-on-raf`.
 *
 * @see https://data-star.dev/reference/attributes#data-on-raf
 */
export type DatastarRafConfig<El = DomType<"HTMLElement">> = {
	/** Expression string or typed arrow `(el) => ...` to run on animation frames. */
	run: DatastarRun<El>;
	/** Throttle frame callbacks (`__throttle.<wait>`). */
	throttle?: DatastarTimingModifier;
};

/**
 * Typed modifier + handler object for Pro `data-on-resize`.
 *
 * @see https://data-star.dev/reference/attributes#data-on-resize
 */
export type DatastarResizeConfig<El = DomType<"HTMLElement">> = {
	/** Expression string or typed arrow `(el) => ...` to run when the element resizes. */
	run: DatastarRun<El>;
	/** Debounce resize callbacks (`__debounce.<wait>`). */
	debounce?: DatastarTimingModifier;
	/** Throttle resize callbacks (`__throttle.<wait>`). */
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

/**
 * Typed modifier + handler object for Pro `data-animate:*`.
 *
 * @see https://data-star.dev/reference/attributes#data-animate
 */
export type DatastarAnimateConfig<El = DomType<"HTMLElement">> = {
	/** Target value expression string or typed arrow `(el) => ...` to animate toward. */
	run: DatastarRun<El>;
	/** Animation duration (`__duration.<wait>`). */
	duration?: DatastarDuration;
	/** Delay before starting (`__delay.<wait>`). */
	delay?: DatastarDuration;
	/** Easing curve (`__ease.<name>`). */
	ease?: DatastarEase;
	/** Loop the animation indefinitely (`__loop`). */
	loop?: boolean;
	/** Alternate direction on each cycle (`__pingpong`). */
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
