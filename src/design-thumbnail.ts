import { setIcon } from "obsidian";
import { drawInline } from "./inline-button";
import { parseInline } from "./syntax";
import type { Design } from "./designs";

export function drawThumbnail(el: HTMLElement, design: Design) {
	if (design.kind === "inline") {
		drawInline(el.createSpan(), { ...parseInline("search|Aa|#"), ...design,
			color: design.textColor, background: design.color });
	} else {
		el.addClass("ac-presets");
		const frame = el.createSpan();
		frame.dataset.preset = design.preset;
		const sample = frame.createSpan({ cls: "ac-sample" });
		setIcon(sample.createSpan(), "star");
	}
}
