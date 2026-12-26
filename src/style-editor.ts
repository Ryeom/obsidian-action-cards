import { t } from "./builder/labels";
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
		this.titleEl.setText(t("테마 스타일 편집", "Edit card style"));
		const grid = this.contentEl.createDiv({ cls: "wb-style-grid" });
		const left = grid.createDiv();
		const preview = left.createDiv({ cls: "wb-preview" }).createDiv({ cls: "card-buttons-container" });
		const card = preview.createDiv({ cls: "card-item" });
		const image = card.createDiv({ cls: "card-img-container", text: "IMG" });
		const info = card.createDiv({ cls: "card-info" });
		info.createDiv({ cls: "card-title", text: t("미리보기 제목", "Preview title") });
		info.createEl("p", { cls: "card-desc", text: t("이곳에 스타일이 즉시 반영됩니다.", "Your changes appear here.") });
		const setRatio = (ratio: number) => {
			image.style.flex = `${ratio} 0 0`;
			info.style.flex = `${100 - ratio} 0 0`;
		};
		setRatio(60);
		new Setting(left).setName(t("이미지 표시", "Show image")).addToggle(toggle => toggle.setValue(true).onChange(show => {
			image.toggle(show);
		}));
		const ratio = new Setting(left).setName(t("이미지 비율 (60%)", "Image size (60%)"));
		ratio.addSlider(slider => slider.setLimits(0, 100, 5).setValue(60).onChange(value => {
			ratio.setName(t(`이미지 비율 (${value}%)`, `Image size (${value}%)`));
			setRatio(value);
		}));

		const right = grid.createDiv({ cls: "wb-style-controls" });
		new Setting(right).setName(t("스타일 ID", "Style ID")).addText(input => input.setValue(this.styleId).onChange(value => {
			this.styleId = value.trim();
		}));
		const palette = right.createDiv({ cls: "wb-palette" });
		for (const [name, color] of Object.entries({ Accent: "var(--interactive-accent)", ...this.palettes })) {
			const button = palette.createEl("button", { text: name, title: t(`${color} 복사`, `Copy ${color}`) });
			button.createSpan().style.backgroundColor = color;
			button.onclick = () => {
				void navigator.clipboard.writeText(color).then(
					() => new Notice(t("색상을 복사했습니다.", "Color copied.")),
					() => new Notice(t("클립보드에 복사할 수 없습니다.", "Unable to copy."))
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
			.addButton(btn => btn.setButtonText(t("취소", "Cancel")).onClick(() => this.close()))
			.addButton(btn => btn.setButtonText(t("저장", "Save")).setCta().onClick(async () => {
				if (!this.styleId || /[\s|`]/.test(this.styleId) || this.styleId.includes("${")) {
					new Notice(t("공백과 구분 기호 없이 스타일 ID를 입력하세요.", "Enter a style ID without spaces or pipes."));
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
