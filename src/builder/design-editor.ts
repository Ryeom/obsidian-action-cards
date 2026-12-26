import { Component, Modal, Notice, setIcon } from "obsidian";
import { CardBlockRenderer } from "../card-renderer";
import { cardDesign, exampleGrid, inlineDesign, storeDesign, validDesign, type Design, type SavedDesign } from "../designs";
import { drawInline } from "../inline-button";
import type WithButtonsPlugin from "../main";
import { inlinePresets, parseInline } from "../syntax";
import { button, Controls } from "./form";
import { inlineContent, newInline } from "./inline-model";
import { t } from "./labels";
import { newCard, serialize } from "./model";
import { names } from "./preset-picker";

export function editDesign(plugin: WithButtonsPlugin, design: Design, previous?: SavedDesign,
	onSaved?: (design: SavedDesign) => void) {
	plugin.designer?.close();
	plugin.designer = new DesignEditor(plugin, design, previous, onSaved);
	plugin.designer.open();
}

export class DesignEditor extends Modal {
	private ui = new Component();
	private grid = this.design.kind === "card" ? exampleGrid(this.design) : undefined;
	private inline = { ...newInline(t("할 일 찾기", "Find tasks")), ...(this.design.kind === "inline" ? this.design : {}) };
	private preview?: CardBlockRenderer;
	private controls?: Controls;
	private stage!: HTMLElement;
	private form!: HTMLElement;
	private error!: HTMLElement;
	private name!: HTMLInputElement;
	private makeDefault!: HTMLInputElement;
	private current = 0;
	private saving = false;

	constructor(private plugin: WithButtonsPlugin, private design: Design, private previous?: SavedDesign,
		private onSaved?: (design: SavedDesign) => void) {
		super(plugin.app);
		this.shouldRestoreSelection = false;
	}

	onOpen() {
		this.ui.load();
		this.modalEl.addClass("ac-builder", "ac-design-editor");
		this.modalEl.toggleClass("ac-inline-builder", !this.grid);
		setIcon(this.titleEl.createSpan(), "bookmark");
		this.titleEl.createSpan({ text: this.previous ? t("프리셋 편집", "Edit preset") :
			this.grid ? t("카드 프리셋 저장", "Save card preset") : t("인라인 프리셋 저장", "Save inline preset") });
		const body = this.contentEl.createDiv({ cls: "ac-body" });
		const left = body.createDiv({ cls: "ac-left" });
		const field = left.createEl("label", { cls: "ac-field" });
		field.createSpan({ text: t("프리셋 이름", "Preset name") });
		this.name = field.createEl("input", { type: "text", value: this.previous?.name ?? "",
			placeholder: this.grid ? t("예시 · 주간 대시보드", "Weekly dashboard") : t("예시 · 중요 메모", "Important notes") });
		this.stage = left.createDiv({ cls: "ac-stage" });
		const check = left.createEl("label", { cls: "ac-row" });
		this.makeDefault = check.createEl("input", { type: "checkbox" });
		this.makeDefault.checked = !!this.previous && this.plugin.settings.defaults[this.design.kind] === "saved:" + this.previous.name;
		check.createSpan({ text: t("새로 만들 때 기본으로 사용", "Use by default for new items") });
		left.createDiv({ cls: "ac-note", text: t("디자인만 저장합니다. 기존 노트는 변경되지 않습니다.",
			"Only the design is saved. Existing notes stay unchanged.") });
		this.form = body.createDiv({ cls: "ac-right" });
		const footer = this.contentEl.createDiv({ cls: "ac-row ac-footer" });
		this.error = footer.createDiv({ attr: { role: "alert" } });
		this.ui.registerDomEvent(button(footer, t("취소", "Cancel")), "click", () => this.close());
		const save = button(footer, t("저장", "Save"));
		save.addClass("mod-cta");
		this.ui.registerDomEvent(save, "click", () => { void this.submit(); });
		this.ui.registerDomEvent(this.name, "keydown", e => {
			if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); void this.submit(); }
		});
		this.redraw();
		this.name.select();
	}

	private redraw() {
		if (this.controls) this.ui.removeChild(this.controls);
		this.form.empty();
		const ui = this.controls = this.ui.addChild(new Controls(this.app, () => this.refresh(), () => this.redraw()));
		const grid = this.grid;
		if (grid) {
			ui.layout(this.form, grid, Object.keys(this.plugin.settings.customStyles));
			const row = this.form.createDiv({ cls: "ac-row ac-color-steps" });
			const label = t("카드 색상 순서", "Card color sequence");
			const index = row.createEl("select", { cls: "dropdown", attr: { "aria-label": label } });
			grid.cards.forEach((_, i) => index.createEl("option", { text: t(`카드 ${i + 1} 색상`, `Card ${i + 1} colors`), value: String(i) }));
			index.value = String(this.current);
			ui.registerDomEvent(index, "change", () => { this.current = Number(index.value); this.redraw(); });
			ui.registerDomEvent(button(row, t("색상 순서 추가", "Add color pair"), "plus"), "click", () => {
				this.current = grid.cards.push(newCard()) - 1;
				this.redraw();
			});
			const remove = button(row, t("색상 순서 삭제", "Remove color pair"), "minus");
			remove.disabled = grid.cards.length === 1;
			ui.registerDomEvent(remove, "click", () => {
				grid.cards.splice(this.current, 1);
				this.current = Math.min(this.current, grid.cards.length - 1);
				this.redraw();
			});
			ui.swatches(this.form, grid.cards[this.current]!);
		} else {
			const row = this.form.createDiv({ cls: "ac-inline-options" });
			for (const preset of inlinePresets) {
				const btn = button(row, names[preset]);
				btn.dataset.preset = preset;
				ui.registerDomEvent(btn, "click", () => { this.inline.preset = preset; this.refresh(); });
			}
			ui.inlineIcons(this.form, this.inline);
			ui.swatches(this.form, this.inline);
		}
		this.refresh();
	}

	private refresh() {
		this.preview?.unload();
		this.stage.empty();
		if (!this.grid) {
			const line = this.stage.createDiv({ cls: "ac-inline-line" });
			const sample = parseInline(inlineContent(this.inline));
			drawInline(line.createSpan(), sample);
			for (const preset of inlinePresets) {
				const btn = this.form.querySelector(`button[data-preset="${preset}"]`)!;
				btn.setAttribute("aria-pressed", String(preset === this.inline.preset));
				drawInline(btn.firstElementChild as HTMLElement, { ...sample, preset, label: names[preset] });
			}
			return;
		}
		const titles = [t("할 일", "Tasks"), t("일정", "Calendar"), t("프로젝트", "Projects")];
		const cards = this.grid.cards.map((c, i) => ({ ...c, title: titles[i % 3]!, icon: ["star", "calendar", "folder"][i % 3]! }));
		const wrap = this.stage.createDiv({ cls: "ac-canvas" });
		if (cards.length === 1 && this.grid.preset !== "list") {
			wrap.addClass("ac-single");
			wrap.style.setProperty("--ac-preview-ratio", this.grid.ratio.replace(":", " / "));
		}
		this.preview = new CardBlockRenderer(wrap, serialize({ ...this.grid, cards }), this.plugin, "", true);
		this.preview.load();
		const active = wrap.querySelectorAll(".card-item")[this.current];
		if (active && cards.length > 1) {
			active.addClass("ac-current");
			this.stage.scrollTop += active.getBoundingClientRect().top - this.stage.getBoundingClientRect().top - 12;
		}
	}

	private async submit() {
		if (this.saving) return;
		const design = this.grid ? cardDesign(this.grid) : inlineDesign(this.inline);
		const name = this.name.value.trim();
		const { designs, defaults } = this.plugin.settings;
		const next = { designs: [...designs], defaults: { ...defaults } };
		if (!validDesign(design)) {
			this.error.setText(t("색상과 스타일 값을 확인하세요.", "Check the color and style values."));
			return;
		}
		if (!storeDesign(next, design, name, this.previous)) {
			this.error.setText(t("사용하지 않은 프리셋 이름을 입력하세요.", "Enter a unique preset name."));
			this.name.focus();
			return;
		}
		if (this.makeDefault.checked) next.defaults[design.kind] = "saved:" + name;
		else if (next.defaults[design.kind] === "saved:" + name) next.defaults[design.kind] = design.kind === "card" ? "classic" : "pill";
		this.saving = true;
		try {
			await this.plugin.saveLibrary(next);
		} catch {
			this.error.setText(t("저장할 수 없습니다. 다시 시도하세요.", "Couldn't save. Try again."));
			this.saving = false;
			return;
		}
		if (this.plugin.designer !== this) return;
		this.close();
		this.onSaved?.({ ...design, name });
		new Notice(t("프리셋을 저장했습니다.", "Preset saved."));
	}

	onClose() {
		this.preview?.unload();
		this.ui.unload();
		this.contentEl.empty();
		this.plugin.designer = undefined;
	}
}
