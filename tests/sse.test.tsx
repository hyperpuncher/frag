import { describe, expect, test } from "bun:test";
import { brotliDecompressSync } from "node:zlib";

import {
	compressResponse,
	executeScript,
	htmlResponse,
	isDatastarRequest,
	negotiateEncoding,
	patchElements,
	patchSignals,
	readSignals,
	redirect,
	removeElements,
	signalsResponse,
	SignalValidationError,
	sseGenerator,
	sseResponse,
	sseStream,
} from "frag/sse";

const decoder = new TextDecoder();

describe("frag/sse", () => {
	test("formats datastar-patch-elements frames", () => {
		const frame = patchElements(
			<div id="msg">
				<span>hello</span>
			</div>,
		);
		expect(frame).toBe(
			'event: datastar-patch-elements\ndata: elements <div id="msg"><span>hello</span></div>\n\n',
		);

		const multi = patchElements("line1\r\nline2", {
			selector: "#list",
			mode: "append",
			namespace: "svg",
			useViewTransition: true,
			viewTransitionSelector: "#main",
			eventId: "e-1",
			retryDuration: 2500,
		});
		expect(multi).toBe(
			[
				"event: datastar-patch-elements",
				"id: e-1",
				"retry: 2500",
				"data: selector #list",
				"data: mode append",
				"data: namespace svg",
				"data: useViewTransition true",
				"data: viewTransitionSelector #main",
				"data: elements line1",
				"data: elements line2",
				"",
				"",
			].join("\n"),
		);
	});

	test("formats datastar-patch-signals and executeScript frames", () => {
		expect(patchSignals({ count: 2 }, { onlyIfMissing: true })).toBe(
			'event: datastar-patch-signals\ndata: onlyIfMissing true\ndata: signals {"count":2}\n\n',
		);

		expect(executeScript("console.log(1)")).toBe(
			'event: datastar-patch-elements\ndata: selector body\ndata: mode append\ndata: elements <script data-effect="el.remove()">console.log(1)</script>\n\n',
		);

		expect(
			executeScript("init()", {
				autoRemove: false,
				attributes: { type: "module", defer: true },
			}),
		).toBe(
			'event: datastar-patch-elements\ndata: selector body\ndata: mode append\ndata: elements <script type="module" defer>init()</script>\n\n',
		);
	});

	test("sseResponse returns 204 for empty events and SSE for non-empty", async () => {
		const empty = sseResponse();
		expect(empty.status).toBe(204);

		const res = sseResponse([
			{ type: "elements", elements: <p id="a">hi</p> },
			{ type: "signals", signals: { done: true } },
			{ type: "script", script: "focus()" },
		]);
		expect(res.headers.get("content-type")).toBe("text/event-stream");
		expect(res.headers.get("cache-control")).toBe("no-cache");
		expect(await res.text()).toBe(
			patchElements(<p id="a">hi</p>) +
				patchSignals({ done: true }) +
				executeScript("focus()"),
		);
	});

	test("sseStream supports finite and keepalive streams", async () => {
		const finite = sseStream((stream) => {
			stream.patchElements(<div id="x">1</div>);
			stream.patchSignals({ ok: true });
		});
		expect(await finite.text()).toBe(
			patchElements(<div id="x">1</div>) + patchSignals({ ok: true }),
		);

		let aborted = false;
		const keepalive = sseStream(() => {}, {
			keepalive: true,
			onAbort: () => {
				aborted = true;
			},
		});
		const reader = (keepalive.body as ReadableStream<Uint8Array>).getReader();
		const first = await reader.read();
		expect(decoder.decode(first.value)).toBe(":\n\n");
		await reader.cancel();
		expect(aborted).toBe(true);
	});

	test("sseGenerator streams frames from an async generator", async () => {
		const res = sseGenerator(async function* () {
			await Promise.resolve();
			yield patchElements(<span id="n">1</span>);
			yield patchSignals({ step: 1 });
		});
		expect(await res.text()).toBe(
			patchElements(<span id="n">1</span>) + patchSignals({ step: 1 }),
		);
	});

	test("readSignals parses GET query and POST JSON bodies", async () => {
		const getReq = new Request(
			"http://localhost/api?datastar=" +
				encodeURIComponent(JSON.stringify({ q: "bun" })),
		);
		expect(await readSignals<{ q: string }>(getReq)).toEqual({ q: "bun" });

		const postReq = new Request("http://localhost/api", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ count: 3 }),
		});
		expect(await readSignals<{ count: number }>(postReq)).toEqual({ count: 3 });

		for (const badReq of [
			new Request("http://localhost/api"),
			new Request("http://localhost/api?datastar=%7Bbad"),
			new Request("http://localhost/api", { method: "POST", body: "{bad" }),
			new Request("http://localhost/api", { method: "POST", body: "[1,2]" }),
		]) {
			const err = await readSignals(badReq).catch((e: unknown) => e);
			expect(err).toBeInstanceOf(SignalValidationError);
			expect((err as SignalValidationError).status).toBe(400);
		}
	});

	test("readSignals supports pi-schema style validators and custom parsers", async () => {
		// Validator (validate)
		const validator = {
			validate(value: unknown) {
				const v = value as { count?: unknown };
				if (typeof v.count === "number") {
					return { ok: true as const, value: { count: v.count } };
				}
				return {
					ok: false as const,
					errors: [{ path: "/count", message: "expected number" }],
				};
			},
		};

		const okReq = new Request("http://localhost/api", {
			method: "POST",
			body: JSON.stringify({ count: 7 }),
		});
		const parsed = await readSignals(okReq, validator);
		expect(parsed).toEqual({ count: 7 });

		const invalidReq = new Request("http://localhost/api", {
			method: "POST",
			body: JSON.stringify({ count: "nope" }),
		});
		await expect(readSignals(invalidReq, validator)).rejects.toBeInstanceOf(
			SignalValidationError,
		);

		// CoercingValidator (parse)
		const coercing = {
			parse(value: unknown) {
				const v = value as { n?: unknown };
				return { ok: true as const, value: { n: Number(v.n) } };
			},
		};
		const coerceReq = new Request("http://localhost/api", {
			method: "POST",
			body: JSON.stringify({ n: "42" }),
		});
		expect(await readSignals(coerceReq, coercing)).toEqual({ n: 42 });

		// Compiled type-guard validator (pi-schema compile().check)
		const checker = {
			check(value: unknown): value is { ok: boolean } {
				return typeof (value as { ok?: unknown }).ok === "boolean";
			},
		};
		expect(
			await readSignals(
				new Request("http://localhost/api", {
					method: "POST",
					body: JSON.stringify({ ok: true }),
				}),
				checker,
			),
		).toEqual({ ok: true });
		await expect(
			readSignals(
				new Request("http://localhost/api", {
					method: "POST",
					body: JSON.stringify({ ok: "no" }),
				}),
				checker,
			),
		).rejects.toBeInstanceOf(SignalValidationError);
	});

	test("supports removeElements, safe redirect, isDatastarRequest, and stream.closed", async () => {
		expect(removeElements("#toast")).toBe(
			"event: datastar-patch-elements\ndata: selector #toast\ndata: mode remove\n\n",
		);
		expect(redirect('/next?a="1"</script>')).toBe(
			'event: datastar-patch-elements\ndata: selector body\ndata: mode append\ndata: elements <script data-effect="el.remove()">setTimeout(() => (window.location.href = "/next?a=\\"1\\"<\\/script>"))</script>\n\n',
		);

		expect(
			isDatastarRequest(
				new Request("http://localhost/", {
					headers: { "datastar-request": "true" },
				}),
			),
		).toBe(true);
		expect(isDatastarRequest(new Request("http://localhost/"))).toBe(false);

		let closedDuring = true;
		let closedAfter = false;
		const res = sseStream((stream) => {
			closedDuring = stream.closed;
			stream.removeElements("#old");
			stream.redirect("/home");
			stream.close();
			closedAfter = stream.closed;
		});
		expect(closedDuring).toBe(false);
		expect(closedAfter).toBe(true);
		expect(await res.text()).toBe(removeElements("#old") + redirect("/home"));
	});

	test("negotiates br > zstd > gzip and compresses finite and streaming SSE responses", async () => {
		expect(negotiateEncoding("gzip, deflate, br, zstd")).toBe("br");
		expect(negotiateEncoding("gzip, zstd")).toBe("zstd");
		expect(negotiateEncoding("gzip")).toBe("gzip");
		expect(negotiateEncoding("zstd;q=0.9, br;q=0.5")).toBe("zstd");
		expect(negotiateEncoding("gzip;q=0.5, identity;q=1")).toBeUndefined();
		expect(negotiateEncoding(null)).toBeUndefined();

		const expected =
			patchElements(<div id="a">hello compressed sse</div>) +
			patchSignals({ ok: true });

		for (const [encoding, decompress] of [
			["zstd", (b: Uint8Array<ArrayBuffer>) => Bun.zstdDecompressSync(b)],
			["br", (b: Uint8Array<ArrayBuffer>) => brotliDecompressSync(b)],
			["gzip", (b: Uint8Array<ArrayBuffer>) => Bun.gunzipSync(b)],
		] as const) {
			const req = new Request("http://localhost/events", {
				headers: { "accept-encoding": encoding },
			});

			// Finite sseResponse
			const finite = sseResponse(
				[
					{
						type: "elements",
						elements: <div id="a">hello compressed sse</div>,
					},
					{ type: "signals", signals: { ok: true } },
				],
				{ request: req },
			);
			expect(finite.headers.get("content-encoding")).toBe(encoding);
			expect(finite.headers.get("vary")).toBe("Accept-Encoding");
			expect(
				decoder.decode(decompress(new Uint8Array(await finite.arrayBuffer()))),
			).toBe(expected);

			// Streaming sseStream
			const streaming = sseStream(
				(stream) => {
					stream.patchElements(<div id="a">hello compressed sse</div>);
					stream.patchSignals({ ok: true });
				},
				{ request: req },
			);
			expect(streaming.headers.get("content-encoding")).toBe(encoding);
			expect(
				decoder.decode(decompress(new Uint8Array(await streaming.arrayBuffer()))),
			).toBe(expected);
		}
	});

	test("htmlResponse and signalsResponse set Datastar headers and optional compression", async () => {
		const htmlRes = htmlResponse(<div id="card">ok</div>, {
			selector: "#card",
			mode: "inner",
			useViewTransition: true,
		});
		expect(htmlRes.headers.get("content-type")).toBe("text/html; charset=utf-8");
		expect(htmlRes.headers.get("datastar-selector")).toBe("#card");
		expect(htmlRes.headers.get("datastar-mode")).toBe("inner");
		expect(htmlRes.headers.get("datastar-use-view-transition")).toBe("true");
		expect(await htmlRes.text()).toBe('<div id="card">ok</div>');

		const req = new Request("http://localhost/", {
			headers: { "accept-encoding": "zstd" },
		});
		const sigRes = signalsResponse(
			{ ready: true },
			{ onlyIfMissing: true, request: req },
		);
		expect(sigRes.headers.get("content-type")).toBe(
			"application/json; charset=utf-8",
		);
		expect(sigRes.headers.get("datastar-only-if-missing")).toBe("true");
		expect(sigRes.headers.get("content-encoding")).toBe("zstd");
		expect(
			decoder.decode(
				Bun.zstdDecompressSync(new Uint8Array(await sigRes.arrayBuffer())),
			),
		).toBe('{"ready":true}');
	});

	test("compressResponse compresses compressible HTTP responses and respects HTTP guards", async () => {
		const payload = "<div>" + "hello world ".repeat(120) + "</div>";
		const req = new Request("http://localhost/page", {
			headers: { "accept-encoding": "br, zstd, gzip" },
		});

		const htmlRes = compressResponse(
			req,
			new Response(payload, {
				headers: {
					"content-type": "text/html; charset=utf-8",
					"content-length": String(payload.length),
					etag: '"abc123"',
				},
			}),
		);
		expect(htmlRes.headers.get("content-encoding")).toBe("br");
		expect(htmlRes.headers.get("vary")).toBe("Accept-Encoding");
		expect(htmlRes.headers.get("etag")).toBe('W/"abc123"');
		expect(htmlRes.headers.has("content-length")).toBe(false);
		expect(
			decoder.decode(
				brotliDecompressSync(new Uint8Array(await htmlRes.arrayBuffer())),
			),
		).toBe(payload);

		const sseRes = compressResponse(
			req,
			sseResponse([{ type: "elements", elements: <p>hi</p> }]),
		);
		expect(sseRes.headers.get("content-encoding")).toBe("br");
		expect(
			decoder.decode(
				brotliDecompressSync(new Uint8Array(await sseRes.arrayBuffer())),
			),
		).toBe(patchElements(<p>hi</p>));

		const plainRes = compressResponse(
			new Request("http://localhost/page"),
			new Response(payload, { headers: { "content-type": "application/json" } }),
		);
		expect(plainRes.headers.has("content-encoding")).toBe(false);
		expect(plainRes.headers.get("vary")).toBe("Accept-Encoding");
		expect(await plainRes.text()).toBe(payload);

		for (const skipped of [
			compressResponse(
				new Request("http://localhost/page", {
					method: "HEAD",
					headers: { "accept-encoding": "br" },
				}),
				new Response(payload, { headers: { "content-type": "text/html" } }),
			),
			compressResponse(
				new Request("http://localhost/page", {
					headers: { "accept-encoding": "br", range: "bytes=0-10" },
				}),
				new Response(payload, { headers: { "content-type": "text/html" } }),
			),
			compressResponse(
				req,
				new Response(payload, {
					headers: {
						"content-type": "text/html",
						"cache-control": "public, no-transform",
					},
				}),
			),
			compressResponse(
				req,
				new Response(payload, { headers: { "content-type": "image/png" } }),
			),
			compressResponse(
				req,
				new Response("tiny", {
					headers: { "content-type": "text/plain", "content-length": "4" },
				}),
			),
		]) {
			expect(skipped.headers.has("content-encoding")).toBe(false);
		}

		const encoded = new Response(payload, {
			headers: { "content-type": "text/plain", "content-encoding": "gzip" },
		});
		expect(compressResponse(req, encoded)).toBe(encoded);
	});
});
