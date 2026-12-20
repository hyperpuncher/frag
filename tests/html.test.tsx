import { describe, expect, test } from "bun:test";

import { type Component, doctype, Html, raw, render } from "frag";

describe("frag JSX rendering", () => {
	test("escapes text by default while passing components and raw() through", () => {
		const Icon: Component<{ name: string }> = ({ name }) => (
			<svg aria-hidden="true">
				<use href={`#${name}`} />
			</svg>
		);

		const el = (
			<button type="button">
				<Icon name="send" />
				{'<script>alert("xss")</script> & go'}
				{raw("<em>trusted</em>")}
			</button>
		);
		const MaybeError = (props: { error: string }) =>
			props.error && <span class="err">{props.error}</span>;
		expect(render(<MaybeError error="" />)).toBe("");
		expect(render(<MaybeError error="oops" />)).toBe('<span class="err">oops</span>');
		expect(el).toBeInstanceOf(Html);
		expect(el.toString()).toBe(
			'<button type="button"><svg aria-hidden="true"><use href="#send"></use></svg>&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; go<em>trusted</em></button>',
		);
	});

	test("renders HTML5 void elements, fragments, primitives, and doctype", () => {
		const page = doctype(
			<html lang="en">
				<body>
					<meta charset="utf-8" />
					<input type="text" autofocus disabled />
					<br />
					<>
						{false}
						{true}
						{null}
						{undefined}
						{0}
						{42n}
						{["a", "b"].map((item) => (
							<span>{item}</span>
						))}
					</>
					<dialog popover="auto" closedby="any" inert />
					<datastar-inspector />
				</body>
			</html>,
		);
		expect(page).toBe(
			'<!doctype html><html lang="en"><body><meta charset="utf-8"><input type="text" autofocus disabled><br>042<span>a</span><span>b</span><dialog popover="auto" closedby="any" inert></dialog><datastar-inspector></datastar-inspector></body></html>',
		);
	});

	test("serializes class arrays/objects and style objects with custom properties", () => {
		const isOff = false;
		expect(render(<div class={["btn", isOff && "off", null, "primary"]} />)).toBe(
			'<div class="btn primary"></div>',
		);
		expect(
			render(<div class={{ active: true, hidden: false, "is-open": 1 }} />),
		).toBe('<div class="active is-open"></div>');
		expect(render(<div class={[false, null, ""]} />)).toBe("<div></div>");
		expect(
			render(
				<div
					style={{
						backgroundColor: "red",
						"--favicon": 'url("a.svg")',
						msTransform: "scale(1)",
						opacity: 0,
						display: undefined,
						color: false,
					}}
				/>,
			),
		).toBe(
			'<div style="background-color:red;--favicon:url(&quot;a.svg&quot;);-ms-transform:scale(1);opacity:0;"></div>',
		);
		const hidden = false as boolean;
		expect(render(<div style={hidden && "display: none"} />)).toBe("<div></div>");
		expect(render(<div style={null} />)).toBe("<div></div>");
	});

	test("throws on invalid function attributes and object/promise children", () => {
		expect(() =>
			// @ts-expect-error testing runtime guard
			render(<button onclick={() => {}} />),
		).toThrow(TypeError);
		expect(() =>
			// @ts-expect-error testing runtime guard
			render(<div>{{ bad: true }}</div>),
		).toThrow(TypeError);
		expect(() =>
			// @ts-expect-error testing runtime guard
			render(<div>{Promise.resolve("async")}</div>),
		).toThrow(TypeError);
	});
});
