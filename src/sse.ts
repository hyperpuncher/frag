import { Readable } from "node:stream";
import {
	type BrotliCompress,
	brotliCompressSync,
	constants,
	createBrotliCompress,
	createGzip,
	createZstdCompress,
	type Gzip,
	type ZstdCompress,
} from "node:zlib";

import type { SignalsRecord } from "./datastar";
import { escapeAttr } from "./escape";
import { Html } from "./html";

const ENCODINGS = ["br", "zstd", "gzip"] as const;
const DEFAULT_MIN_COMPRESSION_SIZE = 1_024;
const COMPRESSIBLE_APP_TYPES = new Set([
	"application/javascript",
	"application/json",
	"application/xml",
]);

export type SseEncoding = (typeof ENCODINGS)[number];
type StreamCompressor = ZstdCompress | BrotliCompress | Gzip;

export type PatchMode =
	"outer" | "inner" | "replace" | "prepend" | "append" | "before" | "after" | "remove";

export type PatchNamespace = "html" | "svg" | "mathml";

/** Common SSE frame metadata options. */
export type SseEventOptions = {
	/** SSE `id:` field for resumable streams. */
	eventId?: string;
	/** SSE `retry:` reconnection delay in milliseconds. */
	retryDuration?: number;
};

/**
 * Options for `datastar-patch-elements` frames.
 *
 * @see https://data-star.dev/reference/sse_events#datastar-patch-elements
 */
export type PatchElementsOptions = SseEventOptions & {
	/** CSS selector targeting the DOM node to patch (defaults to matching by `id`). */
	selector?: string;
	/** Patch strategy (`"outer"` default, `"inner"`, `"replace"`, `"prepend"`, `"append"`, `"before"`, `"after"`, `"remove"`). */
	mode?: PatchMode;
	/** Element namespace (`"html"` default, `"svg"`, or `"mathml"`). */
	namespace?: PatchNamespace;
	/** Wrap the DOM patch in `document.startViewTransition()`. */
	useViewTransition?: boolean;
	/** Scope the view transition to a specific CSS selector. */
	viewTransitionSelector?: string;
};

/**
 * Options for `datastar-patch-signals` frames.
 *
 * @see https://data-star.dev/reference/sse_events#datastar-patch-signals
 */
export type PatchSignalsOptions = SseEventOptions & {
	/** Patch signals only if they do not already exist on the client. */
	onlyIfMissing?: boolean;
};

/** Options for `executeScript` / `redirect` frames. */
export type ExecuteScriptOptions = SseEventOptions & {
	/** Remove the `<script>` tag automatically after execution (default: `true`). */
	autoRemove?: boolean;
	/** Extra attributes added to the `<script>` tag (e.g. `{ type: "module" }`). */
	attributes?: Record<string, string | boolean>;
};

export type DatastarEvent =
	| { type: "elements"; elements: Html | string; options?: PatchElementsOptions }
	| { type: "remove"; selector: string; options?: SseEventOptions }
	| {
			type: "signals";
			signals: Partial<SignalsRecord> | Record<string, unknown> | string;
			options?: PatchSignalsOptions;
	  }
	| { type: "script"; script: string; options?: ExecuteScriptOptions }
	| { type: "redirect"; url: string; options?: ExecuteScriptOptions };

/** Handle passed to the `sseStream(onStart)` callback for emitting Datastar SSE frames. */
export type SseStream = {
	/** `true` once the stream has been closed or aborted by the client. */
	readonly closed: boolean;
	/** Emit a `datastar-patch-elements` frame. */
	patchElements(elements: Html | string, options?: PatchElementsOptions): void;
	/** Emit a `datastar-patch-elements` frame with `mode: "remove"`. */
	removeElements(selector: string, options?: SseEventOptions): void;
	/** Emit a `datastar-patch-signals` frame. */
	patchSignals(
		signals: Partial<SignalsRecord> | Record<string, unknown> | string,
		options?: PatchSignalsOptions,
	): void;
	/** Append and run a `<script>` element via `datastar-patch-elements`. */
	executeScript(script: string, options?: ExecuteScriptOptions): void;
	/** Navigate the browser to `url` safely via `executeScript`. */
	redirect(url: string, options?: ExecuteScriptOptions): void;
	/** Send a raw pre-formatted SSE frame string. */
	send(frame: string): void;
	/** Close the SSE stream cleanly. */
	close(): void;
};

type ResponseHeaders = ConstructorParameters<typeof Headers>[0];

export type SseResponseOptions = {
	headers?: ResponseHeaders;
	/** When provided, negotiates and applies streaming compression (`br` > `zstd` > `gzip`). */
	request?: Request;
};

export type SseStreamOptions = SseResponseOptions & {
	/** Keep the stream open after `onStart` resolves and send an initial `:` comment to flush headers. */
	keepalive?: boolean;
	/** Called when the client disconnects or cancels the stream. */
	onAbort?: () => void;
};

const sseComment = Buffer.from(":\n\n");

export const sseHeaders: Readonly<Record<string, string>> = {
	"cache-control": "no-cache",
	"content-type": "text/event-stream",
};

function dataLines(name: string, value: string): string {
	const hasLf = value.indexOf("\n") !== -1;
	const hasCr = value.indexOf("\r") !== -1;
	if (!hasLf && !hasCr) {
		return `data: ${name} ${value}\n`;
	}
	const normalized = hasCr ? value.replace(/\r\n?/g, "\n") : value;
	const prefix = `data: ${name} `;
	return `${prefix}${normalized.replaceAll("\n", `\n${prefix}`)}\n`;
}

function formatEvent(type: string, data: string, options?: SseEventOptions): string {
	let frame = `event: ${type}\n`;
	if (options?.eventId) {
		frame += `id: ${options.eventId}\n`;
	}
	if (options?.retryDuration !== undefined && options.retryDuration !== 1000) {
		frame += `retry: ${options.retryDuration}\n`;
	}
	return frame + data + "\n";
}

/** Formats a `datastar-patch-elements` SSE event frame. */
export function patchElements(
	elements: Html | string,
	options: PatchElementsOptions = {},
): string {
	const html = elements instanceof Html ? elements.html : elements;
	let lines = "";

	if (options.selector) {
		lines += dataLines("selector", options.selector);
	}
	if (options.mode && options.mode !== "outer") {
		lines += dataLines("mode", options.mode);
	}
	if (options.namespace && options.namespace !== "html") {
		lines += dataLines("namespace", options.namespace);
	}
	if (options.useViewTransition) {
		lines += dataLines("useViewTransition", "true");
	}
	if (options.viewTransitionSelector) {
		lines += dataLines("viewTransitionSelector", options.viewTransitionSelector);
	}
	if (html) {
		lines += dataLines("elements", html);
	}

	return formatEvent("datastar-patch-elements", lines, options);
}

/** Formats a `datastar-patch-elements` removal frame for `selector`. */
export function removeElements(selector: string, options: SseEventOptions = {}): string {
	return patchElements("", {
		eventId: options.eventId,
		retryDuration: options.retryDuration,
		selector,
		mode: "remove",
	});
}

/** Formats a `datastar-patch-signals` SSE event frame. */
export function patchSignals(
	signals: Partial<SignalsRecord> | Record<string, unknown> | string,
	options: PatchSignalsOptions = {},
): string {
	const payload = typeof signals === "string" ? signals : JSON.stringify(signals);
	let lines = "";

	if (options.onlyIfMissing) {
		lines += dataLines("onlyIfMissing", "true");
	}
	lines += dataLines("signals", payload);

	return formatEvent("datastar-patch-signals", lines, options);
}

/** Formats a script execution event via an appended `<script>` patch. */
export function executeScript(
	script: string,
	options: ExecuteScriptOptions = {},
): string {
	let attrs = "";
	if (options.autoRemove !== false) {
		attrs += ' data-effect="el.remove()"';
	}
	if (options.attributes) {
		for (const key in options.attributes) {
			const val = options.attributes[key];
			if (val === true) {
				attrs += " " + key;
			} else if (typeof val === "string") {
				attrs += " " + key + '="' + escapeAttr(val) + '"';
			}
		}
	}
	return patchElements(`<script${attrs}>${script}</script>`, {
		selector: "body",
		mode: "append",
		eventId: options.eventId,
		retryDuration: options.retryDuration,
	});
}

/** Formats a safe client redirect via `executeScript`. */
export function redirect(url: string, options: ExecuteScriptOptions = {}): string {
	const safeUrl = JSON.stringify(url)
		.replaceAll("</", "<\\/")
		.replaceAll("\u2028", "\\u2028")
		.replaceAll("\u2029", "\\u2029");
	return executeScript(
		`setTimeout(() => (window.location.href = ${safeUrl}))`,
		options,
	);
}

/** Returns true when the request was initiated by Datastar (`Datastar-Request: true`). */
export function isDatastarRequest(request: Request): boolean {
	return request.headers.get("datastar-request") === "true";
}

/** Negotiates the best supported encoding from `Accept-Encoding` (`br` > `zstd` > `gzip`). */
export function negotiateEncoding(
	acceptEncoding: string | null,
): SseEncoding | undefined {
	if (!acceptEncoding?.trim()) return undefined;
	const qualities = new Map<string, number>();
	for (const entry of acceptEncoding.split(",")) {
		const [rawName, ...params] = entry.split(";");
		const name = rawName?.trim().toLowerCase();
		if (!name) continue;
		let quality = 1;
		for (const param of params) {
			const [k, v] = param.split("=", 2);
			if (k?.trim().toLowerCase() !== "q") continue;
			const trimmed = v?.trim() ?? "";
			quality = /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(trimmed)
				? Number(trimmed)
				: 0;
			break;
		}
		qualities.set(name, Math.max(qualities.get(name) ?? 0, quality));
	}
	const wildcard = qualities.get("*") ?? 0;
	let selected: SseEncoding | undefined;
	let selectedQuality = 0;
	for (const encoding of ENCODINGS) {
		const quality = qualities.get(encoding) ?? wildcard;
		if (quality > selectedQuality) {
			selected = encoding;
			selectedQuality = quality;
		}
	}
	const identityQuality = qualities.get("identity");
	if (identityQuality !== undefined && identityQuality > selectedQuality) {
		return undefined;
	}
	return selected;
}

function appendVaryAcceptEncoding(headers: Headers): void {
	const current = headers.get("vary");
	if (!current) {
		headers.set("vary", "Accept-Encoding");
		return;
	}
	const values = current.split(",").map((entry) => entry.trim().toLowerCase());
	if (!values.includes("*") && !values.includes("accept-encoding")) {
		headers.set("vary", `${current}, Accept-Encoding`);
	}
}

function createStreamCompressor(encoding: SseEncoding): StreamCompressor {
	switch (encoding) {
		case "br":
			// Quality 5 + 1 MiB window (lgwin 20) matches default size with 4x less RAM per keepalive stream.
			return createBrotliCompress({
				params: {
					[constants.BROTLI_PARAM_QUALITY]: 5,
					[constants.BROTLI_PARAM_LGWIN]: 20,
				},
			});
		case "zstd":
			return createZstdCompress({
				params: {
					[constants.ZSTD_c_compressionLevel]: 3,
					[constants.ZSTD_c_windowLog]: 20,
				},
			});
		case "gzip":
			return createGzip({ level: 4 });
	}
}

function flushOperation(encoding: SseEncoding): number {
	switch (encoding) {
		case "zstd":
			return constants.ZSTD_e_flush;
		case "br":
			return constants.BROTLI_OPERATION_FLUSH;
		case "gzip":
			return constants.Z_SYNC_FLUSH;
	}
}

type StreamReader = {
	read(): Promise<{ done: boolean; value?: Uint8Array }>;
	cancel(reason?: unknown): Promise<void>;
	releaseLock(): void;
};

function responseContentType(headers: Headers): string | undefined {
	return headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
}

function isCompressibleContentType(contentType: string): boolean {
	return (
		contentType.startsWith("text/") ||
		contentType === "image/svg+xml" ||
		COMPRESSIBLE_APP_TYPES.has(contentType) ||
		contentType.endsWith("+json") ||
		contentType.endsWith("+xml")
	);
}

async function pumpCompressedStream(
	reader: StreamReader,
	compressor: StreamCompressor,
	flushEncoding?: SseEncoding,
): Promise<void> {
	let sourceEnded = false;
	const cancelSource = () => {
		if (!sourceEnded) void reader.cancel().catch(() => {});
	};
	compressor.once("close", cancelSource);
	const op = flushEncoding ? flushOperation(flushEncoding) : undefined;
	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done || !value) {
				sourceEnded = true;
				break;
			}
			await new Promise<void>((resolve, reject) => {
				compressor.write(value, (err) => (err ? reject(err) : resolve()));
			});
			if (op !== undefined) {
				await new Promise<void>((resolve) => {
					compressor.flush(op, () => resolve());
				});
			}
		}
		if (!compressor.destroyed) {
			await new Promise<void>((resolve) => {
				compressor.end(() => resolve());
			});
		}
	} catch (error) {
		await reader.cancel(error).catch(() => {});
		if (!compressor.destroyed) {
			compressor.destroy(error instanceof Error ? error : new Error(String(error)));
		}
	} finally {
		compressor.off("close", cancelSource);
		reader.releaseLock();
	}
}

export type CompressResponseOptions = {
	/** Minimum `Content-Length` in bytes before compressing non-SSE responses (default `1024`). */
	minSize?: number;
};

/**
 * Compresses an HTTP `Response` using the best client-supported encoding (`br` > `zstd` > `gzip`).
 * Applies per-chunk flushing for `text/event-stream` (SSE) responses, and compresses
 * compressible non-SSE responses while respecting `HEAD`, `Range`, `206`, `Content-Range`,
 * `Cache-Control: no-transform`, `minSize`, weak `ETag`, and `Vary: Accept-Encoding`.
 */
export function compressResponse(
	request: Request,
	response: Response,
	options: CompressResponseOptions = {},
): Response {
	if (!response.body || response.headers.has("content-encoding")) {
		return response;
	}
	const contentType = responseContentType(response.headers);
	const isSse = contentType === "text/event-stream";

	if (!isSse) {
		if (
			request.method === "HEAD" ||
			request.headers.has("range") ||
			response.status === 206 ||
			response.headers.has("content-range") ||
			response.headers
				.get("cache-control")
				?.toLowerCase()
				.includes("no-transform") ||
			!contentType ||
			!isCompressibleContentType(contentType)
		) {
			return response;
		}
		const minSize = options.minSize ?? DEFAULT_MIN_COMPRESSION_SIZE;
		const contentLength = response.headers.get("content-length");
		if (contentLength && Number(contentLength) < minSize) {
			return response;
		}
	}

	const encoding = negotiateEncoding(request.headers.get("accept-encoding"));
	if (!encoding) {
		if (isSse) return response;
		const headers = new Headers(response.headers);
		appendVaryAcceptEncoding(headers);
		return new Response(response.body, {
			status: response.status,
			statusText: response.statusText,
			headers,
		});
	}

	const headers = new Headers(response.headers);
	appendVaryAcceptEncoding(headers);
	headers.set("content-encoding", encoding);
	headers.delete("content-length");
	const etag = headers.get("etag");
	if (etag && !etag.startsWith("W/")) {
		headers.set("etag", `W/${etag}`);
	}

	const compressor = createStreamCompressor(encoding);
	void pumpCompressedStream(
		response.body.getReader(),
		compressor,
		isSse ? encoding : undefined,
	);
	const compressedBody: object = Readable.toWeb(compressor);
	return new Response(compressedBody as ReadableStream<Uint8Array>, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
}

function compressPayloadSync(payload: string, encoding: SseEncoding): Uint8Array {
	const bytes = Buffer.from(payload);
	switch (encoding) {
		case "br":
			return brotliCompressSync(bytes, {
				params: { [constants.BROTLI_PARAM_QUALITY]: 5 },
			});
		case "zstd":
			return Bun.zstdCompressSync(bytes, { level: 3 });
		case "gzip":
			return Bun.gzipSync(bytes, { level: 4 });
	}
}

function mergeHeaders(
	extra?: ResponseHeaders,
): Headers | Readonly<Record<string, string>> {
	if (!extra) {
		return sseHeaders;
	}
	const headers = new Headers(sseHeaders);
	for (const [k, v] of new Headers(extra)) {
		headers.set(k, v);
	}
	return headers;
}

/**
 * Creates a Datastar SSE `Response` backed by a `ReadableStream`.
 * Finite streams close after `onStart`; set `keepalive: true` for long-lived streams.
 */
export function sseStream(
	onStart: (stream: SseStream) => Promise<void> | void,
	options: SseStreamOptions = {},
): Response {
	let closed = false;
	const body = new ReadableStream<Uint8Array>({
		start(controller) {
			let wrote = false;
			const write = (frame: string | Uint8Array) => {
				if (closed) {
					return;
				}
				controller.enqueue(
					typeof frame === "string" ? Buffer.from(frame) : frame,
				);
				wrote = true;
			};
			const close = () => {
				if (closed) {
					return;
				}
				closed = true;
				try {
					controller.close();
				} catch {
					// Already closed.
				}
			};
			const stream: SseStream = {
				get closed() {
					return closed;
				},
				patchElements: (elements, opts) => write(patchElements(elements, opts)),
				removeElements: (selector, opts) => write(removeElements(selector, opts)),
				patchSignals: (signals, opts) => write(patchSignals(signals, opts)),
				executeScript: (script, opts) => write(executeScript(script, opts)),
				redirect: (url, opts) => write(redirect(url, opts)),
				send: write,
				close,
			};

			const finish = () => {
				if (!options.keepalive) {
					close();
				} else if (!wrote) {
					write(sseComment);
				}
			};
			const fail = (error: unknown) => {
				options.onAbort?.();
				if (!closed) {
					closed = true;
					controller.error(error);
				}
			};

			try {
				const result = onStart(stream);
				if (result instanceof Promise) {
					result.then(finish, fail);
					return;
				}
				finish();
			} catch (error) {
				fail(error);
			}
		},
		cancel() {
			closed = true;
			options.onAbort?.();
		},
	});

	const response = new Response(body, { headers: mergeHeaders(options.headers) });
	return options.request ? compressResponse(options.request, response) : response;
}

/**
 * Creates a Datastar SSE `Response` from an async generator yielding formatted frames.
 * Uses Bun's native async generator `Response` body directly.
 */
export function sseGenerator(
	generator: () => AsyncGenerator<string, void, unknown>,
	options: SseResponseOptions = {},
): Response {
	// Consumers with "DOM" in tsconfig `lib` resolve `Response` against `lib.dom.d.ts`, whose `BodyInit` omits Bun's async generator body.
	// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
	const response = new Response(generator as unknown as ReadableStream, {
		headers: mergeHeaders(options.headers),
	});
	return options.request ? compressResponse(options.request, response) : response;
}

/**
 * Builds a finite Datastar SSE `Response`. Returns HTTP 204 when `events` is empty.
 */
export function sseResponse(
	events: readonly DatastarEvent[] = [],
	options: SseResponseOptions = {},
): Response {
	if (events.length === 0) {
		return new Response(null, { status: 204 });
	}
	let payload = "";
	for (let i = 0; i < events.length; i++) {
		const event = events[i]!;
		if (event.type === "elements") {
			payload += patchElements(event.elements, event.options);
		} else if (event.type === "remove") {
			payload += removeElements(event.selector, event.options);
		} else if (event.type === "signals") {
			payload += patchSignals(event.signals, event.options);
		} else if (event.type === "redirect") {
			payload += redirect(event.url, event.options);
		} else {
			payload += executeScript(event.script, event.options);
		}
	}
	const encoding = options.request
		? negotiateEncoding(options.request.headers.get("accept-encoding"))
		: undefined;
	if (encoding) {
		const headers = new Headers(mergeHeaders(options.headers));
		appendVaryAcceptEncoding(headers);
		headers.set("content-encoding", encoding);
		return new Response(
			compressPayloadSync(payload, encoding) as Uint8Array<ArrayBuffer>,
			{
				headers,
			},
		);
	}
	return new Response(payload, { headers: mergeHeaders(options.headers) });
}

export type HtmlResponseOptions = PatchElementsOptions & {
	status?: number;
	headers?: ResponseHeaders;
	/** When provided, negotiates and applies compression (`br` > `zstd` > `gzip`). */
	request?: Request;
};

/**
 * Builds a `text/html; charset=utf-8` `Response` for full pages or one-shot Datastar HTML patches.
 */
export function htmlResponse(
	elements: Html | string,
	options: HtmlResponseOptions = {},
): Response {
	const html = elements instanceof Html ? elements.html : elements;
	const headers = new Headers(options.headers);
	if (!headers.has("content-type")) {
		headers.set("content-type", "text/html; charset=utf-8");
	}
	if (options.selector) {
		headers.set("datastar-selector", options.selector);
	}
	if (options.mode && options.mode !== "outer") {
		headers.set("datastar-mode", options.mode);
	}
	if (options.useViewTransition) {
		headers.set("datastar-use-view-transition", "true");
	}
	if (options.viewTransitionSelector) {
		headers.set("datastar-view-transition-selector", options.viewTransitionSelector);
	}
	const encoding = options.request
		? negotiateEncoding(options.request.headers.get("accept-encoding"))
		: undefined;
	if (encoding) {
		appendVaryAcceptEncoding(headers);
		headers.set("content-encoding", encoding);
		return new Response(
			compressPayloadSync(html, encoding) as Uint8Array<ArrayBuffer>,
			{ status: options.status, headers },
		);
	}
	return new Response(html, { status: options.status, headers });
}

export type SignalsResponseOptions = {
	onlyIfMissing?: boolean;
	status?: number;
	headers?: ResponseHeaders;
	/** When provided, negotiates and applies compression (`br` > `zstd` > `gzip`). */
	request?: Request;
};

/**
 * Builds an `application/json` `Response` for one-shot Datastar signal patches.
 */
export function signalsResponse(
	signals: Partial<SignalsRecord> | Record<string, unknown> | string,
	options: SignalsResponseOptions = {},
): Response {
	const payload = typeof signals === "string" ? signals : JSON.stringify(signals);
	const headers = new Headers(options.headers);
	if (!headers.has("content-type")) {
		headers.set("content-type", "application/json; charset=utf-8");
	}
	if (options.onlyIfMissing) {
		headers.set("datastar-only-if-missing", "true");
	}
	const encoding = options.request
		? negotiateEncoding(options.request.headers.get("accept-encoding"))
		: undefined;
	if (encoding) {
		appendVaryAcceptEncoding(headers);
		headers.set("content-encoding", encoding);
		return new Response(
			compressPayloadSync(payload, encoding) as Uint8Array<ArrayBuffer>,
			{ status: options.status, headers },
		);
	}
	return new Response(payload, { status: options.status, headers });
}

/**
 * Structural validator interface compatible with `@earendil-works/pi-schema`
 * (`compile().check`, `validate`, `parse`) or any custom parser function.
 */
export type SignalValidator<T> =
	| {
			parse(
				value: unknown,
			):
				| { readonly ok: true; readonly value: T }
				| { readonly ok: false; readonly errors: readonly unknown[] };
	  }
	| {
			validate(
				value: unknown,
			):
				| { readonly ok: true; readonly value: T }
				| { readonly ok: false; readonly errors: readonly unknown[] };
	  }
	| {
			check(value: unknown): value is T;
	  }
	| ((value: unknown) => T);

export class SignalValidationError extends Error {
	readonly status = 400;
	readonly errors: readonly unknown[];

	constructor(message: string, errors: readonly unknown[] = []) {
		super(message);
		this.name = "SignalValidationError";
		this.errors = errors;
	}
}

/**
 * Reads Datastar client signals from a `Request` (`?datastar=` on GET/DELETE, JSON body otherwise).
 * Optionally validates and types the payload with a `pi-schema` validator or custom parser.
 * Throws `SignalValidationError` (with `status = 400`) for missing, malformed, or invalid payloads.
 */
export async function readSignals<T = Record<string, unknown>>(
	request: Request,
): Promise<T>;
export async function readSignals<T>(
	request: Request,
	validator: SignalValidator<T>,
): Promise<T>;
export async function readSignals<T = Record<string, unknown>>(
	request: Request,
	validator?: SignalValidator<T>,
): Promise<T | Record<string, unknown>> {
	let parsed: unknown;

	if (request.method === "GET" || request.method === "DELETE") {
		const url = new URL(request.url);
		const rawParam = url.searchParams.get("datastar");
		if (rawParam === null) {
			throw new SignalValidationError("Missing datastar query parameter.");
		}
		try {
			parsed = JSON.parse(rawParam);
		} catch {
			throw new SignalValidationError("Invalid Datastar JSON query parameter.");
		}
	} else {
		try {
			parsed = await request.json();
		} catch {
			throw new SignalValidationError("Invalid Datastar JSON body.");
		}
	}

	if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
		throw new SignalValidationError("Datastar signals must be a JSON object.");
	}

	if (!validator) {
		return parsed as Record<string, unknown>;
	}

	if (typeof validator === "function") {
		return validator(parsed);
	}
	if ("parse" in validator || "validate" in validator) {
		const result =
			"parse" in validator ? validator.parse(parsed) : validator.validate(parsed);
		if (!result.ok) {
			throw new SignalValidationError("Invalid Datastar signals.", result.errors);
		}
		return result.value;
	}
	if (!validator.check(parsed)) {
		throw new SignalValidationError("Invalid Datastar signals.");
	}
	return parsed;
}
