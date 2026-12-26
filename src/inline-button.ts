import { setIcon, MarkdownRenderChild } from "obsidian";
import { EditorView, WidgetType } from "@codemirror/view";
import { displayText, displayColor, noteData, sourceNote } from "./fields";
import { blockedAction } from "./action-policy";
import { markDisabled } from "./disabled-button";
import { handleAction } from "./actions";
import { parseInline } from "./syntax";
import type WithButtonsPlugin from "./main";

const icons: Record<string, string> = {
	copy: "copy", command: "terminal", url: "external-link", open: "file-text",
	search: "search", create: "plus-square", js: "ban", toggle: "check-square"
};

export function drawInline(el: HTMLElement, button: ReturnType<typeof parseInline>) {
	const { type, label, value, color, background, preset } = button;
	el.empty();
	el.addClass("inline-card-button");
	if (preset === "classic") delete el.dataset.preset;
	else el.dataset.preset = preset;
	el.setCssStyles({ backgroundColor: background ?? "", color: color ?? "" });
	el.style.removeProperty("--ac-highlight");
	if (preset === "marker" && el.style.backgroundColor) {
		el.setCssProps({ "--ac-highlight": el.style.backgroundColor });
		el.style.removeProperty("background-color");
	}
	if (button.icon !== "none") {
		const icon = el.createSpan({ cls: "inline-button-icon" });
		setIcon(icon, button.icon || icons[type] || type);
		if (!icon.childElementCount) icon.remove();
	}
	el.createSpan({ text: label || value, cls: "inline-button-text" });
}

// CodeMirror can reuse a DOM node for an equivalent replacement widget.
const mounted = new WeakMap<HTMLElement, InlineButtonChild>();

export class InlineButtonWidget extends WidgetType {
	constructor(readonly content: string, readonly plugin: WithButtonsPlugin, readonly path: string) { super(); }

	eq(other: InlineButtonWidget) {
		return this.content === other.content && this.path === other.path && this.plugin === other.plugin;
	}

	toDOM(view: EditorView) {
		// Keep the widget in its editor's document, including pop-out windows.
		const span = view.dom.ownerDocument.createDocumentFragment().createSpan();
		const child = new InlineButtonChild(span, this.plugin, this.content, this.path);
		mounted.set(span, child);
		child.load();
		return span;
	}

	destroy(dom: HTMLElement) {
		mounted.get(dom)?.unload();
		mounted.delete(dom);
	}
}

export class InlineButtonChild extends MarkdownRenderChild {
	readonly hasDynamicText = this.content.includes("${");
	private readonly button = parseInline(this.content);

	constructor(el: HTMLElement, private plugin: WithButtonsPlugin, private content: string, path: string) {
		super(el);
		this.sourceFile = sourceNote(plugin.app, path);
	}

	private readonly sourceFile: { path: string };
	get path() { return this.sourceFile.path; }

	onload() {
		this.plugin.renderers.add(this);
		this.render();
		const { type, value, mobile, extra } = this.button;
		const option = mobile || extra;
		const action = `${type}|${value}` + (option ? `|${option}` : "");
		this.containerEl.setAttribute("role", "button");
		if (blockedAction(action)) {
			markDisabled(this.containerEl);
			return;
		}
		this.containerEl.tabIndex = 0;
		this.registerDomEvent(this.containerEl, "keydown", event => {
			if (!event.repeat && (event.key === "Enter" || event.key === " ")) {
				event.preventDefault();
				event.stopPropagation();
				this.containerEl.click();
			}
		});
		this.registerDomEvent(this.containerEl, "click", e => {
			e.preventDefault();
			e.stopPropagation();
			void handleAction(this.plugin, action, this.path);
		});
	}

	render() {
		const { label, value, color, background } = this.button;
		const note = this.hasDynamicText ? noteData(this.plugin.app, this.path) : { path: this.path };
		drawInline(this.containerEl, {
			...this.button, label: displayText(label || value, note), value: "",
			color: displayColor(color, note), background: displayColor(background, note)
		});
	}

	onunload() {
		this.plugin.renderers.delete(this);
		this.containerEl.removeClass("inline-card-button");
		if (this.containerEl.hasClass("ac-unsupported")) {
			this.containerEl.removeClass("ac-unsupported");
			this.containerEl.removeAttribute("aria-disabled");
			this.containerEl.removeAttribute("title");
		}
		this.containerEl.style.removeProperty("background-color");
		this.containerEl.style.removeProperty("color");
		this.containerEl.style.removeProperty("--ac-highlight");
		delete this.containerEl.dataset.preset;
		this.containerEl.removeAttribute("role");
		this.containerEl.removeAttribute("tabindex");
		this.containerEl.setText(`[!${this.content}!]`);
	}
}
