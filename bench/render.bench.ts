import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { transformFrag } from "../src/plugin.ts";

type BenchItem = {
	id: string;
	name: string;
	path: string;
	active: boolean;
	disabled: boolean;
	badge?: string;
};

const items: BenchItem[] = Array.from({ length: 50 }, (_, i) => ({
	id: `item-${i}`,
	name: `Workspace <${i}> & "notes"`,
	path: `/home/user/projects/app-${i}`,
	active: i === 3,
	disabled: i % 7 === 0,
	badge: i % 4 === 0 ? `${i + 1}m` : undefined,
}));

const fragEntry = join(import.meta.dir, "../src/index.ts");

const templateSource = `
import { $, ds, render } from "${fragEntry}";

function Icon(props: { name: string }) {
	return <svg class="icon" aria-hidden="true"><use href={\`#icon-\${props.name}\`} /></svg>;
}

export function renderList(items: Array<{
	id: string;
	name: string;
	path: string;
	active: boolean;
	disabled: boolean;
	badge?: string;
}>) {
	return render(
		<div id="picker" class="picker" data-signals={{ _open: true, _query: "" }}>
			<ul role="listbox" class="picker-list">
				{items.map((item) => (
					<li
						id={item.id}
						role="option"
						class={["picker-row", item.active && "is-active", item.disabled && "is-disabled"]}
						aria-selected={item.active ? "true" : "false"}
						data-attr:disabled={item.disabled ? true : () => $._busy}
						data-on:click={() => {
							$._selected = item.id;
							ds.post("/api/open", { payload: { path: item.path }, retry: "never" });
						}}
					>
						<Icon name={item.active ? "check" : "folder"} />
						<span class="picker-name">{item.name}</span>
						{item.badge && <span class="picker-badge">{item.badge}</span>}
					</li>
				))}
			</ul>
		</div>,
	);
}
`;

function bench(
	name: string,
	fn: () => string,
	iterations = 20_000,
): { name: string; usPerOp: number; opsPerSec: number; bytes: number } {
	let sample = "";
	for (let i = 0; i < 2_000; i++) {
		sample = fn();
	}
	const start = Bun.nanoseconds();
	for (let i = 0; i < iterations; i++) {
		sample = fn();
	}
	const elapsedNs = Bun.nanoseconds() - start;
	const usPerOp = elapsedNs / iterations / 1000;
	const opsPerSec = Math.round(1_000_000 / usPerOp);
	return { name, usPerOp: Number(usPerOp.toFixed(2)), opsPerSec, bytes: sample.length };
}

const dir = await mkdtemp(join(tmpdir(), "frag-bench-"));
try {
	const compiledCode = transformFrag(templateSource, "tsx", fragEntry, "bench.tsx");
	const compiledPath = join(dir, "compiled.js");
	await Bun.write(compiledPath, compiledCode);

	const compiledMod = (await import(compiledPath)) as {
		renderList: (items: BenchItem[]) => string;
	};

	const results = [bench("frag", () => compiledMod.renderList(items))];

	console.log(JSON.stringify(results, null, 2));
} finally {
	await rm(dir, { recursive: true, force: true });
}
