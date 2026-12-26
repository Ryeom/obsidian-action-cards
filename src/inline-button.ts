import { setIcon, MarkdownRenderChild } from "obsidian";
import { EditorView, WidgetType } from "@codemirror/view";
import { resolveDynamicText } from "./scripts";
import { handleAction } from "./actions";
import { parseInline } from "./syntax";
import type WithButtonsPlugin from "./main";

const icons: Record<string, string> = {
	copy: "copy", command: "terminal", url: "external-link", open: "file-text",
	search: "search", create: "plus-square", js: "code-2", toggle: "check-square"
};

// CodeMirror can reuse a DOM node for an equivalent replacement widget.
const mounted = new WeakMap<HTMLElement, InlineButtonChild>();

export class InlineButtonWidget extends WidgetType {
	constructor(readonly content: string, readonly plugin: WithButtonsPlugin, readonly path: string) { super(); }

	eq(other: InlineButtonWidget) {
		return this.content === other.content && this.path === other.path && this.plugin === other.plugin;
	}

	toDOM(view: EditorView) {
		const span = view.dom.ownerDocument.createElement("span");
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

	constructor(el: HTMLElement, private plugin: WithButtonsPlugin, private content: string, private path: string) {
		super(el);
	}

	onload() {
		this.plugin.renderers.add(this);
		this.registerDomEvent(this.containerEl, "click", e => {
			e.preventDefault();
			e.stopPropagation();
			const { type, value, mobile } = this.button;
			const action = `${type}|${this.resolve(value)}` + (mobile ? `|${mobile}` : "");
			void handleAction(this.plugin, action, this.path);
		});
		this.render();
	}

	private resolve(text: string) { return resolveDynamicText(this.plugin, text, this.path); }

	render() {
		const { type, label, value, color, background } = this.button;
		const el = this.containerEl;
		el.empty();
		el.addClass("inline-card-button");
		el.style.backgroundColor = background ? this.resolve(background) : "";
		const icon = el.createSpan({ cls: "inline-button-icon" });
		setIcon(icon, icons[type] ?? type);
		const text = el.createSpan({ text: this.resolve(label || value), cls: "inline-button-text" });
		if (color) icon.style.color = text.style.color = this.resolve(color);
	}

	onunload() {
		this.plugin.renderers.delete(this);
		this.containerEl.removeClass("inline-card-button");
		this.containerEl.style.backgroundColor = "";
		this.containerEl.setText(`[!${this.content}!]`);
	}
}
