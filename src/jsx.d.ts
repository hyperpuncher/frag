import type {
	CustomEvents,
	DatastarAnimateConfig,
	DatastarEventExpr,
	DatastarExpr,
	DatastarFetchEvent,
	DatastarInitConfig,
	DatastarIntersectConfig,
	DatastarIntervalConfig,
	DatastarOnAttr,
	DatastarRafConfig,
	DatastarResizeConfig,
	DatastarSignalPatchConfig,
	DatastarTypedExprMap,
	DomType,
	SignalAttrKey,
	SignalsRecord,
} from "./datastar";
import type { Child, ClassValue, Html, StyleValue } from "./html";

type Booleanish = boolean | "true" | "false";
type Numberish = number | string;
type AttrValue = string | number | bigint | boolean | null | undefined;
type DatastarSignalValue =
	| string
	| number
	| boolean
	| null
	| undefined
	| readonly unknown[]
	| Record<string, unknown>;

type EvtMouse = DomType<"MouseEvent">;
type EvtKeyboard = DomType<"KeyboardEvent">;
type EvtPointer = DomType<"PointerEvent">;
type EvtFocus = DomType<"FocusEvent">;
type EvtAny = DomType<"Event">;

interface DatastarStandardEventAttributes<El> {
	/**
	 * Fires when the element is clicked (`data-on:click`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:click"?: DatastarOnAttr<El, EvtMouse>;
	/**
	 * Fires when the element is double-clicked (`data-on:dblclick`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:dblclick"?: DatastarOnAttr<El, EvtMouse>;
	/**
	 * Fires when a mouse button is pressed on the element (`data-on:mousedown`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:mousedown"?: DatastarOnAttr<El, EvtMouse>;
	/**
	 * Fires when a mouse button is released on the element (`data-on:mouseup`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:mouseup"?: DatastarOnAttr<El, EvtMouse>;
	/**
	 * Fires when the mouse pointer moves over the element (`data-on:mousemove`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:mousemove"?: DatastarOnAttr<El, EvtMouse>;
	/**
	 * Fires when the mouse pointer enters the element (`data-on:mouseenter`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:mouseenter"?: DatastarOnAttr<El, EvtMouse>;
	/**
	 * Fires when the mouse pointer leaves the element (`data-on:mouseleave`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:mouseleave"?: DatastarOnAttr<El, EvtMouse>;
	/**
	 * Fires when the context menu is triggered on the element (`data-on:contextmenu`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:contextmenu"?: DatastarOnAttr<El, EvtMouse>;
	/**
	 * Fires when a key is pressed (`data-on:keydown`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:keydown"?: DatastarOnAttr<El, EvtKeyboard>;
	/**
	 * Fires when a key is released (`data-on:keyup`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:keyup"?: DatastarOnAttr<El, EvtKeyboard>;
	/**
	 * Fires when a pointer becomes active (`data-on:pointerdown`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:pointerdown"?: DatastarOnAttr<El, EvtPointer>;
	/**
	 * Fires when a pointer is no longer active (`data-on:pointerup`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:pointerup"?: DatastarOnAttr<El, EvtPointer>;
	/**
	 * Fires when a pointer changes coordinates (`data-on:pointermove`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:pointermove"?: DatastarOnAttr<El, EvtPointer>;
	/**
	 * Fires when a pointer enters the element (`data-on:pointerenter`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:pointerenter"?: DatastarOnAttr<El, EvtPointer>;
	/**
	 * Fires when a pointer leaves the element (`data-on:pointerleave`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:pointerleave"?: DatastarOnAttr<El, EvtPointer>;
	/**
	 * Fires when a pointer interaction is cancelled (`data-on:pointercancel`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:pointercancel"?: DatastarOnAttr<El, EvtPointer>;
	/**
	 * Fires when the element receives focus (`data-on:focus`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:focus"?: DatastarOnAttr<El, EvtFocus>;
	/**
	 * Fires when the element loses focus (`data-on:blur`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:blur"?: DatastarOnAttr<El, EvtFocus>;
	/**
	 * Fires when the element or a descendant receives focus (`data-on:focusin`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:focusin"?: DatastarOnAttr<El, EvtFocus>;
	/**
	 * Fires when the element or a descendant loses focus (`data-on:focusout`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:focusout"?: DatastarOnAttr<El, EvtFocus>;
	/**
	 * Fires synchronously whenever the value of an input, select, or textarea changes (`data-on:input`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:input"?: DatastarOnAttr<El, DomType<"InputEvent">>;
	/**
	 * Fires when a `<form>` is submitted (`data-on:submit`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:submit"?: DatastarOnAttr<El, DomType<"SubmitEvent">>;
	/**
	 * Fires when dragging of the element starts (`data-on:dragstart`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:dragstart"?: DatastarOnAttr<El, DomType<"DragEvent">>;
	/**
	 * Fires when a dragged item enters a drop target (`data-on:dragenter`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:dragenter"?: DatastarOnAttr<El, DomType<"DragEvent">>;
	/**
	 * Fires while a dragged item is over a drop target (`data-on:dragover`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:dragover"?: DatastarOnAttr<El, DomType<"DragEvent">>;
	/**
	 * Fires when a dragged item leaves a drop target (`data-on:dragleave`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:dragleave"?: DatastarOnAttr<El, DomType<"DragEvent">>;
	/**
	 * Fires when a drag operation ends (`data-on:dragend`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:dragend"?: DatastarOnAttr<El, DomType<"DragEvent">>;
	/**
	 * Fires when a dragged item is dropped on a valid drop target (`data-on:drop`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:drop"?: DatastarOnAttr<El, DomType<"DragEvent">>;
	/**
	 * Fires when a mouse wheel or trackpad scroll gesture occurs (`data-on:wheel`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:wheel"?: DatastarOnAttr<El, DomType<"WheelEvent">>;
	/**
	 * Fires when the user copies content (`data-on:copy`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:copy"?: DatastarOnAttr<El, DomType<"ClipboardEvent">>;
	/**
	 * Fires when the user cuts content (`data-on:cut`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:cut"?: DatastarOnAttr<El, DomType<"ClipboardEvent">>;
	/**
	 * Fires when the user pastes content (`data-on:paste`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:paste"?: DatastarOnAttr<El, DomType<"ClipboardEvent">>;
	/**
	 * Fires when a form control value is committed (`data-on:change`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:change"?: DatastarOnAttr<El, EvtAny>;
	/**
	 * Fires when a `<dialog>` is closed (`data-on:close`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:close"?: DatastarOnAttr<El, EvtAny>;
	/**
	 * Fires when the element or document scrolls (`data-on:scroll`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:scroll"?: DatastarOnAttr<El, EvtAny>;
	/**
	 * Fires when scrolling finishes (`data-on:scrollend`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:scrollend"?: DatastarOnAttr<El, EvtAny>;
	/**
	 * Fires when the viewport resizes (`data-on:resize`, usually with `window: true`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:resize"?: DatastarOnAttr<El, EvtAny>;
	/**
	 * Fires when the text selection changes (`data-on:selectionchange`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:selectionchange"?: DatastarOnAttr<El, EvtAny>;
	/**
	 * Fires when document visibility changes (`data-on:visibilitychange`, with `document: true`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:visibilitychange"?: DatastarOnAttr<El, EvtAny>;
	/**
	 * Fires when the resource finishes loading (`data-on:load`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:load"?: DatastarOnAttr<El, EvtAny>;
	/**
	 * Fires when an error occurs loading a resource (`data-on:error`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:error"?: DatastarOnAttr<El, EvtAny>;
	/**
	 * Fires when the active history entry changes (`data-on:popstate`, with `window: true`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:popstate"?: DatastarOnAttr<El, EvtAny>;
	/**
	 * Fires when the URL hash changes (`data-on:hashchange`, with `window: true`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:hashchange"?: DatastarOnAttr<El, EvtAny>;
	/**
	 * Fires before the window is unloaded (`data-on:beforeunload`, with `window: true`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:beforeunload"?: DatastarOnAttr<El, EvtAny>;
	/**
	 * Fires when a session history entry is shown (`data-on:pageshow`, with `window: true`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:pageshow"?: DatastarOnAttr<El, EvtAny>;
	/**
	 * Fires when a session history entry is hidden (`data-on:pagehide`, with `window: true`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:pagehide"?: DatastarOnAttr<El, EvtAny>;
	/**
	 * Fires before a popover or `<details>` toggles (`data-on:beforetoggle`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:beforetoggle"?: DatastarOnAttr<El, DomType<"ToggleEvent">>;
	/**
	 * Fires after a popover or `<details>` toggles (`data-on:toggle`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:toggle"?: DatastarOnAttr<El, DomType<"ToggleEvent">>;
	/**
	 * Fires when an Invoker Command (`command` / `commandfor`) targets this element (`data-on:command`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:command"?: DatastarOnAttr<
		El,
		DomType<"Event"> & {
			readonly command: string;
			readonly source: DomType<"Element"> | null;
		}
	>;
	/**
	 * Fires during Datastar fetch lifecycle (`started`, `finished`, `error`, `retrying`, `retries-failed`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:datastar-fetch"?: DatastarOnAttr<El, DatastarFetchEvent>;
	/**
	 * Fires when Datastar patches signals (`evt.detail` contains the patched signal diff).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:datastar-signal-patch"?: DatastarOnAttr<
		El,
		DomType<"CustomEvent"> & {
			readonly detail: Record<string, unknown>;
		}
	>;
	/**
	 * Fires when Datastar finishes initializing (`data-on:datastar-ready`).
	 * Accepts a raw expression string, `(evt, el) => ...`, or `{ run, prevent, stop, once, debounce, throttle, delay, window, document, outside, passive, capture, viewtransition }`.
	 * @see https://data-star.dev/reference/attributes#data-on
	 */
	"data-on:datastar-ready"?: DatastarOnAttr<El, EvtAny>;
}

type DatastarEventAttributes<El> = DatastarStandardEventAttributes<El> & {
	[K in Extract<keyof CustomEvents, string> as `data-on:${K}`]?: DatastarOnAttr<
		El,
		CustomEvents[K]
	>;
} & {
	[
		K in keyof DatastarStandardEventAttributes<El> as `${K & string}__${string}`
	]?: DatastarStandardEventAttributes<El>[K] extends
		DatastarOnAttr<El, infer Evt> | undefined
		? DatastarEventExpr<El, Evt>
		: never;
} & {
	[
		K in Extract<keyof CustomEvents, string> as `data-on:${K}__${string}`
	]?: DatastarEventExpr<El, CustomEvents[K]>;
};

interface AriaAttributes {
	role?: string;
	[aria: `aria-${string}`]: AttrValue;
}

interface DatastarAttributes<
	El = DomType<"HTMLElement">,
> extends DatastarEventAttributes<El> {
	// Core Datastar attributes
	/**
	 * Sets multiple HTML attributes reactively from an object map (`{ disabled: () => $.busy, title: () => $.label }`).
	 *
	 * @see https://data-star.dev/reference/attributes#data-attr
	 */
	"data-attr"?: DatastarExpr<El> | DatastarTypedExprMap<El>;
	/**
	 * Sets the `disabled` boolean attribute reactively when the expression is truthy.
	 *
	 * @see https://data-star.dev/reference/attributes#data-attr
	 */
	"data-attr:disabled"?: DatastarExpr<El> | boolean;
	/**
	 * Sets the `hidden` attribute reactively when the expression is truthy.
	 *
	 * @see https://data-star.dev/reference/attributes#data-attr
	 */
	"data-attr:hidden"?: DatastarExpr<El> | boolean;
	/**
	 * Sets the `open` boolean attribute reactively (e.g. on `<details>` or `<dialog>`).
	 *
	 * @see https://data-star.dev/reference/attributes#data-attr
	 */
	"data-attr:open"?: DatastarExpr<El> | boolean;
	/**
	 * Sets the `checked` boolean attribute reactively on checkboxes or radios.
	 *
	 * @see https://data-star.dev/reference/attributes#data-attr
	 */
	"data-attr:checked"?: DatastarExpr<El> | boolean;
	/**
	 * Sets the `value` attribute reactively to the result of the expression.
	 *
	 * @see https://data-star.dev/reference/attributes#data-attr
	 */
	"data-attr:value"?: DatastarExpr<El> | number;
	/**
	 * Sets `aria-busy` reactively (pair with `data-indicator` during requests).
	 *
	 * @see https://data-star.dev/reference/attributes#data-attr
	 */
	"data-attr:aria-busy"?: DatastarExpr<El> | boolean;
	/**
	 * Sets `aria-expanded` reactively for disclosures, menus, and popovers.
	 *
	 * @see https://data-star.dev/reference/attributes#data-attr
	 */
	"data-attr:aria-expanded"?: DatastarExpr<El> | boolean;
	/**
	 * Sets `aria-pressed` reactively for toggle buttons.
	 *
	 * @see https://data-star.dev/reference/attributes#data-attr
	 */
	"data-attr:aria-pressed"?: DatastarExpr<El> | boolean;
	/**
	 * Sets `aria-selected` reactively for tabs and listbox options.
	 *
	 * @see https://data-star.dev/reference/attributes#data-attr
	 */
	"data-attr:aria-selected"?: DatastarExpr<El> | boolean;
	/**
	 * Sets `aria-disabled` reactively without removing the element from tab order.
	 *
	 * @see https://data-star.dev/reference/attributes#data-attr
	 */
	"data-attr:aria-disabled"?: DatastarExpr<El> | boolean;
	/**
	 * Sets a single HTML attribute reactively to the result of the expression (removes it when `false` / `null` / `undefined`).
	 *
	 * @see https://data-star.dev/reference/attributes#data-attr
	 */
	[attr: `data-attr:${string}`]: DatastarExpr<El> | boolean | number;
	/**
	 * Creates a signal (if missing) and sets up two-way data binding between it and the element's value.
	 *
	 * @see https://data-star.dev/reference/attributes#data-bind
	 */
	"data-bind"?: SignalAttrKey | boolean | null | undefined;
	/**
	 * Two-way binds the element's value to the named signal (`data-bind:my-signal` -> `$mySignal`).
	 *
	 * @see https://data-star.dev/reference/attributes#data-bind
	 */
	[attr: `data-bind:${SignalAttrKey}`]: string | boolean | null | undefined;
	/**
	 * Toggles multiple CSS classes reactively from an object map (`{ active: () => $.open }`).
	 *
	 * @see https://data-star.dev/reference/attributes#data-class
	 */
	"data-class"?: DatastarExpr<El> | DatastarTypedExprMap<El>;
	/**
	 * Toggles a single CSS class reactively when the expression is truthy.
	 *
	 * @see https://data-star.dev/reference/attributes#data-class
	 */
	[attr: `data-class:${string}`]: DatastarExpr<El> | boolean;
	/**
	 * Creates a read-only computed signal whose value updates reactively whenever referenced signals change.
	 *
	 * @see https://data-star.dev/reference/attributes#data-computed
	 */
	[attr: `data-computed:${SignalAttrKey}`]: DatastarExpr<El>;
	/**
	 * Runs an expression on load and re-runs it whenever any referenced signals change.
	 *
	 * @see https://data-star.dev/reference/attributes#data-effect
	 */
	"data-effect"?: DatastarExpr<El>;
	/**
	 * Tells Datastar to ignore this element and all of its descendants during attribute processing.
	 *
	 * @see https://data-star.dev/reference/attributes#data-ignore
	 */
	"data-ignore"?: boolean | "" | null | undefined;
	/**
	 * Tells Datastar to ignore only this element (still processes descendants).
	 *
	 * @see https://data-star.dev/reference/attributes#data-ignore
	 */
	"data-ignore__self"?: boolean | "" | null | undefined;
	/**
	 * Tells Datastar's morph engine to skip patching this element and its children.
	 *
	 * @see https://data-star.dev/reference/attributes#data-ignore-morph
	 */
	"data-ignore-morph"?: boolean | "" | null | undefined;
	/**
	 * Creates a boolean signal that is `true` while a fetch request triggered by this element is in flight.
	 *
	 * @see https://data-star.dev/reference/attributes#data-indicator
	 */
	"data-indicator"?: SignalAttrKey | boolean | null | undefined;
	/**
	 * Sets the named boolean signal to `true` while a fetch request triggered by this element is in flight.
	 *
	 * @see https://data-star.dev/reference/attributes#data-indicator
	 */
	[attr: `data-indicator:${SignalAttrKey}`]: string | boolean | null | undefined;
	/**
	 * Runs an expression once when the element is loaded into the DOM.
	 * Accepts an expression string, typed arrow `(el) => ...`, or `{ run, delay, viewtransition }`.
	 *
	 * @see https://data-star.dev/reference/attributes#data-init
	 */
	"data-init"?: DatastarExpr<El> | DatastarInitConfig<El>;
	/**
	 * Runs an expression once on load with inline `__delay` / `__viewtransition` modifiers.
	 *
	 * @see https://data-star.dev/reference/attributes#data-init
	 */
	[attr: `data-init__${string}`]: DatastarExpr<El>;
	/**
	 * Sets the element's text content to a reactive JSON representation of signals (useful for debugging).
	 *
	 * @see https://data-star.dev/reference/attributes#data-json-signals
	 */
	"data-json-signals"?: string | DatastarSignalPatchFilter | boolean | null | undefined;
	/**
	 * Reactive JSON representation of signals with modifiers (e.g. `__terse`).
	 *
	 * @see https://data-star.dev/reference/attributes#data-json-signals
	 */
	[attr: `data-json-signals__${string}`]:
		string | DatastarSignalPatchFilter | boolean | null | undefined;
	/**
	 * Runs an expression when the element intersects the viewport.
	 * Accepts an expression string, typed arrow `(el) => ...`, or `{ run, once, exit, half, full, threshold, delay, debounce, throttle, viewtransition }`.
	 *
	 * @see https://data-star.dev/reference/attributes#data-on-intersect
	 */
	"data-on-intersect"?: DatastarExpr<El> | DatastarIntersectConfig<El>;
	/**
	 * Runs an expression on viewport intersection with inline `__once` / `__half` / `__full` / `__exit` modifiers.
	 *
	 * @see https://data-star.dev/reference/attributes#data-on-intersect
	 */
	[attr: `data-on-intersect__${string}`]: DatastarExpr<El>;
	/**
	 * Runs an expression at a regular interval (default `1s`).
	 * Accepts an expression string, typed arrow `(el) => ...`, or `{ run, duration, viewtransition }`.
	 *
	 * @see https://data-star.dev/reference/attributes#data-on-interval
	 */
	"data-on-interval"?: DatastarExpr<El> | DatastarIntervalConfig<El>;
	/**
	 * Runs an expression at a regular interval with inline `__duration.<wait>[.leading]` modifiers.
	 *
	 * @see https://data-star.dev/reference/attributes#data-on-interval
	 */
	[attr: `data-on-interval__${string}`]: DatastarExpr<El>;
	/**
	 * Runs an expression whenever one or more signals are patched (pair with `data-on-signal-patch-filter` to scope it).
	 * Accepts an expression string, typed arrow `(el) => ...`, or `{ run, delay, debounce, throttle }`.
	 *
	 * @see https://data-star.dev/reference/attributes#data-on-signal-patch
	 */
	"data-on-signal-patch"?: DatastarExpr<El> | DatastarSignalPatchConfig<El>;
	/**
	 * Runs an expression on signal patches with inline `__delay` / `__debounce` / `__throttle` modifiers.
	 *
	 * @see https://data-star.dev/reference/attributes#data-on-signal-patch
	 */
	[attr: `data-on-signal-patch__${string}`]: DatastarExpr<El>;
	/**
	 * Filters which signal patches trigger `data-on-signal-patch` on the same element (`{ include?: RegExp, exclude?: RegExp }`).
	 *
	 * @see https://data-star.dev/reference/attributes#data-on-signal-patch-filter
	 */
	"data-on-signal-patch-filter"?:
		string | DatastarSignalPatchFilter | false | null | undefined;
	/**
	 * Preserves the listed space-separated attribute names (or array of names) when morphing this element.
	 *
	 * @see https://data-star.dev/reference/attributes#data-preserve-attr
	 */
	"data-preserve-attr"?:
		| string
		| readonly (string | false | null | undefined)[]
		| false
		| null
		| undefined;
	/**
	 * Creates a signal referencing this DOM element.
	 *
	 * @see https://data-star.dev/reference/attributes#data-ref
	 */
	"data-ref"?: SignalAttrKey | boolean | null | undefined;
	/**
	 * Assigns a reference to this DOM element to the named signal (`data-ref:my-el` -> `$myEl`).
	 *
	 * @see https://data-star.dev/reference/attributes#data-ref
	 */
	[attr: `data-ref:${SignalAttrKey}`]: string | boolean | null | undefined;
	/**
	 * Shows or hides the element (`display: none`) reactively based on whether the expression is truthy.
	 *
	 * @see https://data-star.dev/reference/attributes#data-show
	 */
	"data-show"?: DatastarExpr<El> | boolean;
	/**
	 * Patches (merges) one or more signals into the reactive store (accepts an object literal or expression string).
	 *
	 * @see https://data-star.dev/reference/attributes#data-signals
	 */
	"data-signals"?:
		| string
		| Partial<SignalsRecord>
		| Record<string, unknown>
		| false
		| null
		| undefined;
	/**
	 * Patches signals into the store only if they do not already exist (`__ifmissing`).
	 *
	 * @see https://data-star.dev/reference/attributes#data-signals
	 */
	"data-signals__ifmissing"?:
		| string
		| Partial<SignalsRecord>
		| Record<string, unknown>
		| false
		| null
		| undefined;
	/**
	 * Patches a single signal by name (`data-signals:my-count={0}`, supports `__ifmissing`).
	 *
	 * @see https://data-star.dev/reference/attributes#data-signals
	 */
	[attr: `data-signals:${SignalAttrKey}`]: DatastarSignalValue;
	/**
	 * Sets multiple inline CSS style properties reactively from an object map.
	 *
	 * @see https://data-star.dev/reference/attributes#data-style
	 */
	"data-style"?: DatastarExpr<El> | DatastarTypedExprMap<El>;
	/**
	 * Sets a single inline CSS style property reactively to the result of the expression.
	 *
	 * @see https://data-star.dev/reference/attributes#data-style
	 */
	[attr: `data-style:${string}`]: DatastarExpr<El>;
	/**
	 * Binds the element's `textContent` reactively to the result of the expression.
	 *
	 * @see https://data-star.dev/reference/attributes#data-text
	 */
	"data-text"?: DatastarExpr<El>;
	/** CSP nonce forwarded to dynamically executed scripts. */
	"data-nonce"?: string | false | null | undefined;

	// Datastar Pro attributes
	/**
	 * [Pro] Animates CSS properties or signals reactively from an object map.
	 *
	 * @see https://data-star.dev/reference/attributes#data-animate
	 */
	"data-animate"?: DatastarExpr<El> | DatastarTypedExprMap<El>;
	/**
	 * [Pro] Animates a single CSS property or signal with optional `{ run, duration, delay, ease, loop, pingpong }`.
	 *
	 * @see https://data-star.dev/reference/attributes#data-animate
	 */
	[attr: `data-animate:${string}`]: DatastarExpr<El> | DatastarAnimateConfig<El>;
	/**
	 * [Pro] Animates properties with inline `__duration` / `__ease` / `__loop` modifiers.
	 *
	 * @see https://data-star.dev/reference/attributes#data-animate
	 */
	[attr: `data-animate__${string}`]: DatastarExpr<El> | DatastarTypedExprMap<El>;
	/**
	 * [Pro] Sets a form control's custom validation message reactively via `setCustomValidity()`.
	 *
	 * @see https://data-star.dev/reference/attributes#data-custom-validity
	 */
	"data-custom-validity"?: DatastarExpr<El>;
	/**
	 * [Pro] Binds a boolean signal to whether a CSS media query matches (`data-match-media:is-dark="(prefers-color-scheme: dark)"`).
	 *
	 * @see https://data-star.dev/reference/attributes#data-match-media
	 */
	[attr: `data-match-media:${string}`]: DatastarExpr<El>;
	/**
	 * [Pro] Runs an expression on every `requestAnimationFrame` tick (accepts `{ run, throttle }`).
	 *
	 * @see https://data-star.dev/reference/attributes#data-on-raf
	 */
	"data-on-raf"?: DatastarExpr<El> | DatastarRafConfig<El>;
	/**
	 * [Pro] Runs an expression on `requestAnimationFrame` with inline `__throttle` modifiers.
	 *
	 * @see https://data-star.dev/reference/attributes#data-on-raf
	 */
	[attr: `data-on-raf__${string}`]: DatastarExpr<El>;
	/**
	 * [Pro] Runs an expression whenever the element's dimensions change via `ResizeObserver` (accepts `{ run, debounce, throttle }`).
	 *
	 * @see https://data-star.dev/reference/attributes#data-on-resize
	 */
	"data-on-resize"?: DatastarExpr<El> | DatastarResizeConfig<El>;
	/**
	 * [Pro] Runs an expression on element resize with inline `__debounce` / `__throttle` modifiers.
	 *
	 * @see https://data-star.dev/reference/attributes#data-on-resize
	 */
	[attr: `data-on-resize__${string}`]: DatastarExpr<El>;
	/**
	 * [Pro] Persists matching signals in `localStorage` (or `sessionStorage` with `__session`).
	 *
	 * @see https://data-star.dev/reference/attributes#data-persist
	 */
	"data-persist"?: string | boolean | null | undefined;
	/**
	 * [Pro] Persists signals under a custom storage key (`data-persist:my-key`).
	 *
	 * @see https://data-star.dev/reference/attributes#data-persist
	 */
	[attr: `data-persist:${string}`]: string | boolean | null | undefined;
	/**
	 * [Pro] Persists signals with modifiers (e.g. `__session`).
	 *
	 * @see https://data-star.dev/reference/attributes#data-persist
	 */
	[attr: `data-persist__${string}`]: string | boolean | null | undefined;
	/**
	 * [Pro] Syncs matching signals with URL query string parameters.
	 *
	 * @see https://data-star.dev/reference/attributes#data-query-string
	 */
	"data-query-string"?: string | boolean | null | undefined;
	/**
	 * [Pro] Syncs signals with URL query parameters with modifiers (e.g. `__filter`, `__history`).
	 *
	 * @see https://data-star.dev/reference/attributes#data-query-string
	 */
	[attr: `data-query-string__${string}`]: string | boolean | null | undefined;
	/**
	 * [Pro] Replaces the browser URL via `history.replaceState` without reloading the page.
	 *
	 * @see https://data-star.dev/reference/attributes#data-replace-url
	 */
	"data-replace-url"?: DatastarExpr<El>;
	/**
	 * [Pro] Scrolls the element into view when loaded into the DOM.
	 *
	 * @see https://data-star.dev/reference/attributes#data-scroll-into-view
	 */
	"data-scroll-into-view"?: string | boolean | null | undefined;
	/**
	 * [Pro] Scrolls the element into view with modifiers (`__smooth`, `__instant`, `__auto`, `__hstart`, `__hcenter`, `__hend`, `__hnearest`, `__vstart`, `__vcenter`, `__vend`, `__vnearest`, `__focus`).
	 *
	 * @see https://data-star.dev/reference/attributes#data-scroll-into-view
	 */
	[attr: `data-scroll-into-view__${string}`]: string | boolean | null | undefined;
	/**
	 * [Pro] Sets the element's `view-transition-name` CSS property reactively.
	 *
	 * @see https://data-star.dev/reference/attributes#data-view-transition
	 */
	"data-view-transition"?: DatastarExpr<El>;

	// Datastar Rocket + custom data-* attributes
	/** [Rocket] Defines a Datastar Rocket custom element template (`data-rocket:my-component`). */
	[attr: `data-rocket:${string}`]: string | boolean | null | undefined;
	/** [Rocket] Conditionally renders a template branch when the expression is truthy. */
	"data-if"?: DatastarExpr<El>;
	/** [Rocket] Conditional `else-if` branch following `data-if`. */
	"data-else-if"?: DatastarExpr<El>;
	/** [Rocket] Fallback `else` branch following `data-if` / `data-else-if`. */
	"data-else"?: boolean | "" | null | undefined;
	/** [Rocket] Repeats a template for each item in an iterable expression. */
	"data-for"?: string | false | null | undefined;
	/** [Rocket] Scopes child elements inside a Rocket component template. */
	"data-scope-children"?: boolean | "" | null | undefined;
	[data: `data-${string}`]:
		| AttrValue
		| DatastarTypedExprMap<El>
		| readonly unknown[]
		| Record<string, unknown>;
}

export interface HtmlAttributes<El = DomType<"HTMLElement">>
	extends AriaAttributes, DatastarAttributes<El> {
	children?: Child;
	accesskey?: string;
	autocapitalize?: "off" | "none" | "on" | "sentences" | "words" | "characters";
	autocorrect?: "on" | "off";
	autofocus?: boolean;
	class?: ClassValue;
	contenteditable?: Booleanish | "plaintext-only" | "";
	dir?: "ltr" | "rtl" | "auto";
	draggable?: Booleanish;
	enterkeyhint?: "enter" | "done" | "go" | "next" | "previous" | "search" | "send";
	exportparts?: string;
	headingoffset?: Numberish;
	headingreset?: boolean;
	hidden?: boolean | "until-found" | "";
	id?: string;
	inert?: boolean;
	inputmode?:
		"none" | "text" | "tel" | "url" | "email" | "numeric" | "decimal" | "search";
	is?: string;
	itemid?: string;
	itemprop?: string;
	itemref?: string;
	itemscope?: boolean;
	itemtype?: string;
	lang?: string;
	nonce?: string;
	part?: string;
	popover?: "" | "auto" | "manual" | "hint" | boolean;
	slot?: string;
	spellcheck?: Booleanish;
	style?: StyleValue;
	tabindex?: Numberish;
	title?: string;
	translate?: "yes" | "no" | "";
	writingsuggestions?: Booleanish;
	[event: `on${string}`]: string | false | null | undefined;
}

interface AnchorAttributes extends HtmlAttributes<DomType<"HTMLAnchorElement">> {
	download?: string | boolean;
	href?: string;
	hreflang?: string;
	ping?: string;
	referrerpolicy?: string;
	rel?: string;
	target?: string;
	type?: string;
}

interface ButtonAttributes extends HtmlAttributes<DomType<"HTMLButtonElement">> {
	command?: string;
	commandfor?: string;
	disabled?: boolean;
	form?: string;
	formaction?: string;
	formenctype?: string;
	formmethod?: string;
	formnovalidate?: boolean;
	formtarget?: string;
	name?: string;
	popovertarget?: string;
	popovertargetaction?: "toggle" | "show" | "hide";
	type?: "submit" | "reset" | "button";
	value?: string | number;
}

interface DialogAttributes extends HtmlAttributes<DomType<"HTMLDialogElement">> {
	open?: boolean;
	closedby?: "any" | "closerequest" | "none";
}

interface DetailsAttributes extends HtmlAttributes<DomType<"HTMLDetailsElement">> {
	open?: boolean;
	name?: string;
}

interface FormAttributes extends HtmlAttributes<DomType<"HTMLFormElement">> {
	"accept-charset"?: string;
	action?: string;
	autocomplete?: string;
	enctype?: string;
	method?: "get" | "post" | "dialog" | "GET" | "POST" | "DIALOG";
	name?: string;
	novalidate?: boolean;
	rel?: string;
	target?: string;
}

interface IframeAttributes extends HtmlAttributes<DomType<"HTMLIFrameElement">> {
	allow?: string;
	credentialless?: boolean;
	allowfullscreen?: boolean;
	height?: Numberish;
	loading?: "eager" | "lazy";
	name?: string;
	referrerpolicy?: string;
	sandbox?: string;
	src?: string;
	srcdoc?: string;
	width?: Numberish;
}

interface ImgAttributes extends HtmlAttributes<DomType<"HTMLImageElement">> {
	alt?: string;
	crossorigin?: "" | "anonymous" | "use-credentials";
	decoding?: "sync" | "async" | "auto";
	fetchpriority?: "high" | "low" | "auto";
	height?: Numberish;
	ismap?: boolean;
	loading?: "eager" | "lazy";
	referrerpolicy?: string;
	sizes?: string;
	src?: string;
	srcset?: string;
	usemap?: string;
	width?: Numberish;
}

interface InputAttributes extends HtmlAttributes<DomType<"HTMLInputElement">> {
	accept?: string;
	alpha?: boolean;
	colorspace?: "limited-srgb" | "display-p3";
	alt?: string;
	autocomplete?: string;
	capture?: boolean | "user" | "environment";
	checked?: boolean;
	dirname?: string;
	disabled?: boolean;
	form?: string;
	formaction?: string;
	formenctype?: string;
	formmethod?: string;
	formnovalidate?: boolean;
	formtarget?: string;
	height?: Numberish;
	list?: string;
	max?: Numberish;
	maxlength?: Numberish;
	min?: Numberish;
	minlength?: Numberish;
	multiple?: boolean;
	name?: string;
	pattern?: string;
	placeholder?: string;
	popovertarget?: string;
	popovertargetaction?: "toggle" | "show" | "hide";
	readonly?: boolean;
	required?: boolean;
	size?: Numberish;
	src?: string;
	step?: Numberish;
	type?: string;
	value?: string | number;
	webkitdirectory?: boolean;
	width?: Numberish;
}

interface LabelAttributes extends HtmlAttributes<DomType<"HTMLLabelElement">> {
	for?: string;
}

interface LinkAttributes extends HtmlAttributes<DomType<"HTMLLinkElement">> {
	as?: string;
	blocking?: string;
	crossorigin?: "" | "anonymous" | "use-credentials";
	disabled?: boolean;
	fetchpriority?: "high" | "low" | "auto";
	href?: string;
	hreflang?: string;
	imagesizes?: string;
	imagesrcset?: string;
	integrity?: string;
	media?: string;
	referrerpolicy?: string;
	rel?: string;
	sizes?: string;
	type?: string;
}

interface MediaAttributes<El = DomType<"HTMLMediaElement">> extends HtmlAttributes<El> {
	autoplay?: boolean;
	controls?: boolean;
	controlslist?: string;
	crossorigin?: "" | "anonymous" | "use-credentials";
	disablepictureinpicture?: boolean;
	disableremoteplayback?: boolean;
	height?: Numberish;
	loop?: boolean;
	muted?: boolean;
	playsinline?: boolean;
	poster?: string;
	preload?: "none" | "metadata" | "auto" | "";
	src?: string;
	width?: Numberish;
}

interface MetaAttributes extends HtmlAttributes<DomType<"HTMLMetaElement">> {
	charset?: string;
	content?: string;
	"http-equiv"?: string;
	media?: string;
	name?: string;
	property?: string;
}

interface OptionAttributes extends HtmlAttributes<DomType<"HTMLOptionElement">> {
	disabled?: boolean;
	label?: string;
	selected?: boolean;
	value?: string | number;
}

interface ScriptAttributes extends HtmlAttributes<DomType<"HTMLScriptElement">> {
	async?: boolean;
	blocking?: string;
	crossorigin?: "" | "anonymous" | "use-credentials";
	defer?: boolean;
	fetchpriority?: "high" | "low" | "auto";
	integrity?: string;
	nomodule?: boolean;
	referrerpolicy?: string;
	src?: string;
	type?: string;
}

interface SelectAttributes extends HtmlAttributes<DomType<"HTMLSelectElement">> {
	autocomplete?: string;
	disabled?: boolean;
	form?: string;
	multiple?: boolean;
	name?: string;
	required?: boolean;
	size?: Numberish;
}

interface SourceAttributes extends HtmlAttributes<DomType<"HTMLSourceElement">> {
	height?: Numberish;
	media?: string;
	sizes?: string;
	src?: string;
	srcset?: string;
	type?: string;
	width?: Numberish;
}

interface TableCellAttributes extends HtmlAttributes<DomType<"HTMLTableCellElement">> {
	abbr?: string;
	colspan?: Numberish;
	headers?: string;
	rowspan?: Numberish;
	scope?: "row" | "col" | "rowgroup" | "colgroup";
}

interface TemplateAttributes extends HtmlAttributes<DomType<"HTMLTemplateElement">> {
	shadowrootmode?: "open" | "closed";
	shadowrootslotassignment?: "named" | "manual";
	shadowrootdelegatesfocus?: boolean;
	shadowrootclonable?: boolean;
	shadowrootserializable?: boolean;
}

interface TextareaAttributes extends HtmlAttributes<DomType<"HTMLTextAreaElement">> {
	autocomplete?: string;
	cols?: Numberish;
	dirname?: string;
	disabled?: boolean;
	form?: string;
	maxlength?: Numberish;
	minlength?: Numberish;
	name?: string;
	placeholder?: string;
	readonly?: boolean;
	required?: boolean;
	rows?: Numberish;
	wrap?: "hard" | "soft" | "off";
}

interface TimeAttributes extends HtmlAttributes<DomType<"HTMLTimeElement">> {
	datetime?: string;
}

export interface SvgAttributes extends HtmlAttributes<DomType<"SVGElement">> {
	xmlns?: string;
	viewBox?: string;
	width?: Numberish;
	height?: Numberish;
	fill?: string;
	stroke?: string;
	"stroke-width"?: Numberish;
	"stroke-linecap"?: "butt" | "round" | "square" | "inherit";
	"stroke-linejoin"?: "miter" | "round" | "bevel" | "inherit";
	"stroke-dasharray"?: Numberish;
	"stroke-dashoffset"?: Numberish;
	"fill-rule"?: "nonzero" | "evenodd" | "inherit";
	"clip-rule"?: "nonzero" | "evenodd" | "inherit";
	opacity?: Numberish;
	transform?: string;
	d?: string;
	cx?: Numberish;
	cy?: Numberish;
	r?: Numberish;
	rx?: Numberish;
	ry?: Numberish;
	x?: Numberish;
	y?: Numberish;
	x1?: Numberish;
	y1?: Numberish;
	x2?: Numberish;
	y2?: Numberish;
	points?: string;
	href?: string;
	preserveAspectRatio?: string;
	offset?: Numberish;
	"stop-color"?: string;
	"stop-opacity"?: Numberish;
	[attr: string]: unknown;
}

export namespace JSX {
	export type Element = Html;
	export type ElementType = keyof IntrinsicElements | ((props: any) => Child);

	export interface ElementChildrenAttribute {
		children: {};
	}

	export interface IntrinsicElements {
		// Document metadata & structure
		html: HtmlAttributes<DomType<"HTMLHtmlElement">> & { xmlns?: string };
		head: HtmlAttributes<DomType<"HTMLHeadElement">>;
		title: HtmlAttributes<DomType<"HTMLTitleElement">>;
		base: HtmlAttributes<DomType<"HTMLBaseElement">> & {
			href?: string;
			target?: string;
		};
		link: LinkAttributes;
		meta: MetaAttributes;
		style: HtmlAttributes<DomType<"HTMLStyleElement">> & {
			media?: string;
			blocking?: string;
		};
		body: HtmlAttributes<DomType<"HTMLBodyElement">>;

		// Content sectioning
		address: HtmlAttributes;
		article: HtmlAttributes;
		aside: HtmlAttributes;
		footer: HtmlAttributes;
		header: HtmlAttributes;
		h1: HtmlAttributes<DomType<"HTMLHeadingElement">>;
		h2: HtmlAttributes<DomType<"HTMLHeadingElement">>;
		h3: HtmlAttributes<DomType<"HTMLHeadingElement">>;
		h4: HtmlAttributes<DomType<"HTMLHeadingElement">>;
		h5: HtmlAttributes<DomType<"HTMLHeadingElement">>;
		h6: HtmlAttributes<DomType<"HTMLHeadingElement">>;
		hgroup: HtmlAttributes;
		main: HtmlAttributes;
		nav: HtmlAttributes;
		search: HtmlAttributes;
		section: HtmlAttributes;

		// Text content
		blockquote: HtmlAttributes<DomType<"HTMLQuoteElement">> & { cite?: string };
		dd: HtmlAttributes;
		div: HtmlAttributes<DomType<"HTMLDivElement">>;
		dl: HtmlAttributes<DomType<"HTMLDListElement">>;
		dt: HtmlAttributes;
		figcaption: HtmlAttributes;
		figure: HtmlAttributes;
		hr: HtmlAttributes<DomType<"HTMLHRElement">>;
		li: HtmlAttributes<DomType<"HTMLLIElement">> & { value?: Numberish };
		menu: HtmlAttributes<DomType<"HTMLMenuElement">>;
		ol: HtmlAttributes<DomType<"HTMLOListElement">> & {
			reversed?: boolean;
			start?: Numberish;
			type?: "1" | "a" | "A" | "i" | "I";
		};
		p: HtmlAttributes<DomType<"HTMLParagraphElement">>;
		pre: HtmlAttributes<DomType<"HTMLPreElement">>;
		ul: HtmlAttributes<DomType<"HTMLUListElement">>;

		// Inline text semantics
		a: AnchorAttributes;
		abbr: HtmlAttributes;
		b: HtmlAttributes;
		bdi: HtmlAttributes;
		bdo: HtmlAttributes;
		br: HtmlAttributes<DomType<"HTMLBRElement">>;
		cite: HtmlAttributes;
		code: HtmlAttributes;
		data: HtmlAttributes<DomType<"HTMLDataElement">> & { value?: string };
		dfn: HtmlAttributes;
		em: HtmlAttributes;
		i: HtmlAttributes;
		kbd: HtmlAttributes;
		mark: HtmlAttributes;
		q: HtmlAttributes<DomType<"HTMLQuoteElement">> & { cite?: string };
		rp: HtmlAttributes;
		rt: HtmlAttributes;
		ruby: HtmlAttributes;
		s: HtmlAttributes;
		samp: HtmlAttributes;
		small: HtmlAttributes;
		span: HtmlAttributes<DomType<"HTMLSpanElement">>;
		strong: HtmlAttributes;
		sub: HtmlAttributes;
		sup: HtmlAttributes;
		time: TimeAttributes;
		u: HtmlAttributes;
		var: HtmlAttributes;
		wbr: HtmlAttributes;
		del: HtmlAttributes<DomType<"HTMLModElement">> & {
			cite?: string;
			datetime?: string;
		};
		ins: HtmlAttributes<DomType<"HTMLModElement">> & {
			cite?: string;
			datetime?: string;
		};

		// Media & embedded content
		area: AnchorAttributes & { alt?: string; coords?: string; shape?: string };
		audio: MediaAttributes<DomType<"HTMLAudioElement">>;
		canvas: HtmlAttributes<DomType<"HTMLCanvasElement">> & {
			width?: Numberish;
			height?: Numberish;
		};
		embed: HtmlAttributes<DomType<"HTMLEmbedElement">> & {
			height?: Numberish;
			src?: string;
			type?: string;
			width?: Numberish;
		};
		iframe: IframeAttributes;
		img: ImgAttributes;
		map: HtmlAttributes<DomType<"HTMLMapElement">> & { name?: string };
		object: HtmlAttributes<DomType<"HTMLObjectElement">> & {
			data?: string;
			form?: string;
			height?: Numberish;
			name?: string;
			type?: string;
			width?: Numberish;
		};
		param: HtmlAttributes & { name?: string; value?: string };
		picture: HtmlAttributes<DomType<"HTMLPictureElement">>;
		source: SourceAttributes;
		track: HtmlAttributes<DomType<"HTMLTrackElement">> & {
			default?: boolean;
			kind?: string;
			label?: string;
			src?: string;
			srclang?: string;
		};
		video: MediaAttributes<DomType<"HTMLVideoElement">>;

		// Scripting & templates
		noscript: HtmlAttributes;
		script: ScriptAttributes;
		slot: HtmlAttributes<DomType<"HTMLSlotElement">> & { name?: string };
		template: TemplateAttributes;

		// Tables
		caption: HtmlAttributes<DomType<"HTMLTableCaptionElement">>;
		col: HtmlAttributes<DomType<"HTMLTableColElement">> & { span?: Numberish };
		colgroup: HtmlAttributes<DomType<"HTMLTableColElement">> & { span?: Numberish };
		table: HtmlAttributes<DomType<"HTMLTableElement">>;
		tbody: HtmlAttributes<DomType<"HTMLTableSectionElement">>;
		td: TableCellAttributes;
		tfoot: HtmlAttributes<DomType<"HTMLTableSectionElement">>;
		th: TableCellAttributes;
		thead: HtmlAttributes<DomType<"HTMLTableSectionElement">>;
		tr: HtmlAttributes<DomType<"HTMLTableRowElement">>;

		// Forms
		button: ButtonAttributes;
		datalist: HtmlAttributes<DomType<"HTMLDataListElement">>;
		fieldset: HtmlAttributes<DomType<"HTMLFieldSetElement">> & {
			disabled?: boolean;
			form?: string;
			name?: string;
		};
		form: FormAttributes;
		input: InputAttributes;
		label: LabelAttributes;
		legend: HtmlAttributes<DomType<"HTMLLegendElement">>;
		meter: HtmlAttributes<DomType<"HTMLMeterElement">> & {
			form?: string;
			high?: Numberish;
			low?: Numberish;
			max?: Numberish;
			min?: Numberish;
			optimum?: Numberish;
			value?: Numberish;
		};
		optgroup: HtmlAttributes<DomType<"HTMLOptGroupElement">> & {
			disabled?: boolean;
			label?: string;
		};
		option: OptionAttributes;
		output: HtmlAttributes<DomType<"HTMLOutputElement">> & {
			for?: string;
			form?: string;
			name?: string;
		};
		progress: HtmlAttributes<DomType<"HTMLProgressElement">> & {
			max?: Numberish;
			value?: Numberish;
		};
		select: SelectAttributes;
		selectedcontent: HtmlAttributes;
		textarea: TextareaAttributes;

		// Interactive
		details: DetailsAttributes;
		dialog: DialogAttributes;
		summary: HtmlAttributes;

		// SVG
		svg: SvgAttributes;
		g: SvgAttributes;
		defs: SvgAttributes;
		desc: SvgAttributes;
		symbol: SvgAttributes;
		use: SvgAttributes;
		image: SvgAttributes;
		marker: SvgAttributes;
		metadata: SvgAttributes;
		pattern: SvgAttributes;
		path: SvgAttributes;
		circle: SvgAttributes;
		ellipse: SvgAttributes;
		rect: SvgAttributes;
		line: SvgAttributes;
		polyline: SvgAttributes;
		polygon: SvgAttributes;
		text: SvgAttributes;
		textPath: SvgAttributes;
		tspan: SvgAttributes;
		clipPath: SvgAttributes;
		mask: SvgAttributes;
		filter: SvgAttributes;
		feBlend: SvgAttributes;
		feColorMatrix: SvgAttributes;
		feComponentTransfer: SvgAttributes;
		feComposite: SvgAttributes;
		feConvolveMatrix: SvgAttributes;
		feDiffuseLighting: SvgAttributes;
		feDisplacementMap: SvgAttributes;
		feDistantLight: SvgAttributes;
		feDropShadow: SvgAttributes;
		feFlood: SvgAttributes;
		feFuncA: SvgAttributes;
		feFuncB: SvgAttributes;
		feFuncG: SvgAttributes;
		feFuncR: SvgAttributes;
		feGaussianBlur: SvgAttributes;
		feImage: SvgAttributes;
		feMerge: SvgAttributes;
		feMergeNode: SvgAttributes;
		feMorphology: SvgAttributes;
		feOffset: SvgAttributes;
		fePointLight: SvgAttributes;
		feSpecularLighting: SvgAttributes;
		feSpotLight: SvgAttributes;
		feTile: SvgAttributes;
		feTurbulence: SvgAttributes;
		linearGradient: SvgAttributes;
		radialGradient: SvgAttributes;
		stop: SvgAttributes;
		foreignObject: SvgAttributes;
		switch: SvgAttributes;
		view: SvgAttributes;
		animate: SvgAttributes;
		animateMotion: SvgAttributes;
		animateTransform: SvgAttributes;
		mpath: SvgAttributes;
		set: SvgAttributes;

		// Custom elements (must contain a hyphen per HTML spec)
		[customElement: `${string}-${string}`]: HtmlAttributes;
	}
}
