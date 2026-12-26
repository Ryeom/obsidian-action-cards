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

export function drawInline(el: HTMLElement, button: ReturnType<typeof parseInline>) {
	const { type, label, value, color, background, preset } = button;
	el.empty();
	el.addClass("inline-card-button");
	if (preset === "classic") delete el.dataset.preset;
	else el.dataset.preset = preset;
	el.style.backgroundColor = background ?? "";
	el.style.removeProperty("--ac-highlight");
	if (preset === "marker" && el.style.backgroundColor) {
		el.style.setProperty("--ac-highlight", el.style.backgroundColor);
		el.style.backgroundColor = "";
	}
	el.style.color = color ?? "";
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
		this.containerEl.setAttribute("role", "button");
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
			const { type, value, mobile, extra } = this.button;
			const option = mobile || extra;
			const action = `${type}|${this.resolve(value)}` + (option ? `|${option}` : "");
			void handleAction(this.plugin, action, this.path);
		});
		this.render();
	}

	private resolve(text: string) { return resolveDynamicText(this.plugin, text, this.path); }

	render() {
		const { label, value, color, background } = this.button;
		drawInline(this.containerEl, {
			...this.button, label: this.resolve(label || value), value: "",
			color: color && this.resolve(color), background: background && this.resolve(background)
		});
	}

	onunload() {
		this.plugin.renderers.delete(this);
		this.containerEl.removeClass("inline-card-button");
		this.containerEl.style.backgroundColor = this.containerEl.style.color = "";
		this.containerEl.style.removeProperty("--ac-highlight");
		delete this.containerEl.dataset.preset;
		this.containerEl.removeAttribute("role");
		this.containerEl.removeAttribute("tabindex");
		this.containerEl.setText(`[!${this.content}!]`);
	}
}
