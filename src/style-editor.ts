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
		this.titleEl.setText("테마 스타일 편집");
		const grid = this.contentEl.createDiv({ cls: "wb-style-grid" });
		const left = grid.createDiv();
		const preview = left.createDiv({ cls: "wb-preview" }).createDiv({ cls: "card-buttons-container" });
		const card = preview.createDiv({ cls: "card-item" });
		const image = card.createDiv({ cls: "card-img-container", text: "IMG" });
		const info = card.createDiv({ cls: "card-info" });
		info.createDiv({ cls: "card-title", text: "미리보기 제목" });
		info.createEl("p", { cls: "card-desc", text: "이곳에 스타일이 즉시 반영됩니다." });
		const setRatio = (ratio: number) => {
			image.style.flex = `${ratio} 0 0`;
			info.style.flex = `${100 - ratio} 0 0`;
		};
		setRatio(60);
		new Setting(left).setName("이미지 표시").addToggle(toggle => toggle.setValue(true).onChange(show => {
			image.toggle(show);
		}));
		const ratio = new Setting(left).setName("이미지 비율 (60%)");
		ratio.addSlider(slider => slider.setLimits(0, 100, 5).setValue(60).onChange(value => {
			ratio.setName(`이미지 비율 (${value}%)`);
			setRatio(value);
		}));

		const right = grid.createDiv({ cls: "wb-style-controls" });
		new Setting(right).setName("스타일 ID").addText(input => input.setValue(this.styleId).onChange(value => {
			this.styleId = value.trim();
		}));
		const palette = right.createDiv({ cls: "wb-palette" });
		for (const [name, color] of Object.entries({ Accent: "var(--interactive-accent)", ...this.palettes })) {
			const button = palette.createEl("button", { text: name, title: `${color} 복사` });
			button.createSpan().style.backgroundColor = color;
			button.onclick = () => {
				void navigator.clipboard.writeText(color).then(
					() => new Notice(`색상 복사 완료: ${color}`),
					() => new Notice("클립보드에 복사할 수 없습니다.")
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
			.addButton(btn => btn.setButtonText("취소").onClick(() => this.close()))
			.addButton(btn => btn.setButtonText("저장").setCta().onClick(async () => {
				if (!this.styleId || /\s/.test(this.styleId)) {
					new Notice("공백 없이 스타일 ID를 입력하세요.");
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
