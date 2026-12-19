<p align="center">
	<img src="./logo.svg" alt="frag" width="72" height="72" />
</p>

<h1 align="center">frag</h1>

<p align="center">
	fast, typesafe, safe-by-default jsx html compiler and datastar sse toolkit for bun
</p>

## features

- **typesafe jsx & datastar**: strict typescript types for html5/svg elements, datastar attributes/modifiers, custom `Signals` (`$` / `$$`), `ds.*` actions, and `readSignals` validators
- **compiler-only & sync-only jsx**: `JSX.Element` is `Html` (no promises, no runtime jsx fallback), compiling static trees, conditionals, `.map()` lists, and typed datastar expressions into flat string concatenation
- **safe by default**: all text children and attribute values are escaped with `Bun.escapeHTML` / attribute quoting, with `raw(html)` to opt out explicitly
- **typed datastar expressions**: write plain typescript arrow functions in `data-*` attributes with autocomplete for signals (`$`), rocket signals (`$$`), and actions (`ds.get`, `ds.post`, `ds.peek`, etc.) while server variables in scope are captured automatically
- **datastar sse runtime (`frag/sse`)**: zero-dependency helpers for `patchElements`, `removeElements`, `patchSignals`, `executeScript`, `redirect`, `sseStream`, `sseGenerator`, `sseResponse`, `readSignals`, `isDatastarRequest`, and streaming compression (`zstd` > `br` > `gzip`)

## setup

```sh
bun i frag@npm:@hyperpuncher/frag
```

> plain `bun i @hyperpuncher/frag` also works (replace `frag` with `@hyperpuncher/frag` in imports and config, `fragPlugin()` auto-detects the installed name)

`tsconfig.json`:

```json
{
	"compilerOptions": {
		"jsx": "react-jsx",
		"jsxImportSource": "frag"
	}
}
```

`bunfig.toml` (runtime + `bun test`):

```toml
preload = ["frag/preload"]

[test]
preload = ["frag/preload"]
```

`Bun.build`:

```ts
import { fragPlugin } from "frag/plugin";

await Bun.build({
	entrypoints: ["./src/server.ts"],
	outdir: "./dist",
	target: "bun",
	plugins: [fragPlugin()],
});
```

> when using `compile` (standalone binaries), pass `compile: { outfile: "...", autoloadBunfig: false }` so the binary does not try to load `frag/preload` from `bunfig.toml` at runtime

## agent skill

[`skills/frag/SKILL.md`](./skills/frag/SKILL.md)

## typed signals and events

augment `Signals` and `CustomEvents` to get autocomplete and type checking on `$.*`, `data-signals`, and custom `data-on:*` events:

```ts
declare module "frag" {
	interface Signals {
		query: string;
		_busy: boolean;
	}
	interface CustomEvents {
		"my-event": CustomEvent<string>;
	}
}
```

## usage

```tsx
import { $, ds, render } from "frag";

export function SearchBar(props: { endpoint: string }) {
	return render(
		<form data-signals={{ query: "", _busy: false }}>
			<input
				data-bind:query
				data-on:input={{
					debounce: "100ms",
					run: () => ds.get(props.endpoint, { payload: { q: $.query } }),
				}}
			/>
			<button type="button" data-attr:disabled={() => $._busy}>
				Search
			</button>
		</form>,
	);
}
```

use `ds(() => ...)` for reusable standalone datastar expressions, and `$$.foo` inside datastar rocket templates for component-scoped signals (`$$foo`)

## sse helpers

pass `{ request }` to `sseResponse`, `sseStream`, or `sseGenerator` to negotiate and apply compression (`br` > `zstd` > `gzip`) automatically:

```tsx
import { isDatastarRequest, readSignals, sseResponse, sseStream } from "frag/sse";

export async function handleSearch(request: Request): Promise<Response> {
	const signals = await readSignals<{ query: string }>(request);
	return sseResponse(
		[
			{ type: "elements", elements: <div id="results">{signals.query}</div> },
			{ type: "signals", signals: { _busy: false } },
		],
		{ request },
	);
}

export function handleLive(request: Request): Response {
	if (!isDatastarRequest(request)) {
		return new Response("expected datastar request", { status: 400 });
	}
	return sseStream(
		async (stream) => {
			stream.patchElements(<div id="status">connected</div>);
			if (!stream.closed) stream.patchSignals({ _busy: false });
		},
		{ request, keepalive: true },
	);
}
```

## benchmarks

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./bench/benchmarks-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./bench/benchmarks-light.svg" />
  <img alt="frag Bun 1.5.0 AOT benchmarks vs @kitajs/html and hono/jsx" src="./bench/benchmarks-dark.svg" />
</picture>

> bun 1.5.0 AOT (`bun build --compile --aot`, linux x64): `frag` 0.3.5 vs `@kitajs/html` 5.0.0-next.5 vs `hono/jsx` 5.0.3. all dynamic inputs require html escaping, and `RealWorldPage` materializes 1,000 `Purchase` rows to a `Buffer`.
