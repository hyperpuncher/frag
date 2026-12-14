import { Fragment, type Html } from "./html.ts";

export type { JSX } from "./jsx.d.ts";
export { Fragment };

const UNCOMPILED_ERROR =
	'frag JSX must be compiled by frag/plugin. Add `preload = ["frag/preload"]` to bunfig.toml or pass `fragPlugin()` to Bun.build().';

export function jsx(): Html {
	throw new Error(UNCOMPILED_ERROR);
}

export function jsxs(): Html {
	throw new Error(UNCOMPILED_ERROR);
}
