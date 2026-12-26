import { displayText, noteData } from "../fields";
import { applyInlineDesign, initialDesign, inlineDesign } from "../designs";
import { designBar } from "./design-bar";
import { Component, Editor, MarkdownFileInfo, Modal, Notice, setIcon } from "obsidian";
import type WithButtonsPlugin from "../main";
import { drawInline } from "../inline-button";
import { names } from "./preset-picker";
import { inlinePresets, InlinePreset, parseInline } from "../syntax";
import { button, Controls } from "./form";
import { inlineContent, inlineMarkdown, prepareInlineEdit, validateInline } from "./inline-model";
import { strings } from "../i18n";

type Edit = NonNullable<ReturnType<typeof prepareInlineEdit>>;

export function openInlineBuilder(plugin: WithButtonsPlugin, editor: Editor, ctx: MarkdownFileInfo) {
	const edit = prepareInlineEdit(editor);
	if (!edit) {
		new Notice(strings.inline.placement);
		return;
	}
	plugin.builder?.close();
	const path = ctx.file?.path;
	plugin.builder = new InlineBuilder(plugin, edit, path ?? "", () => ctx.editor === editor && ctx.file?.path === path);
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

	constructor(private plugin: WithButtonsPlugin, private edit: Edit, private path: string, private valid: () => boolean) {
		super(plugin.app);
		this.shouldRestoreSelection = false;
	}

	onOpen() {
		this.ui.load();
		const design = initialDesign("inline", this.plugin.settings);
		if (!this.edit.editing && design.kind === "inline") applyInlineDesign(this.edit.draft, design);
		this.modalEl.addClass("ac-builder", "ac-inline-builder");
		setIcon(this.titleEl.createSpan(), "mouse-pointer-click");
		this.titleEl.createSpan({ text: this.edit.editing ? strings.inline.edit :
			strings.inline.create });
		const body = this.contentEl.createDiv({ cls: "ac-body" });
		const left = body.createDiv({ cls: "ac-left" });
		const tabs = left.createDiv({ cls: "ac-segments" });
		for (const [code, name] of [[false, strings.common.preview], [true, "Markdown"]] as const) {
			const tab = button(tabs, name);
			this.tabs.push(tab);
			this.ui.registerDomEvent(tab, "click", () => { this.code = code; this.refresh(); });
		}
		this.stage = left.createDiv({ cls: "ac-stage" });
		designBar(this.plugin, this.ui, left, () => inlineDesign(this.edit.draft), saved => {
			if (saved.kind !== "inline") return;
			applyInlineDesign(this.edit.draft, saved);
			this.redraw();
		});
		const group = left.createDiv({ cls: "ac-inline-options", attr: {
			role: "group", "aria-label": strings.common.designs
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
		this.ui.registerDomEvent(button(footer, strings.common.cancel), "click", () => this.close());
		const save = button(footer, this.edit.editing ? strings.common.saveChanges : strings.inline.insert);
		save.addClass("mod-cta");
		this.ui.registerDomEvent(save, "click", () => this.submit());
		this.redraw().select();
	}

	private redraw() {
		if (this.controls) this.ui.removeChild(this.controls);
		this.form.empty();
		const controls = this.controls = this.ui.addChild(new Controls(this.app, () => this.refresh(), () => this.redraw()));
		const draft = this.edit.draft;
		const title = controls.input(this.form, strings.inline.label, draft.title,
			strings.common.findTasks, v => draft.title = v);
		controls.action(this.form, draft, true);
		controls.inlineIcons(this.form, draft);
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
		const label = displayText(draft.title.trim(), noteData(this.plugin.app, this.path));
		drawInline(line.createSpan(), { ...sample, label: label || strings.inline.label, value: "" });
		line.createSpan({ text: after.length > 20 ? after.slice(0, 20) + "…" : after });
	}

	private submit() {
		const issue = validateInline(this.edit.draft);
		if (issue) {
			this.error.setText(issue === "inlineSeparator" ? strings.inline.separators :
				issue === "title" ? strings.inline.required : strings.validation[issue]);
			return;
		}
		if (!this.valid() || !this.edit.apply()) {
			this.error.setText(strings.common.changed);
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
