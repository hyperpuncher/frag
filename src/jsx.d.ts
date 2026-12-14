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
} from "./datastar.ts";
import type { Child, ClassValue, Html, StyleValue } from "./html.ts";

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

type DatastarEventMap = {
	click: EvtMouse;
	dblclick: EvtMouse;
	mousedown: EvtMouse;
	mouseup: EvtMouse;
	mousemove: EvtMouse;
	mouseenter: EvtMouse;
	mouseleave: EvtMouse;
	contextmenu: EvtMouse;
	keydown: EvtKeyboard;
	keyup: EvtKeyboard;
	pointerdown: EvtPointer;
	pointerup: EvtPointer;
	pointermove: EvtPointer;
	pointerenter: EvtPointer;
	pointerleave: EvtPointer;
	pointercancel: EvtPointer;
	focus: EvtFocus;
	blur: EvtFocus;
	focusin: EvtFocus;
	focusout: EvtFocus;
	input: DomType<"InputEvent">;
	submit: DomType<"SubmitEvent">;
	dragstart: DomType<"DragEvent">;
	dragenter: DomType<"DragEvent">;
	dragover: DomType<"DragEvent">;
	dragleave: DomType<"DragEvent">;
	dragend: DomType<"DragEvent">;
	drop: DomType<"DragEvent">;
	wheel: DomType<"WheelEvent">;
	copy: DomType<"ClipboardEvent">;
	cut: DomType<"ClipboardEvent">;
	paste: DomType<"ClipboardEvent">;
	change: EvtAny;
	close: EvtAny;
	scroll: EvtAny;
	scrollend: EvtAny;
	resize: EvtAny;
	selectionchange: EvtAny;
	visibilitychange: EvtAny;
	load: EvtAny;
	error: EvtAny;
	popstate: EvtAny;
	hashchange: EvtAny;
	beforeunload: EvtAny;
	pageshow: EvtAny;
	pagehide: EvtAny;
	beforetoggle: DomType<"ToggleEvent">;
	toggle: DomType<"ToggleEvent">;
	command: DomType<"Event"> & {
		readonly command: string;
		readonly source: DomType<"Element"> | null;
	};
	"datastar-fetch": DatastarFetchEvent;
	"datastar-signal-patch": DomType<"CustomEvent"> & {
		readonly detail: Record<string, unknown>;
	};
	"datastar-ready": EvtAny;
};

type AllDatastarEvents = DatastarEventMap & CustomEvents;

type DatastarEventAttributes<El> = {
	[K in Extract<keyof AllDatastarEvents, string> as `data-on:${K}`]?: DatastarOnAttr<
		El,
		AllDatastarEvents[K]
	>;
} & {
	[
		K in Extract<keyof AllDatastarEvents, string> as `data-on:${K}__${string}`
	]?: DatastarEventExpr<El, AllDatastarEvents[K]>;
};

interface AriaAttributes {
	role?: string;
	[aria: `aria-${string}`]: AttrValue;
}

interface DatastarAttributes<
	El = DomType<"HTMLElement">,
> extends DatastarEventAttributes<El> {
	// Core Datastar attributes
	"data-attr"?: DatastarExpr<El> | DatastarTypedExprMap<El>;
	[attr: `data-attr:${string}`]: DatastarExpr<El> | boolean | number;
	"data-bind"?: SignalAttrKey | boolean | null | undefined;
	[attr: `data-bind:${SignalAttrKey}`]: string | boolean | null | undefined;
	"data-class"?: DatastarExpr<El> | DatastarTypedExprMap<El>;
	[attr: `data-class:${string}`]: DatastarExpr<El> | boolean;
	[attr: `data-computed:${SignalAttrKey}`]: DatastarExpr<El>;
	"data-effect"?: DatastarExpr<El>;
	"data-ignore"?: boolean | "" | null | undefined;
	"data-ignore__self"?: boolean | "" | null | undefined;
	"data-ignore-morph"?: boolean | "" | null | undefined;
	"data-indicator"?: SignalAttrKey | boolean | null | undefined;
	[attr: `data-indicator:${SignalAttrKey}`]: string | boolean | null | undefined;
	"data-init"?: DatastarExpr<El> | DatastarInitConfig<El>;
	[attr: `data-init__${string}`]: DatastarExpr<El>;
	"data-json-signals"?: string | DatastarSignalPatchFilter | boolean | null | undefined;
	[attr: `data-json-signals__${string}`]:
		string | DatastarSignalPatchFilter | boolean | null | undefined;

	"data-on-intersect"?: DatastarExpr<El> | DatastarIntersectConfig<El>;
	[attr: `data-on-intersect__${string}`]: DatastarExpr<El>;
	"data-on-interval"?: DatastarExpr<El> | DatastarIntervalConfig<El>;
	[attr: `data-on-interval__${string}`]: DatastarExpr<El>;
	"data-on-signal-patch"?: DatastarExpr<El> | DatastarSignalPatchConfig<El>;
	[attr: `data-on-signal-patch__${string}`]: DatastarExpr<El>;
	"data-on-signal-patch-filter"?:
		string | DatastarSignalPatchFilter | false | null | undefined;
	"data-preserve-attr"?:
		| string
		| readonly (string | false | null | undefined)[]
		| false
		| null
		| undefined;
	"data-ref"?: SignalAttrKey | boolean | null | undefined;
	[attr: `data-ref:${SignalAttrKey}`]: string | boolean | null | undefined;
	"data-show"?: DatastarExpr<El> | boolean;
	"data-signals"?:
		| string
		| Partial<SignalsRecord>
		| Record<string, unknown>
		| false
		| null
		| undefined;
	"data-signals__ifmissing"?:
		| string
		| Partial<SignalsRecord>
		| Record<string, unknown>
		| false
		| null
		| undefined;
	[attr: `data-signals:${SignalAttrKey}`]: DatastarSignalValue;
	"data-style"?: DatastarExpr<El> | DatastarTypedExprMap<El>;
	[attr: `data-style:${string}`]: DatastarExpr<El>;
	"data-text"?: DatastarExpr<El>;
	"data-nonce"?: string | false | null | undefined;

	// Datastar Pro attributes
	"data-animate"?: DatastarExpr<El> | DatastarTypedExprMap<El>;
	[attr: `data-animate:${string}`]: DatastarExpr<El> | DatastarAnimateConfig<El>;
	[attr: `data-animate__${string}`]: DatastarExpr<El> | DatastarTypedExprMap<El>;
	"data-custom-validity"?: DatastarExpr<El>;
	[attr: `data-match-media:${string}`]: DatastarExpr<El>;
	"data-on-raf"?: DatastarExpr<El> | DatastarRafConfig<El>;
	[attr: `data-on-raf__${string}`]: DatastarExpr<El>;
	"data-on-resize"?: DatastarExpr<El> | DatastarResizeConfig<El>;
	[attr: `data-on-resize__${string}`]: DatastarExpr<El>;
	"data-persist"?: string | boolean | null | undefined;
	[attr: `data-persist:${string}`]: string | boolean | null | undefined;
	[attr: `data-persist__${string}`]: string | boolean | null | undefined;
	"data-query-string"?: string | boolean | null | undefined;
	[attr: `data-query-string__${string}`]: string | boolean | null | undefined;
	"data-replace-url"?: DatastarExpr<El>;
	"data-scroll-into-view"?: string | boolean | null | undefined;
	[attr: `data-scroll-into-view__${string}`]: string | boolean | null | undefined;
	"data-view-transition"?: DatastarExpr<El>;

	// Datastar Rocket + custom data-* attributes
	[attr: `data-rocket:${string}`]: string | boolean | null | undefined;
	"data-if"?: DatastarExpr<El>;
	"data-else-if"?: DatastarExpr<El>;
	"data-else"?: boolean | "" | null | undefined;
	"data-for"?: string | false | null | undefined;
	"data-scope-children"?: boolean | "" | null | undefined;
	[data: `data-${string}`]:
		| AttrValue
		| DatastarTypedExprMap<El>
		| readonly unknown[]
		| Record<string, unknown>;
}

interface HtmlAttributes<El = DomType<"HTMLElement">>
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

interface SvgAttributes extends HtmlAttributes<DomType<"SVGElement">> {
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
		textarea: TextareaAttributes;

		// Interactive
		details: DetailsAttributes;
		dialog: DialogAttributes;
		summary: HtmlAttributes;

		// SVG
		svg: SvgAttributes;
		g: SvgAttributes;
		defs: SvgAttributes;
		symbol: SvgAttributes;
		use: SvgAttributes;
		path: SvgAttributes;
		circle: SvgAttributes;
		ellipse: SvgAttributes;
		rect: SvgAttributes;
		line: SvgAttributes;
		polyline: SvgAttributes;
		polygon: SvgAttributes;
		text: SvgAttributes;
		tspan: SvgAttributes;
		clipPath: SvgAttributes;
		mask: SvgAttributes;
		linearGradient: SvgAttributes;
		radialGradient: SvgAttributes;
		stop: SvgAttributes;
		foreignObject: SvgAttributes;

		// Custom elements (must contain a hyphen per HTML spec)
		[customElement: `${string}-${string}`]: HtmlAttributes;
	}
}
