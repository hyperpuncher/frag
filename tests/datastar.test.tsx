import { describe, expect, test } from "bun:test";

import { $, $$, ds, render } from "frag";
import { jsx } from "frag/jsx-runtime";

describe("Datastar attributes and expressions", () => {
	test("serializes data-signals objects, keyed signals, and object expressions", () => {
		const el = (
			<button
				type="button"
				data-signals={{ count: 1, name: 'hi "there"' }}
				data-signals__ifmissing={{ open: false }}
				data-signals:items={[1, 2, 3]}
				data-class={{
					active: "$isActive",
					"font-bold": "$strong",
					skipped: undefined,
				}}
				data-attr={{ disabled: "$busy" }}
				data-style={{ "--gap": "$gap" }}
				data-preserve-attr={["open", false, "data-scroll"]}
				data-ignore-morph
				data-ignore__self={false}
				data-signals:_priv__ifmissing={0}
				data-on:input={{
					prevent: true,
					debounce: { wait: "50ms", leading: true },
					run: "$a && $b",
				}}
				data-on-signal-patch-filter={{ include: /^_q$/, exclude: /^_tmp/ }}
			/>
		);
		expect(render(el)).toBe(
			'<button type="button" data-signals="{&quot;count&quot;:1,&quot;name&quot;:&quot;hi \\&quot;there\\&quot;&quot;}" data-signals__ifmissing="{&quot;open&quot;:false}" data-signals:items="[1,2,3]" data-class="{\'active\':$isActive,\'font-bold\':$strong}" data-attr="{\'disabled\':$busy}" data-style="{\'--gap\':$gap}" data-preserve-attr="open data-scroll" data-ignore-morph data-signals:_priv__ifmissing="0" data-on:input__prevent__debounce.50ms.leading="$a && $b" data-on-signal-patch-filter="{include:/^_q$/,exclude:/^_tmp/}"></button>',
		);
	});

	test("throws if ambient $, $$, ds.<action>, or uncompiled jsx() is called at runtime", () => {
		expect(() => ($ as Record<string, unknown>)["foo"]).toThrow(
			"compiled Datastar expression",
		);
		expect(() => ($$ as Record<string, unknown>)["count"]).toThrow(
			"compiled Datastar expression",
		);
		expect(() => (ds as unknown as Record<string, unknown>)["post"]).toThrow(
			"compiled Datastar expression",
		);
		expect(() => jsx()).toThrow("frag JSX must be compiled by frag/plugin");
	});
});
