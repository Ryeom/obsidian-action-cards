import { App, Modal, Notice, Setting } from "obsidian";
import { t } from "./builder/labels";

export function confirmRemoval(app: App, name: string, remove: () => Promise<void>) {
	const modal = new Modal(app);
	modal.titleEl.setText(t(`‘${name}’ 삭제`, `Delete “${name}”`));
	modal.contentEl.createEl("p", { text: t("설정에서 삭제합니다. 노트 원문은 유지됩니다.",
		"This removes the item from settings. Note contents stay unchanged.") });
	new Setting(modal.contentEl)
		.addButton(btn => btn.setButtonText(t("취소", "Cancel")).onClick(() => modal.close()))
		.addButton(btn => btn.setButtonText(t("삭제", "Delete")).setClass("mod-warning").onClick(async () => {
			await remove();
			modal.close();
		}));
	modal.open();
}

export function editPalette(app: App, palette: Record<string, string>, save: (next: Record<string, string>) => Promise<void>) {
	const modal = new Modal(app);
	modal.modalEl.addClass("ac-palette-dialog");
	modal.titleEl.setText(t("색상 팔레트", "Color palette"));
	modal.contentEl.createEl("p", { cls: "ac-note", text: t("카드의 color와 textColor에 이름을 사용할 수 있습니다. 이름을 바꿔도 노트 원문은 유지됩니다.",
		"Use these names in card color and textColor fields. Renaming doesn't rewrite notes.") });
	const list = modal.contentEl.createDiv();
	const rows = Object.entries(palette);
	function redraw() {
		list.empty();
		for (const row of rows) {
			new Setting(list)
				.addColorPicker(cp => cp.setValue(row[1]).onChange(v => { row[1] = v; }))
				.addText(input => input.setValue(row[0]).setPlaceholder(t("색상 이름", "Color name")).onChange(v => { row[0] = v.trim(); }))
				.addExtraButton(btn => btn.setIcon("trash-2").setTooltip(t("삭제", "Delete")).onClick(() => {
					rows.splice(rows.indexOf(row), 1);
					redraw();
				}));
		}
	}
	redraw();
	new Setting(modal.contentEl).addButton(btn => btn.setButtonText(t("색상 추가", "Add color")).onClick(() => {
		let n = rows.length + 1;
		while (rows.some(([name]) => name === "Color " + n)) n++;
		rows.push(["Color " + n, "#8573ed"]);
		redraw();
	})).addButton(btn => btn.setButtonText(t("취소", "Cancel")).onClick(() => modal.close()))
		.addButton(btn => btn.setButtonText(t("저장", "Save")).setCta().onClick(async () => {
			const next = Object.fromEntries(rows);
			if (Object.keys(next).length !== rows.length || rows.some(([k]) => !k || k in Object.prototype || /[|`\r\n]/.test(k) || k.includes("${"))) {
				new Notice(t("사용하지 않은 색상 이름을 입력하세요.", "Choose a unique name for each color."));
				return;
			}
			await save(next);
			modal.close();
		}));
	modal.open();
}
