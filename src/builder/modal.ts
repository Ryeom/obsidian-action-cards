import { applyCardDesign, cardDesign, initialDesign, type CardDesign } from "../designs";
import { designBar } from "./design-bar";
import { Component, Editor, MarkdownFileInfo, Modal, Notice, setIcon } from "obsidian";
import type WithButtonsPlugin from "../main";
import { CardBlockRenderer } from "../card-renderer";
import { prepareEdit } from "./editor";
import { button, Controls } from "./form";
import { messages, t } from "./labels";
import { markdown, newCard, serialize, validate } from "./model";

type Edit = NonNullable<ReturnType<typeof prepareEdit>>;

export function openBuilder(plugin: WithButtonsPlugin, editor: Editor, ctx: MarkdownFileInfo) {
	const edit = prepareEdit(editor);
	if (!edit) {
		new Notice(t("일반 본문이나 생성기로 만든 카드 블록에서 실행하세요.", "Place the cursor in regular text or a block created by the builder."));
		return;
	}
	plugin.builder?.close();
	const path = ctx.file?.path ?? "";
	plugin.builder = new CardBuilder(plugin, edit, path, () => ctx.editor === editor && (ctx.file?.path ?? "") === path);
	plugin.builder.open();
}

export class CardBuilder extends Modal {
	private readonly ui = new Component();
	private controls?: Controls;
	private preview?: CardBlockRenderer;
	private layout?: Controls;
	private layoutEl!: HTMLElement;
	private pattern?: CardDesign;

	private stage!: HTMLElement;
	private form!: HTMLElement;
	private error!: HTMLElement;
	private count!: HTMLElement;

	private tabs: HTMLButtonElement[] = [];
	private tools: HTMLButtonElement[] = [];
	private current = 0;
	private code = false;

	constructor(private plugin: WithButtonsPlugin, private edit: Edit, private path: string, private valid: () => boolean) {
		super(plugin.app);
		this.shouldRestoreSelection = false;
	}

	private get draft() { return this.edit.draft; }
	private get card() { return this.draft.cards[this.current]!; }

	onOpen() {
		this.ui.load();
		const design = initialDesign("card", this.plugin.settings);
		if (!this.edit.editing && design.kind === "card") {
			applyCardDesign(this.draft, design);
			if (this.plugin.settings.defaults.card.startsWith("saved:")) this.pattern = design;
		}
		this.modalEl.addClass("ac-builder");
		setIcon(this.titleEl.createSpan(), "panels-top-left");
		this.titleEl.createSpan({ text: this.edit.editing ? t("카드 편집", "Edit cards") : t("카드 만들기", "Create cards") });
		const content = this.contentEl.createDiv({ cls: "ac-body" });
		const left = content.createDiv({ cls: "ac-left" });
		const top = left.createDiv({ cls: "ac-row" });
		const tabs = top.createDiv({ cls: "ac-segments" });
		for (const [code, label] of [[false, t("미리보기", "Preview")], [true, "Markdown"]] as const) {
			const tab = button(tabs, label);
			this.tabs.push(tab);
			this.ui.registerDomEvent(tab, "click", () => { this.code = code; this.refresh(); });
		}
		const add = button(top, t("카드 추가", "Add card"), "plus", true);
		this.ui.registerDomEvent(add, "click", () => {
			const colors = this.pattern?.colors;
			this.draft.cards.push({ ...newCard(), ...(colors && colors[this.draft.cards.length % colors.length]) });
			this.select(this.draft.cards.length - 1);
		});
		this.stage = left.createDiv({ cls: "ac-stage" });
		this.ui.registerDomEvent(this.stage, "click", e => {
			const card = (e.target as Element).closest(".card-item");
			if (card) this.select(Array.from(this.stage.querySelectorAll(".card-item")).indexOf(card));
		});
		this.ui.registerDomEvent(this.stage, "keydown", e => {
			if (e.key === "Enter" || e.key === " ") {
				e.preventDefault();
				(e.target as HTMLElement).click();
			}
		});
		designBar(this.plugin, this.ui, left, () => cardDesign(this.draft), saved => {
			if (saved.kind !== "card") return;
			this.pattern = saved;
			applyCardDesign(this.draft, saved);
			this.drawLayout();
			this.select(this.current, false);
		});
		this.layoutEl = left.createDiv({ cls: "ac-grid-controls" });
		this.drawLayout();

		const right = content.createDiv({ cls: "ac-right" });
		const header = right.createDiv({ cls: "ac-row ac-header" });
		this.count = header.createSpan();
		this.tool(header, t("앞으로 이동", "Move earlier"), "arrow-left", () => this.move(-1));
		this.tool(header, t("뒤로 이동", "Move later"), "arrow-right", () => this.move(1));
		this.tool(header, t("복제", "Duplicate"), "copy", () => {
			this.draft.cards.splice(this.current + 1, 0, { ...this.card });
			this.select(this.current + 1);
		});
		this.tool(header, t("삭제", "Remove"), "trash-2", () => {
			this.draft.cards.splice(this.current, 1);
			this.select(Math.min(this.current, this.draft.cards.length - 1));
		});
		this.form = right.createDiv({ cls: "ac-form" });
		const footer = this.contentEl.createDiv({ cls: "ac-row ac-footer" });
		this.error = footer.createDiv({ attr: { role: "alert" } });
		this.ui.registerDomEvent(button(footer, t("취소", "Cancel")), "click", () => this.close());
		const save = button(footer, this.edit.editing ? t("변경 사항 저장", "Save changes") : t("카드 삽입", "Insert cards"));
		save.addClass("mod-cta");
		this.ui.registerDomEvent(save, "click", () => this.submit());
		this.select(0, false);
	}

	private drawLayout() {
		if (this.layout) this.ui.removeChild(this.layout);
		this.layoutEl.empty();
		this.layout = this.ui.addChild(new Controls(this.app, () => this.refresh(), () => this.select(this.current)));
		this.layout.layout(this.layoutEl, this.draft, Object.keys(this.plugin.settings.customStyles));
	}

	private tool(parent: HTMLElement, label: string, icon: string, run: () => void) {
		const btn = button(parent, label, icon);
		this.tools.push(btn);
		this.ui.registerDomEvent(btn, "click", run);
	}

	private move(offset: number) {
		const next = this.current + offset;
		const cards = this.draft.cards;
		const [card] = cards.splice(this.current, 1);
		cards.splice(next, 0, card!);
		this.select(next);
	}

	private select(index: number, focus = true) {
		this.current = index;
		this.code = false;
		const total = this.draft.cards.length;
		this.count.setText(`${t("카드", "Card")} ${index + 1} / ${total}`);
		this.tools[0]!.disabled = index === 0;
		this.tools[1]!.disabled = index === total - 1;
		this.tools[3]!.disabled = total === 1;
		this.redrawForm(focus);
	}

	private redrawForm(focus = false) {
		if (this.controls) this.ui.removeChild(this.controls);
		this.form.empty();
		this.controls = this.ui.addChild(new Controls(this.app, () => this.refresh(), () => this.redrawForm()));
		const title = this.controls.card(this.form, this.card);
		if (focus) title.select();
		this.refresh();
	}

	private refresh() {
		this.error.empty();
		this.preview?.unload();
		this.preview = undefined;
		this.stage.empty();
		this.tabs.forEach((btn, i) => btn.setAttribute("aria-pressed", String(this.code === (i === 1))));
		if (this.code) {
			this.stage.createEl("pre", { text: markdown(this.draft) });
			return;
		}
		const wrap = this.stage.createDiv({ cls: "ac-canvas" });
		if (this.draft.preset !== "list" && (this.draft.columns || this.draft.cards.length) === 1) {
			wrap.style.setProperty("--ac-preview-ratio", this.draft.ratio.replace(":", " / "));
			wrap.addClass("ac-single");
		}
		const cards = this.draft.cards.map(card => ({ ...card, title: card.title.trim() || t("카드 제목", "Card title") }));
		this.preview = new CardBlockRenderer(wrap, serialize({ ...this.draft, cards }), this.plugin, this.path, true);
		this.preview.load();
		wrap.querySelectorAll<HTMLElement>(".card-item").forEach((card, i) => {
			card.toggleClass("ac-current", cards.length > 1 && i === this.current);
			card.setAttribute("aria-label", cards[i]!.title);
			card.setAttribute("role", "button");
			card.setAttribute("aria-pressed", String(i === this.current));
			card.tabIndex = 0;
		});
	}

	private submit() {
		for (const [index, card] of this.draft.cards.entries()) {
			const issue = validate(card);
			if (issue) {
				this.select(index);
				this.error.setText(`${index + 1}. ${messages[issue]}`);
				return;
			}
		}
		if (!this.valid() || !this.edit.apply()) {
			this.error.setText(t("원문이 변경되었습니다. 생성기를 다시 여세요.", "The note changed. Reopen the builder."));
			return;
		}
		this.close();
	}

	onClose() {
		this.preview?.unload();
		this.ui.unload();
		this.contentEl.empty();
		this.plugin.builder = undefined;
	}
}
