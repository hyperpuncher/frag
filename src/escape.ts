/** Escapes HTML special characters in text content using native `Bun.escapeHTML`. */
export function escapeHtml(value: string): string {
	return Bun.escapeHTML(value);
}

/**
 * Escapes double quotes inside HTML5 double-quoted attribute values.
 * Keeps `&&` readable in Datastar expressions while preventing attribute breakout.
 */
export function escapeAttr(value: string): string {
	let idx = value.indexOf('"');
	if (idx === -1) {
		return value;
	}

	let out = "";
	let start = 0;
	while (idx !== -1) {
		out += value.slice(start, idx) + "&quot;";
		start = idx + 1;
		idx = value.indexOf('"', start);
	}
	return out + value.slice(start);
}
