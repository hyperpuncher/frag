import type { BunPlugin } from "bun";

import { assertNoStrayAmbientRefs } from "./compiler/datastar";
import { FACTORY, FRAGMENT, transformExpr } from "./compiler/jsx";
import { importsFrom, type UsedHelpers } from "./compiler/scanner";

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

function detectImportSource(): string {
	const match = import.meta.url.match(
		/\/node_modules\/((?:@[^/]+\/)?[^/]+)\/src\/plugin\.ts$/,
	);
	return match?.[1] ?? "frag";
}

const DEFAULT_IMPORT_SOURCE = detectImportSource();

export type FragPluginOptions = {
	/** Package specifier for runtime helpers. Auto-detected from install path (`"frag"` or `"@hyperpuncher/frag"`). */
	importSource?: string;
	/** File filter regex for the Bun plugin. Defaults to `/\.[jt]sx$/`. */
	filter?: RegExp;
};

const IMPORT_ATTR_RE =
	/((?:import|export)\b[^;]*?)(["'])([^"'\n]+)\2\s+((?:with|assert)\s*\{[^}]*\})/g;
const IMPORT_SPEC_RE =
	/((?:import|export)\b[^;]*?)(["'])([^"'\n]+)\2(?![ \t]+(?:with|assert)\b)/g;

/** Restores import attributes (`with { type: "text" }`, etc.) stripped by `Bun.Transpiler`. */
function restoreImportAttributes(source: string, js: string): string {
	if (!source.includes("with") && !source.includes("assert")) return js;
	const attrs = new Map<string, string[]>();
	for (const [, , , spec, clause] of source.matchAll(IMPORT_ATTR_RE)) {
		if (!spec || !clause) continue;
		const list = attrs.get(spec);
		if (list) list.push(clause);
		else attrs.set(spec, [clause]);
	}
	if (attrs.size === 0) return js;

	return js.replace(
		IMPORT_SPEC_RE,
		(full, prefix: string, quote: string, spec: string) => {
			const clause = attrs.get(spec)?.shift();
			return clause ? `${prefix}${quote}${spec}${quote} ${clause}` : full;
		},
	);
}

/** Compiles TSX/JSX source into optimized `frag` string-concatenation JS. */
export function transformFrag(
	source: string,
	loader: "tsx" | "jsx" | "ts" = "tsx",
	importSource = DEFAULT_IMPORT_SOURCE,
	filePath?: string,
): string {
	const js = restoreImportAttributes(source, TRANSPILERS[loader].transformSync(source));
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
	const importSource = options.importSource ?? DEFAULT_IMPORT_SOURCE;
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
