import type { Component } from "obsidian";
import type { Design, SavedDesign } from "../designs";
import type WithButtonsPlugin from "../main";
import { editDesign } from "./design-editor";
import { button } from "./form";
import { strings } from "../i18n";

export function designBar(plugin: WithButtonsPlugin, ui: Component, parent: HTMLElement,
	current: () => Design, apply: (design: SavedDesign) => void) {
	const kind = current().kind;
	const bar = parent.createDiv({ cls: "ac-row ac-design-bar" });
	const label = strings.presets.myPresets;
	const menu = bar.createEl("select", { cls: "dropdown", attr: { "aria-label": label } });
	function populate() {
		menu.empty();
		menu.createEl("option", { value: "", text: strings.presets.applySaved });
		for (const saved of plugin.settings.designs) {
			if (saved.kind === kind) menu.createEl("option", { value: saved.name, text: saved.name });
		}
		menu.disabled = menu.options.length === 1;
	}
	populate();
	ui.registerDomEvent(menu, "change", () => {
		const selected = plugin.settings.designs.find(d => d.kind === kind && d.name === menu.value);
		if (selected) apply(selected);
		menu.value = "";
	});
	const save = button(bar, strings.presets.savePreset, "bookmark-plus", true);
	ui.registerDomEvent(save, "click", () => editDesign(plugin, current(), undefined, saved => {
		populate();
		apply(saved);
	}));
}
