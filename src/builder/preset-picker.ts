import type { InlinePreset } from "../syntax";
import { Component, setIcon } from "obsidian";
import { fixedLayout, presets, Preset } from "../presets";
import type { Draft } from "./model";
import { strings } from "../i18n";

export const labels: Record<Preset, [string, string]> = {
	classic: [strings.designs.classic, strings.designs.classicHint],
	minimal: [strings.designs.minimal, strings.designs.minimalHint],
	launcher: [strings.designs.launcher, strings.designs.launcherHint],
	list: [strings.designs.list, strings.designs.listHint],
	cover: [strings.designs.cover, strings.designs.coverHint],
	pop: [strings.designs.pop, strings.designs.popHint]
};

export const names: Record<InlinePreset, string> = {
	classic: strings.designs.classic, pill: strings.designs.pill, outline: strings.designs.outline,
	link: strings.designs.link, marker: strings.designs.marker, key: strings.designs.keycap
};

export function presetPicker(ui: Component, parent: HTMLElement, draft: Draft, refresh: () => void) {
	const group = parent.createDiv({ cls: "ac-presets", attr: {
		role: "group", "aria-label": strings.common.designs
	} });
	const hintEl = parent.createDiv({ cls: "ac-preset-hint", attr: { "aria-live": "polite" } });
	const options = presets.map(id => {
		const [label, hint] = labels[id];
		const btn = group.createEl("button", { attr: { type: "button", title: hint, "aria-label": label } });
		btn.dataset.preset = id;
		const sample = btn.createSpan({ cls: "ac-sample", attr: { "aria-hidden": "true" } });
		setIcon(sample.createSpan(), "star");
		btn.createSpan({ text: label });
		ui.registerDomEvent(btn, "click", () => {
			draft.preset = id;
			update();
			refresh();
		});
		return btn;
	});

	function update() {
		for (const btn of options) btn.setAttribute("aria-pressed", String(btn.dataset.preset === draft.preset));
		hintEl.setText(labels[draft.preset][1]);
		parent.toggleClass("ac-fixed-layout", fixedLayout(draft.preset));
		parent.toggleClass("ac-fixed-height", draft.preset === "list");
	}
	update();
}
