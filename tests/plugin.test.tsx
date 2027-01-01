import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { transformFrag } from "frag/plugin";

const fragEntry = join(import.meta.dir, "../src/index.ts");
let tempDir = "";
let moduleCounter = 0;

beforeAll(async () => {
	tempDir = await mkdtemp(join(tmpdir(), "frag-plugin-test-"));
});

afterAll(async () => {
	if (tempDir) await rm(tempDir, { recursive: true, force: true });
});

type CompiledMod = Record<string, (...args: any[]) => unknown>;

async function compileAndLoad(
	source: string,
): Promise<{ compiled: string; mod: CompiledMod }> {
	const compiled = transformFrag(
		source.replaceAll('from "frag"', `from "${fragEntry}"`),
		"tsx",
		fragEntry,
	);
	const file = join(tempDir, `mod-${++moduleCounter}.mjs`);
	await Bun.write(file, compiled);
	const mod = (await import(file)) as CompiledMod;
	return { compiled, mod };
}

describe("frag/plugin compiler", () => {
	test("folds static JSX trees, style, and data-signals objects into a single raw() literal", () => {
		const out = transformFrag(`
			export function View() {
				return (
					<div
						class="card"
						style={{ backgroundColor: "red", "--gap": 4 }}
						data-signals__ifmissing={{ open: false, tab: "all" }}
						data-preserve-attr={["open", "style"]}
						data-ignore-morph
					>
						<input type="text" disabled />
						<span>{"Hello & <world>"}</span>
					</div>
				);
			}
		`);
		expect(out).not.toContain("__fa(");
		expect(out).not.toContain("__fs(");
		expect(out).not.toContain("__fn(");
		expect(out).toContain("background-color:red;--gap:4;");
		expect(out).toContain(
			'data-signals__ifmissing=\\"{&quot;open&quot;:false,&quot;tab&quot;:&quot;all&quot;}\\"',
		);
		expect(out).toContain('data-preserve-attr=\\"open style\\"');
		expect(out).toContain(
			'<input type=\\"text\\" disabled><span>Hello &amp; &lt;world&gt;</span></div>")',
		);
	});

	test("preserves single-line and multiline import attributes stripped by Bun.Transpiler", () => {
		const out = transformFrag(`
			import icon from "./icon.svg" with { type: "text" };
			import {
				k,
			} from "./data.json" with { type: "json" };
			export const View = () => <div data-k={k}>{icon}</div>;
		`);
		expect(out).toContain('import icon from "./icon.svg" with { type: "text" };');
		expect(out).toContain('from "./data.json" with { type: "json" };');
	});

	test("rejects ambient $ or $$ used outside data-* arrows and ds() at compile time", () => {
		expect(() =>
			transformFrag(
				`import { $ } from "frag"; export const x = $.prompt;`,
				"tsx",
				"frag",
				"bad.tsx",
			),
		).toThrow(
			/frag: \$ can only be used inside a data-\* arrow or ds\(\) \(bad\.tsx:\d+:\d+\)/,
		);

		expect(() =>
			transformFrag(
				`import { ds } from "frag"; export const run = () => ds.post("/x");`,
				"tsx",
				"frag",
			),
		).toThrow("frag: ds.<action> can only be used inside a data-* arrow or ds()");

		expect(() =>
			transformFrag(
				`import { $$ } from "frag"; export const y = $$.count;`,
				"tsx",
				"frag",
			),
		).toThrow("frag: $$ can only be used inside a data-* arrow or ds()");
	});

	test("compiles dynamic props, fragments, spreads, components, and regexes without import collisions", async () => {
		const { mod } = await compileAndLoad(
			`
			import { raw, render } from "frag";

			function Icon(props: { name: string }) {
				return <svg aria-hidden="true"><use href={\`#\${props.name}\`} /></svg>;
			}

			export function renderSample(opts: {
				id: string;
				title: string;
				active: boolean;
				extra: Record<string, unknown>;
			}) {
				const re = /foo\\/bar/g;
				return render(
					<section id={opts.id} class={["box", opts.active && "on"]} style={{ "--x": 1 }}>
						<Icon name="check" />
						<>
							<span data-signals={{ ok: true }}>{opts.title}</span>
							{opts.active && <em data-show="$ok">active</em>}
							<div {...opts.extra}>{raw("<b>raw</b>")}</div>
						</>
						{re.test("foo/bar") ? "yes" : "no"}
					</section>
				);
			}
		`,
		);
		expect(
			mod.renderSample!({
				id: "s1",
				title: "<hi>",
				active: true,
				extra: { "data-id": "42", hidden: true },
			}),
		).toBe(
			'<section id="s1" class="box on" style="--x:1;"><svg aria-hidden="true"><use href="#check"></use></svg><span data-signals="{&quot;ok&quot;:true}">&lt;hi&gt;</span><em data-show="$ok">active</em><div data-id="42" hidden><b>raw</b></div>yes</section>',
		);
	});

	test("compiles typed Datastar arrows, $ signals, $$ rocket signals, ds actions, auto-captured server values, and preserves template newlines", async () => {
		const { mod } = await compileAndLoad(
			`
			import { $, $$, ds, render } from "frag";

			export function RenameInput(props: { endpoint: string; path: string; open: boolean }) {
				return render(
					<input
						type="text"
						data-attr:disabled={() => $._renaming}
						data-on:input={() => ($.status = "")}
						data-init={(node) => props.open ? node.focus() : node.blur()}
						data-effect={props.open ? (node) => node.focus() : (node) => node.blur()}
						data-class={{
							active: () => $.editing && !$._renaming,
							staticCls: "$flag",
						}}
						data-on:click={(e) => {
							if (e.shiftKey) return;
							$.path = props.path;
							$$.localCount++;
							$.note = \`line1
line2\`;
							ds.post(props.endpoint, { payload: { path: $.path } });
						}}
					/>,
				);
			}
		`,
		);
		const html = mod.RenameInput!({
			endpoint: "/api/rename",
			path: 'dir/"a"',
			open: true,
		});

		expect(html).toContain('data-attr:disabled="$_renaming"');
		expect(html).toContain("data-on:input=\"$status = ''\"");
		expect(html).toContain('data-effect="el.focus()"');
		expect(html).toContain(
			`data-class="{'active':$editing && !$_renaming,'staticCls':$flag}"`,
		);
		expect(html).toContain(
			"data-on:click=\"if (evt.shiftKey) return; $path = 'dir/&quot;a&quot;'; $$localCount++; $note = `line1\nline2`; @post('/api/rename', { payload: { path: $path } });\"",
		);
	});

	test("compiles ds() helpers, static class arrays, and inline static spreads without runtime _cls/_el", async () => {
		const { compiled, mod } = await compileAndLoad(
			`
			import { $, ds, render } from "frag";

			export function makeAction(url: string) {
				return ds(() => ds.post(url, { payload: { q: $.query } }));
			}

			export function SearchInput(props: { active: boolean; url: string }) {
				return render(
					<input
						class={["input", props.active && "is-active"]}
						data-init={{ delay: "200ms", run: () => ($.ready = true) }}
						data-on-interval={{ duration: { wait: "1s", leading: true }, run: () => $.ticks++ }}
						data-on-intersect={{ once: true, threshold: 50, run: () => ds.get(props.url) }}
						data-on:input={{
							debounce: "50ms",
							prevent: true,
							run: () => ds.get(props.url, { payload: { q: $.query } }),
						}}
					/>,
				);
			}
		`,
		);

		expect(compiled).not.toContain("__fc(");
		expect(compiled).not.toContain("__fe(");
		expect(mod.makeAction!("/search")).toBe(
			"@post('/search', { payload: { q: $query } })",
		);
		expect(mod.SearchInput!({ active: true, url: "/list" })).toBe(
			'<input class="input is-active" data-init__delay.200ms="$ready = true" data-on-interval__duration.1s.leading="$ticks++" data-on-intersect__once__threshold.50="@get(\'/list\')" data-on:input__prevent__debounce.50ms="@get(\'/list\', { payload: { q: $query } })">',
		);
		expect(mod.SearchInput!({ active: false, url: "/list" })).toBe(
			'<input class="input" data-init__delay.200ms="$ready = true" data-on-interval__duration.1s.leading="$ticks++" data-on-intersect__once__threshold.50="@get(\'/list\')" data-on:input__prevent__debounce.50ms="@get(\'/list\', { payload: { q: $query } })">',
		);
	});

	test("unwraps render(), inlines conditionals and .map() lists, and captures optional chains and loop vars", async () => {
		const { compiled, mod } = await compileAndLoad(
			`
			import { $, ds, render } from "frag";

			function Badge(props: { text: string }) {
				return <span class="badge">{props.text}</span>;
			}

			export function List(props: {
				user?: { name: string };
				items: Array<{ id: string; active: boolean; tag?: string }>;
			}) {
				const rows: string[] = [];
				for (const item of props.items) {
					rows.push(
						render(
							<button data-on:click={() => ($.picked = item.id)}>
								{item.id}
							</button>,
						),
					);
				}
				return { rows, html: render(
					<section data-on:click={() => ($.who = props.user?.name ?? "anon")}>
						<ul>
							{props.items.map((item) => (
								<li id={item.id} data-on:click={() => ds.post("/open", { payload: { id: item.id } })}>
									{item.active ? <strong>{item.id}</strong> : <span>{item.id}</span>}
									{item.tag && <Badge text={item.tag} />}
								</li>
							))}
						</ul>
					</section>,
				) };
			}
		`,
		);

		expect(compiled).not.toContain("render(__fr(");
		expect(compiled).toContain('.join("")');
		expect(compiled).toContain("__fp(");
		const { rows, html } = mod.List!({
			user: { name: "ada" },
			items: [
				{ id: "a", active: true, tag: "new" },
				{ id: "b", active: false },
			],
		}) as { rows: string[]; html: string };
		expect(rows).toEqual([
			"<button data-on:click=\"$picked = 'a'\">a</button>",
			"<button data-on:click=\"$picked = 'b'\">b</button>",
		]);
		expect(html).toBe(
			"<section data-on:click=\"$who = 'ada' ?? 'anon'\"><ul><li id=\"a\" data-on:click=\"@post('/open', { payload: { id: 'a' } })\"><strong>a</strong><span class=\"badge\">new</span></li><li id=\"b\" data-on:click=\"@post('/open', { payload: { id: 'b' } })\"><span>b</span></li></ul></section>",
		);
	});

	test("bypasses Datastar statement splitting for block bodies and nested semicolons on returnsValue attributes", async () => {
		const { mod } = await compileAndLoad(`
			import { $, ds, render } from "frag";

			export function View(url: string) {
				return render(
					<div>
						<div
							data-on-signal-patch={() => {
								if (document.getElementById("pop")?.matches(":popover-open")) {
									ds.get(url);
								}
							}}
							data-text={() => {
								const n = $.count;
								return n > 0 ? String(n) : "empty";
							}}
							data-show={() => $.open}
							data-on:click={() => {
								if ($.open) {
									ds.post(url);
								}
							}}
						/>
						<input
							data-on-signal-patch={(el) =>
								queueMicrotask(() => {
									const root = el.closest(".command");
									if (root) window.refresh(root);
								})
							}
							data-text={() => "a;b"}
							data-class={{
								active: () => {
									const n = $.count;
									return n > 0;
								},
							}}
						/>
					</div>,
				);
			}
		`);
		const html = mod.View!("/models/list");
		expect(html).toContain(
			`data-on-signal-patch="return (() => { if (document.getElementById('pop')?.matches(':popover-open')) { @get('/models/list'); } })()"`,
		);
		expect(html).toContain(
			`data-text="return (() => { const n = $count; return n > 0 ? String(n) : 'empty'; })()"`,
		);
		expect(html).toContain(
			`data-on-signal-patch="return queueMicrotask(() => { const root = el.closest('.command'); if (root) window.refresh(root); })"`,
		);
		expect(html).toContain(
			`data-class="return {'active':(() => { const n = $count; return n > 0; })()}"`,
		);
		// Flat expressions, string semicolons, and returnsValue: false attributes stay unwrapped
		expect(html).toContain('data-show="$open"');
		expect(html).toContain(`data-text="'a;b'"`);
		expect(html).toContain(`data-on:click="if ($open) { @post('/models/list'); }"`);
	});

	test("captures server Bun.hash calls with inline callbacks and rejects browser-tainted Bun refs", async () => {
		const { mod } = await compileAndLoad(`
			import { render } from "frag";

			export function Picker(query: string, items: { path: string }[]) {
				return render(
					<div
						data-effect={(el) => {
							Bun.hash(JSON.stringify([query, ...items.map((item) => item.path)]));
							queueMicrotask(() => window.refresh(el));
						}}
					/>,
				);
			}
		`);
		const items = [{ path: "/a" }, { path: "/b" }];
		const expectedHash = Bun.hash(JSON.stringify(["q", "/a", "/b"]));
		const html = mod.Picker!("q", items);
		expect(html).toBe(
			`<div data-effect="${expectedHash}n; queueMicrotask(() => window.refresh(el));"></div>`,
		);

		await expect(
			compileAndLoad(`
				import { render } from "frag";
				export function Bad() {
					return render(<div data-effect={(el) => Bun.hash(el.id)} />);
				}
			`),
		).rejects.toThrow(/cannot serialize server global "Bun"/);
	});

	test("captures hoisted functions and module-level helpers declared below JSX", async () => {
		const { mod } = await compileAndLoad(`
			import { $, render } from "frag";

			export function Option(provider: { id: string; name: string }) {
				return render(
					<button
						data-show={() =>
							searchHaystack(provider).includes($._query.trim().toLowerCase())
						}
						data-on:click={() => {
							$._picked = DEFAULT_TAG;
						}}
					>
						{provider.name}
					</button>,
				);
			}

			const DEFAULT_TAG = "selected";
			function searchHaystack(provider: { id: string; name: string }) {
				return (provider.name + " " + provider.id).toLowerCase();
			}
		`);
		expect(mod.Option!({ id: "openai", name: "OpenAI" })).toBe(
			`<button data-show="'openai openai'.includes($_query.trim().toLowerCase())" data-on:click="$_picked = 'selected';">OpenAI</button>`,
		);
	});

	test("rewrites $., $$., and server captures inside spread expressions", async () => {
		const { mod } = await compileAndLoad(`
			import { $, $$, render } from "frag";

			export function Prefs(extra: string[]) {
				return render(
					<div
						data-on:update={(e) => {
							$.prefs = { ...$.prefs, ...e.detail };
							$$.items = [...$$.items, ...extra];
						}}
					/>,
				);
			}
		`);
		expect(mod.Prefs!(["a", "b"])).toBe(
			`<div data-on:update="$prefs = { ...$prefs, ...evt.detail }; $$items = [...$$items, ...[&quot;a&quot;,&quot;b&quot;]];"></div>`,
		);
	});

	test("preserves wrapper elements when .map() is inside ternaries, &&, ||, or ??", async () => {
		const { compiled, mod } = await compileAndLoad(`
			import { render } from "frag";

			export function NestedTernary(tab: string, items: string[]) {
				return render(
					<div class="root">
						{tab === "a" ? (
							<div class="outer">
								<div class="inner">
									{items.length === 0 ? (
										<div class="empty">empty</div>
									) : (
										items.map((x) => <span>{x}</span>)
									)}
								</div>
								<div class="after">after</div>
							</div>
						) : (
							<div class="other">other</div>
						)}
					</div>,
				);
			}

			export function LogicalMap(show: boolean, fallback: string | null, items: string[]) {
				return render(
					<section>
						<div class="and">{show && items.map((x) => <b>{x}</b>)}</div>
						<div class="or">{fallback || items.map((x) => <i>{x}</i>)}</div>
						<div class="nullish">{fallback ?? items.map((x) => <u>{x}</u>)}</div>
					</section>,
				);
			}

			export function ChainedTernary(mode: number, items: string[]) {
				return render(
					<div class="wrap">
						{mode === 0 ? (
							<p>zero</p>
						) : mode === 1 ? (
							<p>one</p>
						) : (
							items.map((x) => <p>{x}</p>)
						)}
					</div>,
				);
			}
		`);

		expect(mod.NestedTernary!("a", [])).toBe(
			'<div class="root"><div class="outer"><div class="inner"><div class="empty">empty</div></div><div class="after">after</div></div></div>',
		);
		expect(mod.NestedTernary!("a", ["x", "y"])).toBe(
			'<div class="root"><div class="outer"><div class="inner"><span>x</span><span>y</span></div><div class="after">after</div></div></div>',
		);
		expect(mod.NestedTernary!("b", ["x"])).toBe(
			'<div class="root"><div class="other">other</div></div>',
		);

		expect(mod.LogicalMap!(false, null, ["a"])).toBe(
			'<section><div class="and"></div><div class="or"><i>a</i></div><div class="nullish"><u>a</u></div></section>',
		);
		expect(mod.LogicalMap!(true, "fb", ["a", "b"])).toBe(
			'<section><div class="and"><b>a</b><b>b</b></div><div class="or">fb</div><div class="nullish">fb</div></section>',
		);

		expect(mod.ChainedTernary!(0, ["z"])).toBe('<div class="wrap"><p>zero</p></div>');
		expect(mod.ChainedTernary!(1, ["z"])).toBe('<div class="wrap"><p>one</p></div>');
		expect(mod.ChainedTernary!(2, ["a", "b"])).toBe(
			'<div class="wrap"><p>a</p><p>b</p></div>',
		);
		// Ternary + && with .map() should inline directly without __fr() wrapper allocations
		expect(compiled).not.toContain('__fr("<div class=\\"empty\\">empty</div>")');
	});
});
