import { columnCount, fixedLayout } from "./presets";
import { MarkdownRenderChild, setIcon } from "obsidian";
import { displayColor, displayText, noteData, sourceNote, visibleWhen, type NoteData } from "./fields";
import { blockedAction } from "./action-policy";
import { markDisabled } from "./disabled-button";
import { applyStyle } from "./card-style";
import { handleAction } from "./actions";
import { CardData, parseCardBlock, parsePicture } from "./syntax";
import type WithButtonsPlugin from "./main";

export class CardBlockRenderer extends MarkdownRenderChild {
	private removeStyle?: () => void;
	private readonly actions = new WeakMap<HTMLElement, string>();
	private readonly block = parseCardBlock(this.source);
	readonly hasDynamicText = this.source.includes("${");

	constructor(el: HTMLElement, private source: string, private plugin: WithButtonsPlugin, path: string, private preview = false) {
		super(el);
		this.sourceFile = sourceNote(plugin.app, path);
	}

	private readonly sourceFile: { path: string };
	get path() { return this.sourceFile.path; }

	onload() {
		if (this.preview) { this.render(); return; }
		const embed = this.containerEl.closest<HTMLElement>(".cm-embed-block");
		if (embed) {
			embed.addClass("ac-card-embed");
			this.register(() => embed.removeClass("ac-card-embed"));
		}
		this.plugin.renderers.add(this);
		this.registerDomEvent(this.containerEl, "keydown", event => {
			const target = event.target as HTMLElement | null;
			if (!target || !this.actions.has(target) || event.repeat) return;
			if (event.key === "Enter" || event.key === " ") {
				event.preventDefault();
				event.stopPropagation();
				target.click();
			}
		});
		this.registerDomEvent(this.containerEl, "click", event => {
			const target = event.target as Element | null;
			const card = target?.closest<HTMLElement>(".card-item");
			const action = card && this.actions.get(card);
			if (action) void handleAction(this.plugin, action, this.path);
		});
		this.render();
	}

	onunload() {
		this.plugin.renderers.delete(this);
		this.removeStyle?.();
		this.containerEl.empty();
	}

	render() {
		this.removeStyle?.();
		this.containerEl.empty();
		const container = this.containerEl.createDiv({ cls: "card-buttons-container" });
		const { cards, ratio, columns, autoColumns, titleSize, descSize, horizontal, styles, preset } = this.block;
		if (preset !== "classic") container.dataset.preset = preset;
		if (ratio) container.style.setProperty("--card-ratio", ratio);
		if (titleSize) container.style.setProperty("--title-size", titleSize);
		if (descSize) container.style.setProperty("--desc-size", descSize);
		if (horizontal && !fixedLayout(preset)) container.dataset.direction = "horizontal";

		const custom = this.plugin.settings.customStyles;
		const css = styles.filter(id => Object.prototype.hasOwnProperty.call(custom, id)).map(id => custom[id]).join("\n");
		if (css) this.removeStyle = applyStyle(container, css);

		const note = this.hasDynamicText ? noteData(this.plugin.app, this.path) : { path: this.path };
		for (const card of cards) {
			if (visibleWhen(card.if, note)) this.renderCard(container, card, note);
		}
		const count = columnCount(preset, container.childElementCount, columns, autoColumns);
		container.style.setProperty("--card-columns", String(count));
	}

	private renderCard(container: HTMLElement, data: CardData, note: NoteData) {
		const el = container.createDiv({ cls: "card-item" });
		if (this.block.preset === "cover") {
			const hills = el.createSvg("svg", {
				cls: "ac-cover-hills", attr: { viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true" }
			});
			hills.createSvg("path", { attr: { d: "M0 55L28 15L41 37L58 26L100 58V100H0Z", opacity: 0.52 } });
			hills.createSvg("path", { attr: { d: "M0 42L32 59L62 44L83 29L100 34V100H0Z", opacity: 0.86 } });
		}
		const palette = this.plugin.settings.palettes;
		const bg = displayColor(data.color, note);
		const color = displayColor(data.textColor, note);
		const background = palette[bg] ?? bg;
		if (background) {
			if (this.block.preset === "classic") el.style.backgroundColor = background;
			el.style.setProperty("--card-icon-background", background);
		}
		if (color) el.style.setProperty("--card-text-color", palette[color] ?? color);
		else if (/^(red|#f00|#ff0000)$/i.test(background)) el.addClass("wb-red");

		const { path, only } = parsePicture(data.picture ?? "");
		const title = displayText(data.title ?? "", note);
		const desc = displayText(data.desc ?? "", note);
		const ratio = this.block.imageRatio;
		const info = () => {
			const box = el.createDiv({ cls: "card-info" });
			if (title) box.createDiv({ text: title, cls: "card-title" });
			if (desc) box.createEl("p", { text: desc, cls: "card-desc" });
			return box;
		};
		let visual: HTMLElement | undefined;
		const src = path && this.resolveImagePath(path);
		if (src) {
			const box = el.createDiv({ cls: only ? "card-img-container is-only-image" : "card-img-container" });
			const img = box.createEl("img", { attr: { alt: title }, cls: "card-img" });
			img.onerror = () => {
				box.remove();
				const text = el.querySelector<HTMLElement>(".card-info") ?? info();
				text.style.removeProperty("flex");
			};
			img.src = src;
			box.createDiv({ cls: "card-img-overlay" });
			visual = box;
		} else if (data.icon) {
			const icon = el.createDiv({ cls: "card-icon-container" });
			setIcon(icon, data.icon);
			if (icon.childElementCount) visual = icon;
			else icon.remove();
		}

		if (!only || !src) {
			const box = info();
			if (visual && !fixedLayout(this.block.preset)) {
				visual.style.flex = `${ratio} 0 0`;
				box.style.flex = `${100 - ratio} 0 0`;
			}
		}

		const action = data.action;
		if (action && blockedAction(action)) {
			markDisabled(el);
			return;
		}
		if (action && (this.block.preset === "minimal" || this.block.preset === "list") && !(only && src)) {
			el.addClass("ac-has-action-mark");
			const mark = el.createSpan({ cls: "ac-action-mark", attr: { "aria-hidden": "true" } });
			setIcon(mark, this.block.preset === "minimal" ? "arrow-up-right" : "chevron-right");
		}
		if (action && !this.preview) {
			el.addClass("is-clickable");
			el.setAttribute("role", "button");
			el.tabIndex = 0;
			if (title) el.setAttribute("aria-label", title);
			this.actions.set(el, action);
		}
	}

	private resolveImagePath(path: string) {
		if (path.includes("${")) return "";
		if (/^https?:\/\//i.test(path)) return this.preview ? "" : path;
		const { metadataCache, vault } = this.plugin.app;
		const file = metadataCache.getFirstLinkpathDest(path, this.path);
		return file ? vault.getResourcePath(file) : "";
	}
}
