import { Component, Editor, MarkdownFileInfo, Modal, Notice, setIcon } from "obsidian";
import type WithButtonsPlugin from "../main";
import { drawInline } from "../inline-button";
import { inlinePresets, InlinePreset, parseInline } from "../syntax";
import { button, Controls } from "./form";
import { inlineContent, inlineMarkdown, prepareInlineEdit, validateInline } from "./inline-model";
import { messages, t } from "./labels";

type Edit = NonNullable<ReturnType<typeof prepareInlineEdit>>;

const names: Record<InlinePreset, string> = {
	classic: t("기본", "Classic"), pill: t("캡슐", "Pill"), outline: t("테두리", "Outline"),
	link: t("링크", "Link"), marker: t("형광펜", "Marker"), key: t("키캡", "Keycap")
};

export function openInlineBuilder(plugin: WithButtonsPlugin, editor: Editor, ctx: MarkdownFileInfo) {
	const edit = prepareInlineEdit(editor);
	if (!edit) {
		new Notice(t("일반 본문 한 줄이나 지원되는 인라인 버튼 안에서 실행하세요.",
			"Use a single line of text or place the cursor inside a supported inline button."));
		return;
	}
	plugin.builder?.close();
	const path = ctx.file?.path;
	plugin.builder = new InlineBuilder(plugin, edit, () => ctx.editor === editor && ctx.file?.path === path);
	plugin.builder.open();
}

export class InlineBuilder extends Modal {
	private readonly ui = new Component();
	private controls?: Controls;
	private form!: HTMLElement;
	private stage!: HTMLElement;
	private error!: HTMLElement;
	private tabs: HTMLButtonElement[] = [];
	private samples = new Map<InlinePreset, HTMLButtonElement>();
	private code = false;

	constructor(private plugin: WithButtonsPlugin, private edit: Edit, private valid: () => boolean) {
		super(plugin.app);
		this.shouldRestoreSelection = false;
	}

	onOpen() {
		this.ui.load();
		this.modalEl.addClass("ac-builder", "ac-inline-builder");
		setIcon(this.titleEl.createSpan(), "mouse-pointer-click");
		this.titleEl.createSpan({ text: this.edit.editing ? t("인라인 버튼 편집", "Edit inline button") :
			t("인라인 버튼 만들기", "Create inline button") });
		const body = this.contentEl.createDiv({ cls: "ac-body" });
		const left = body.createDiv({ cls: "ac-left" });
		const tabs = left.createDiv({ cls: "ac-segments" });
		for (const [code, name] of [[false, t("미리보기", "Preview")], [true, "Markdown"]] as const) {
			const tab = button(tabs, name);
			this.tabs.push(tab);
			this.ui.registerDomEvent(tab, "click", () => { this.code = code; this.refresh(); });
		}
		this.stage = left.createDiv({ cls: "ac-stage" });
		const group = left.createDiv({ cls: "ac-inline-options", attr: {
			role: "group", "aria-label": t("디자인 프리셋", "Design presets")
		} });
		for (const preset of inlinePresets) {
			const btn = button(group, names[preset]);
			btn.dataset.preset = preset;
			this.samples.set(preset, btn);
			this.ui.registerDomEvent(btn, "click", () => {
				this.edit.draft.preset = preset;
				this.refresh();
			});
		}
		this.form = body.createDiv({ cls: "ac-right" });
		const footer = this.contentEl.createDiv({ cls: "ac-row ac-footer" });
		this.error = footer.createDiv({ attr: { role: "alert" } });
		this.ui.registerDomEvent(button(footer, t("취소", "Cancel")), "click", () => this.close());
		const save = button(footer, this.edit.editing ? t("변경 사항 저장", "Save changes") : t("버튼 삽입", "Insert button"));
		save.addClass("mod-cta");
		this.ui.registerDomEvent(save, "click", () => this.submit());
		this.redraw().select();
	}

	private redraw() {
		if (this.controls) this.ui.removeChild(this.controls);
		this.form.empty();
		const controls = this.controls = this.ui.addChild(new Controls(this.app, () => this.refresh(), () => this.redraw()));
		const draft = this.edit.draft;
		const title = controls.input(this.form, t("버튼 이름", "Button label"), draft.title,
			t("할 일 찾기", "Find tasks"), v => draft.title = v);
		controls.action(this.form, draft, true);
		const row = this.form.createDiv({ cls: "ac-segments" });
		const icon = draft.icon;
		for (const [value, label, glyph] of [
			["", t("자동", "Auto"), "wand-sparkles"],
			[icon && icon !== "none" ? icon : "star", t("아이콘 선택", "Pick icon"), "shapes"],
			["none", t("텍스트만", "Text only"), "type"]
		] as const) {
			const btn = button(row, label, glyph, true);
			btn.setAttribute("aria-pressed", String(icon === value));
			this.ui.registerDomEvent(btn, "click", () => { draft.icon = value; this.redraw(); });
		}
		if (icon && icon !== "none") controls.icons(this.form, draft);
		controls.swatches(this.form, draft);
		this.refresh();
		return title;
	}

	private refresh() {
		const { draft, before, after } = this.edit;
		this.error.empty();
		this.tabs.forEach((btn, i) => btn.setAttribute("aria-pressed", String(this.code === (i === 1))));
		const sample = parseInline(inlineContent(draft));
		for (const [preset, btn] of this.samples) {
			btn.setAttribute("aria-pressed", String(preset === draft.preset));
			drawInline(btn.firstElementChild as HTMLElement, { ...sample, preset, label: names[preset] });
		}
		this.stage.empty();
		if (this.code) {
			this.stage.createEl("pre", { text: inlineMarkdown(draft) });
			return;
		}
		const line = this.stage.createDiv({ cls: "ac-inline-line" });
		line.createSpan({ text: before.length > 20 ? "…" + before.slice(-20) : before });
		drawInline(line.createSpan(), { ...sample, label: draft.title.trim() || t("버튼 이름", "Button label") });
		line.createSpan({ text: after.length > 20 ? after.slice(0, 20) + "…" : after });
	}

	private submit() {
		const issue = validateInline(this.edit.draft);
		if (issue) {
			this.error.setText(issue === "inlineSeparator" ? t("세로줄과 백틱은 사용할 수 없습니다.", "Remove pipes and backticks.") :
				issue === "title" ? t("버튼 이름을 입력하세요.", "Enter a button label.") : messages[issue]);
			return;
		}
		if (!this.valid() || !this.edit.apply()) {
			this.error.setText(t("원문이 변경되었습니다. 생성기를 다시 여세요.", "The note changed. Reopen the builder."));
			return;
		}
		this.close();
	}

	onClose() {
		this.ui.unload();
		this.contentEl.empty();
		this.plugin.builder = undefined;
	}
}
