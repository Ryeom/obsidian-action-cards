import { setIcon } from "obsidian";

export function renderKeyword(el: HTMLElement, item: { label: string; desc: string; icon: string }) {
	el.addClass("wb-suggestion");
	setIcon(el.createDiv({ cls: "wb-suggestion-icon" }), item.icon);
	const text = el.createDiv();
	text.createDiv({ text: item.label, cls: "wb-suggestion-title" });
	text.createDiv({ text: item.desc, cls: "wb-suggestion-desc" });
}
