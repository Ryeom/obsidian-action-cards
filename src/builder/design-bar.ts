import type { Component } from "obsidian";
import type { Design, SavedDesign } from "../designs";
import type WithButtonsPlugin from "../main";
import { editDesign } from "./design-editor";
import { button } from "./form";
import { t } from "./labels";

export function designBar(plugin: WithButtonsPlugin, ui: Component, parent: HTMLElement,
	current: () => Design, apply: (design: SavedDesign) => void) {
	const kind = current().kind;
	const bar = parent.createDiv({ cls: "ac-row ac-design-bar" });
	const label = t("내 프리셋", "My presets");
	const menu = bar.createEl("select", { cls: "dropdown", attr: { "aria-label": label } });
	function populate() {
		menu.empty();
		menu.createEl("option", { value: "", text: t("내 프리셋 적용", "Apply saved preset") });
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
	const save = button(bar, t("프리셋 저장", "Save preset"), "bookmark-plus", true);
	ui.registerDomEvent(save, "click", () => editDesign(plugin, current(), undefined, saved => {
		populate();
		apply(saved);
	}));
}
