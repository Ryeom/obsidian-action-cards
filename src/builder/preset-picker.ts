import type { InlinePreset } from "../syntax";
import { Component, setIcon } from "obsidian";
import { fixedLayout, presets, Preset } from "../presets";
import type { Draft } from "./model";
import { t } from "./labels";

export const labels: Record<Preset, [string, string]> = {
	classic: [t("기본", "Classic"), t("이미지와 설명의 비율을 직접 조절합니다.", "Adjust the visual and text proportions.")],
	minimal: [t("미니멀", "Minimal"), t("작은 아이콘과 여백으로 제목을 강조합니다.", "Quiet shortcuts with a small icon and a prominent title.")],
	launcher: [t("런처", "Launcher"), t("앱 아이콘처럼 중앙에 모아 표시합니다.", "Centered shortcuts for a start page.")],
	list: [t("리스트", "List"), t("높이가 일정한 가로 행으로 표시합니다.", "Compact rows with a fixed height.")],
	cover: [t("커버", "Cover"), t("사진이나 풍경 위에 제목을 표시합니다.", "Titles over photos or illustrated landscapes.")],
	pop: [t("팝", "Pop"), t("두꺼운 테두리와 그림자로 강조합니다.", "Bold outlines and offset shadows.")]
};

export const names: Record<InlinePreset, string> = {
	classic: t("기본", "Classic"), pill: t("캡슐", "Pill"), outline: t("테두리", "Outline"),
	link: t("링크", "Link"), marker: t("형광펜", "Marker"), key: t("키캡", "Keycap")
};

export function presetPicker(ui: Component, parent: HTMLElement, draft: Draft, refresh: () => void) {
	const group = parent.createDiv({ cls: "ac-presets", attr: {
		role: "group", "aria-label": t("디자인 프리셋", "Design presets")
	} });
	const hintEl = parent.createDiv({ cls: "ac-preset-hint", attr: { "aria-live": "polite" } });
	const options = presets.map(id => {
		const [label, hint] = labels[id];
		const btn = group.createEl("button", { attr: { type: "button", title: hint, "aria-label": label } });
		btn.dataset.preset = id;
		const sample = btn.createSpan({ cls: "ac-sample", attr: { "aria-hidden": "true" } });
		setIcon(sample.createSpan(), "star");
		btn.createSpan({ text: label });
		ui.registerDomEvent(btn, "click", () => {
			draft.preset = id;
			update();
			refresh();
		});
		return btn;
	});

	function update() {
		for (const btn of options) btn.setAttribute("aria-pressed", String(btn.dataset.preset === draft.preset));
		hintEl.setText(labels[draft.preset][1]);
		parent.toggleClass("ac-fixed-layout", fixedLayout(draft.preset));
		parent.toggleClass("ac-fixed-height", draft.preset === "list");
	}
	update();
}
