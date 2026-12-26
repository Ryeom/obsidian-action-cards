import { App, Modal, Notice, Setting } from "obsidian";
import { strings } from "./i18n";

export function confirmRemoval(app: App, name: string, remove: () => Promise<boolean>) {
	const modal = new Modal(app);
	modal.titleEl.setText(strings.palette.deleteTitle(name));
	modal.contentEl.createEl("p", { text: strings.palette.confirmDelete });
	new Setting(modal.contentEl)
		.addButton(btn => btn.setButtonText(strings.common.cancel).onClick(() => modal.close()))
		.addButton(btn => btn.setButtonText(strings.common.delete).setClass("mod-warning").onClick(async () => {
			if (await remove()) modal.close();
		}));
	modal.open();
}

export function editPalette(app: App, palette: Record<string, string>, save: (next: Record<string, string>) => Promise<boolean>) {
	const modal = new Modal(app);
	modal.modalEl.addClass("ac-palette-dialog");
	modal.titleEl.setText(strings.palette.title);
	modal.contentEl.createEl("p", { cls: "ac-note", text: strings.palette.instructions });
	const list = modal.contentEl.createDiv();
	const rows = Object.entries(palette);
	function redraw() {
		list.empty();
		for (const row of rows) {
			new Setting(list)
				.addColorPicker(cp => cp.setValue(row[1]).onChange(v => { row[1] = v; }))
				.addText(input => input.setValue(row[0]).setPlaceholder(strings.palette.colorName).onChange(v => { row[0] = v.trim(); }))
				.addExtraButton(btn => btn.setIcon("trash-2").setTooltip(strings.common.delete).onClick(() => {
					rows.splice(rows.indexOf(row), 1);
					redraw();
				}));
		}
	}
	redraw();
	new Setting(modal.contentEl).addButton(btn => btn.setButtonText(strings.palette.addColor).onClick(() => {
		let n = rows.length + 1;
		while (rows.some(([name]) => name === "Color " + n)) n++;
		rows.push(["Color " + n, "#8573ed"]);
		redraw();
	})).addButton(btn => btn.setButtonText(strings.common.cancel).onClick(() => modal.close()))
		.addButton(btn => btn.setButtonText(strings.common.save).setCta().onClick(async () => {
			const next = Object.fromEntries(rows);
			if (Object.keys(next).length !== rows.length || rows.some(([k]) => !k || k in Object.prototype || /[|`\r\n]/.test(k) || k.includes("${"))) {
				new Notice(strings.palette.uniqueColor);
				return;
			}
			if (await save(next)) modal.close();
		}));
	modal.open();
}
