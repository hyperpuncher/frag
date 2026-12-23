---
name: frag
description: Author and maintain Bun-only JSX HTML templates, typed Datastar expressions, and SSE responses with frag. Use when editing .tsx components, data-* attributes, or SSE handlers in a project using frag.
---

# frag

fast, typesafe, safe-by-default jsx html compiler and datastar sse toolkit for bun

## setup requirements

- `tsconfig.json`: `"jsx": "react-jsx"`, `"jsxImportSource": "frag"`.
- `bunfig.toml`: `preload = ["frag/preload"]` (and `[test] preload = ["frag/preload"]`).
- `Bun.build`: pass `fragPlugin()` from `frag/plugin`, and set `compile: { outfile: "...", autoloadBunfig: false }` for standalone binaries so they do not try to load `frag/preload` from `bunfig.toml` at runtime
- uncompiled jsx throws at runtime by design.

## core jsx rules

- **sync only**: `JSX.Element` is `Html`. never write `async` components or return promises as children.
- **render to string**: prefer `render(<div ... />)` over `String(<div ... />)` at boundaries that return `string` (the compiler unwraps `render()` directly to a string expression with no `Html` wrapper).
- **safe by default**: all text children and attributes are escaped automatically. wrap trusted html/svg strings (such as `import icon from "./x.svg" with { type: "text" }` or iconify `data.body`) in `raw()`.
- **class and style**:
    - `class` accepts strings, arrays (`["btn", active && "is-active"]`), or objects (`{ active: true }`).
    - `style` accepts strings or objects with camelCase keys and CSS custom properties (`{ backgroundColor: "red", "--gap": "4px" }`).
- **modern html**: use native `popover`, `popovertarget`, `command`, `commandfor`, `closedby`, `inert`, `autofocus`, and kebab-case custom elements directly.

## typed datastar expressions

import `$`, `$$`, and `ds` from `"frag"`:

- **signals**: `$.foo` compiles to `$foo`.
- **rocket scoped signals**: `$$.foo` compiles to `$$foo`.
- **actions**: `ds.get`, `ds.post`, `ds.put`, `ds.patch`, `ds.delete`, `ds.peek`, `ds.setAll`, `ds.toggleAll`, `ds.clipboard`, `ds.fit`, `ds.intl` compile to `@<action>`.
- **standalone expression**: `ds(() => ...)` compiles to a reusable datastar expression string. inside JSX `data-*` props, pass arrows directly (including conditionals like `data-on:pointerenter={active && (() => ($._hot = id))}`, no `ds()` or `: undefined` needed).
- **never use `$`, `$$`, or `ds.<action>` outside a `data-*` arrow or `ds()`** (enforced at compile time).

### handler parameter order

- `data-on:*`: `(evt, el) => ...` (event first, element second).
- `data-effect`, `data-init`, `data-attr:*`, `data-text`, `data-show`, `data-class:*`, `data-on-signal-patch`: `(el) => ...`.

### automatic server capture

variables in enclosing typescript scope (props, locals, imports, loop vars, optional chains, server template literals) are captured and serialized automatically inside `data-*` arrows and `ds()`. do not manually call `JSON.stringify` inside expressions:

```tsx
<button
	data-on:click={() => {
		$._status = `Applying ${theme.label}…`;
		ds.post(endpoints.theme, { payload: { name: theme.name }, retry: "never" });
	}}
/>
```

### modifiers and objects

- pass modifier objects to `data-on:*`, `data-init`, `data-on-interval`, `data-on-intersect`, `data-on-signal-patch`:
  `data-on:input={{ debounce: "50ms", prevent: true, run: () => ds.get(url) }}`
- or use underscore modifier syntax in attribute names: `data-on:input__debounce_50ms`.
- `data-signals` accepts plain objects (`data-signals={{ query: "", _busy: false }}`), and `data-signals:foo={value}` auto-serializes strings/values (do not wrap in `JSON.stringify`).
- `data-class`, `data-attr`, `data-style`, `data-animate` accept object maps with arrow values.
- prefer `data-on-signal-patch` + `data-on-signal-patch-filter` over `data-effect` with dummy reads when only reacting to signal changes.

## type augmentation

augment `Signals` and `CustomEvents` once per app (for example in `src/ui/signals.d.ts`):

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

## sse (`frag/sse`)

- `sseResponse(events, { request? })`: one-shot SSE `Response` (returns HTTP 204 when empty). pass `request` to auto-compress (`br` > `zstd` > `gzip`).
- `sseStream(onStart, { request?, keepalive?, onAbort? })`: streaming `Response` with `stream.closed`, `stream.patchElements()`, `stream.removeElements()`, `stream.patchSignals()`, `stream.executeScript()`, `stream.redirect()`.
- `sseGenerator(gen, { request? })`: stream directly from an async generator with optional compression.
- `compressResponse(req, res, { minSize? })` & `negotiateEncoding(acceptEncoding)`: HTTP and SSE compression (`br` > `zstd` > `gzip`) with per-chunk flushing for `text/event-stream` and `HEAD`/`Range`/`206`/`no-transform`/`minSize`/`Vary`/weak `ETag` handling for non-SSE responses.
- `isDatastarRequest(req)`: checks `Datastar-Request: true`.
- `readSignals<T>(req, validator?)`: parse Datastar signals from GET/DELETE query or POST JSON body with optional schema validation; throws `SignalValidationError` (`status = 400`) on missing, malformed, or invalid payloads.
