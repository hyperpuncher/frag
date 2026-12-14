import type { BunPlugin } from "bun";

import { assertNoStrayAmbientRefs } from "./compiler/datastar.ts";
import { FACTORY, FRAGMENT, transformExpr } from "./compiler/jsx.ts";
import { importsFrom, type UsedHelpers } from "./compiler/scanner.ts";

const TSCONFIG = JSON.stringify({
	compilerOptions: {
		jsx: "react",
		jsxFactory: FACTORY,
		jsxFragmentFactory: FRAGMENT,
	},
});

const TRANSPILERS = {
	tsx: new Bun.Transpiler({ loader: "tsx", tsconfig: TSCONFIG }),
	jsx: new Bun.Transpiler({ loader: "jsx", tsconfig: TSCONFIG }),
	ts: new Bun.Transpiler({ loader: "ts" }),
};

export type FragPluginOptions = {
	/** Package specifier for runtime helpers. Defaults to `"frag"`. */
	importSource?: string;
	/** File filter regex for the Bun plugin. Defaults to `/\.[jt]sx$/`. */
	filter?: RegExp;
};

/** Compiles TSX/JSX source into optimized `frag` string-concatenation JS. */
export function transformFrag(
	source: string,
	loader: "tsx" | "jsx" | "ts" = "tsx",
	importSource = "frag",
	filePath?: string,
): string {
	const js = TRANSPILERS[loader].transformSync(source);
	if (!js.includes(FACTORY + "(") && !js.includes("ds(")) {
		assertNoStrayAmbientRefs(js, source, importSource, filePath);
		return js;
	}

	const hasFragRender = importsFrom(source, importSource, "render");
	const used: UsedHelpers = new Set();
	const compiled = transformExpr(js, used, undefined, hasFragRender);
	assertNoStrayAmbientRefs(compiled, source, importSource, filePath);
	if (used.size === 0) {
		return compiled;
	}

	return `import { ${[...used].sort().join(", ")} } from ${JSON.stringify(importSource)};\n${compiled}`;
}

/** Bun plugin that compiles JSX/TSX into flat string concatenation at build and load time. */
export function fragPlugin(options: FragPluginOptions = {}): BunPlugin {
	const importSource = options.importSource ?? "frag";
	const filter = options.filter ?? /\.[jt]sx$/;

	return {
		name: "frag",
		setup(build) {
			build.onLoad({ filter }, async (args) => {
				const source = await Bun.file(args.path).text();
				const loader = args.path.endsWith(".jsx") ? "jsx" : "tsx";
				return {
					contents: transformFrag(source, loader, importSource, args.path),
					loader: "js",
				};
			});
		},
	};
}
