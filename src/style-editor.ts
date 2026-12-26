import { strings } from "./i18n";
import { App, Modal, Notice, Setting, TextAreaComponent } from "obsidian";
import { applyStyle } from "./card-style";

export class CSSEditModal extends Modal {
	private removeStyle?: () => void;

	constructor(app: App, private styleId: string, private initialCSS: string,
		private palettes: Record<string, string>, private onSave: (id: string, css: string) => Promise<boolean>) {
		super(app);
	}

	onOpen() {
		this.modalEl.addClass("wb-style-editor");
		this.titleEl.setText(strings.style.edit);
		const grid = this.contentEl.createDiv({ cls: "wb-style-grid" });
		const left = grid.createDiv();
		const preview = left.createDiv({ cls: "wb-preview" }).createDiv({ cls: "card-buttons-container" });
		const card = preview.createDiv({ cls: "card-item" });
		const image = card.createDiv({ cls: "card-img-container", text: strings.form.image });
		const info = card.createDiv({ cls: "card-info" });
		info.createDiv({ cls: "card-title", text: strings.style.title });
		info.createEl("p", { cls: "card-desc", text: strings.style.changes });
		const setRatio = (ratio: number) => {
			image.style.flex = `${ratio} 0 0`;
			info.style.flex = `${100 - ratio} 0 0`;
		};
		setRatio(60);
		new Setting(left).setName(strings.style.showImage).addToggle(toggle => toggle.setValue(true).onChange(show => {
			image.toggle(show);
		}));
		const ratio = new Setting(left).setName(strings.style.percentage(60));
		ratio.addSlider(slider => slider.setLimits(0, 100, 5).setValue(60).onChange(value => {
			ratio.setName(strings.style.percentage(value));
			setRatio(value);
		}));

		const right = grid.createDiv({ cls: "wb-style-controls" });
		new Setting(right).setName(strings.style.id).addText(input => input.setValue(this.styleId).onChange(value => {
			this.styleId = value.trim();
		}));
		const palette = right.createDiv({ cls: "wb-palette" });
		for (const [name, color] of Object.entries({ Accent: "var(--interactive-accent)", ...this.palettes })) {
			const button = palette.createEl("button", { text: name, title: strings.style.copy(color) });
			button.createSpan().style.backgroundColor = color;
			button.onclick = () => {
				void navigator.clipboard.writeText(color).then(
					() => new Notice(strings.style.copied),
					() => new Notice(strings.common.copyFailed)
				);
			};
		}
		const update = (css: string) => {
			this.removeStyle?.();
			this.removeStyle = applyStyle(preview, css);
		};
		const editor = new TextAreaComponent(right).setValue(this.initialCSS).onChange(update);
		update(this.initialCSS);

		new Setting(this.contentEl)
			.addButton(btn => btn.setButtonText(strings.common.cancel).onClick(() => this.close()))
			.addButton(btn => btn.setButtonText(strings.common.save).setCta().onClick(async () => {
				if (!this.styleId || /[\s|`]/.test(this.styleId) || this.styleId.includes("${")) {
					new Notice(strings.style.invalidId);
					return;
				}
				if (await this.onSave(this.styleId, editor.getValue())) this.close();
			}));
	}

	onClose() {
		this.removeStyle?.();
		this.contentEl.empty();
	}
}
