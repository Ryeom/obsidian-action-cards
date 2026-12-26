import { presetPicker } from "./preset-picker";
import { App, Component, setIcon } from "obsidian";
import { actionLabels, t } from "./labels";
import { actions, colors, Draft, DraftCard, ratios } from "./model";
import { Picker } from "./picker";

export function button(parent: HTMLElement, label: string, icon?: string, showText = false) {
	const btn = parent.createEl("button", { attr: { type: "button", "aria-label": label, title: label } });
	if (icon) setIcon(btn, icon);
	if (showText || !icon) btn.createSpan({ text: label });
	return btn;
}

function field(parent: HTMLElement, name: string) {
	const box = parent.createDiv({ cls: "ac-field" });
	box.createSpan({ text: name });
	return box;
}

export class Controls extends Component {
	private picker?: Picker;

	constructor(private app: App, private change: () => void, private rebuild: () => void) { super(); }

	onunload() { this.picker?.close(); }

	private pick(kind: "note" | "image" | "icon" | "command", choose: (value: string) => void) {
		this.picker = new Picker(this.app, kind, value => {
			this.picker = undefined;
			choose(value);
			this.rebuild();
		});
		this.picker.open();
	}

	private select<T extends string>(parent: HTMLElement, name: string, options: readonly T[],
		value: T, update: (v: T) => void, label: (v: T) => string = v => v) {
		const el = field(parent, name).createEl("select", { cls: "dropdown", attr: { "aria-label": name } });
		for (const option of options) el.createEl("option", { text: label(option), value: option });
		el.value = value;
		this.registerDomEvent(el, "change", () => { update(el.value as T); this.change(); });
	}

	input(parent: HTMLElement, name: string, value: string, placeholder: string,
		update: (v: string) => void, picker?: "note" | "command") {
		const row = field(parent, name).createDiv({ cls: "ac-row" });
		const el = row.createEl("input", { type: "text", placeholder, value, attr: { "aria-label": name } });
		this.registerDomEvent(el, "input", () => { update(el.value); this.change(); });
		if (picker) {
			const btn = button(row, name + " · " + t("찾기", "Browse"), "search");
			this.registerDomEvent(btn, "click", () => this.pick(picker, update));
		}
		return el;
	}

	card(parent: HTMLElement, card: DraftCard) {
		const title = this.input(parent, t("제목", "Title"), card.title, t("카드 제목", "Card title"), v => card.title = v);
		this.input(parent, t("설명", "Description"), card.desc, t("선택 사항", "Optional"), v => card.desc = v);
		this.action(parent, card);
		this.visual(parent, card);
		this.swatches(parent, card);
		return title;
	}

	action(parent: HTMLElement, card: DraftCard, inline = false) {
		const row = parent.createDiv({ cls: "ac-action" });
		this.select(row, t("클릭 동작", "On click"), inline ? actions.filter(a => a !== "none") : actions, card.action, action => {
			card.action = action;
			card.value = card.extra = "";
			this.rebuild();
		}, action => actionLabels[action]);

		const target = {
			open: [t("노트", "Note"), "Home.md"], command: [t("명령어 ID", "Command ID"), "graph:open"],
			url: [t("웹 주소", "Web address"), "https://example.com"], search: [t("검색어", "Query"), "#todo"],
			create: [t("템플릿", "Template"), "Templates/Daily.md"], copy: [t("복사할 내용", "Text to copy"), ""],
			toggle: [t("속성 이름", "Property name"), "done"]
		} as const;
		if (card.action !== "none") {
			const [name, example] = target[card.action];
			const picker = card.action === "open" || card.action === "create" ? "note" :
				card.action === "command" ? "command" : undefined;
			this.input(row, name, card.value, example, v => card.value = v, picker);
		}
		if (card.action === "url") this.input(parent, t("모바일 앱 주소", "Mobile app URL"), card.extra, "calendar://", v => card.extra = v);
		if (card.action === "create") this.input(parent, t("태그 또는 JSON 속성", "Tags or JSON properties"), card.extra, "work, daily", v => card.extra = v);
		if (card.action === "toggle") this.input(parent, t("대상 노트", "Target note"), card.extra, t("현재 노트", "Current note"), v => card.extra = v, "note");
	}

	private visual(parent: HTMLElement, card: DraftCard) {
		const row = parent.createDiv({ cls: "ac-segments" });
		const modes = { icon: t("아이콘", "Icon"), image: t("이미지", "Image"), none: t("텍스트만", "Text only") };
		for (const mode of ["icon", "image", "none"] as const) {
			const btn = button(row, modes[mode], { icon: "shapes", image: "image", none: "type" }[mode], true);
			btn.setAttribute("aria-pressed", String(card.visual === mode));
			this.registerDomEvent(btn, "click", () => {
				card.visual = mode;
				this.rebuild();
			});
		}
		if (card.visual === "icon") {
			this.icons(parent, card);
		} else if (card.visual === "image") {
			const image = button(parent, card.image || t("보관함에서 이미지 선택", "Choose a vault image"), "image-plus", true);
			image.addClass("ac-image");
			this.registerDomEvent(image, "click", () => this.pick("image", value => card.image = value));
			const label = parent.createEl("label", { cls: "ac-row" });
			const check = label.createEl("input", { type: "checkbox" });
			check.checked = card.only;
			label.createSpan({ text: t("이미지만 표시", "Show image only") });
			this.registerDomEvent(check, "change", () => { card.only = check.checked; this.change(); });
		}
	}

	icons(parent: HTMLElement, card: DraftCard) {
		const icons = parent.createDiv({ cls: "ac-icons" });
		const list = ["list-checks", "file-text", "calendar", "folder", "star", "bookmark", "zap"];
		if (!list.includes(card.icon)) list[0] = card.icon;
		for (const icon of list) {
			const btn = button(icons, icon, icon);
			btn.setAttribute("aria-pressed", String(card.icon === icon));
			this.registerDomEvent(btn, "click", () => { card.icon = icon; this.rebuild(); });
		}
		this.registerDomEvent(button(icons, t("아이콘 검색", "Find an icon"), "search"), "click", () => {
			this.pick("icon", value => card.icon = value);
		});
	}

	inlineIcons(parent: HTMLElement, draft: DraftCard) {
		const row = parent.createDiv({ cls: "ac-segments" });
		const icon = draft.icon;
		for (const [value, label, glyph] of [
			["", t("자동", "Auto"), "wand-sparkles"],
			[icon && icon !== "none" ? icon : "star", t("아이콘 선택", "Pick icon"), "shapes"],
			["none", t("텍스트만", "Text only"), "type"]
		] as const) {
			const btn = button(row, label, glyph, true);
			btn.setAttribute("aria-pressed", String(icon === value));
			this.registerDomEvent(btn, "click", () => { draft.icon = value; this.rebuild(); });
		}
		if (icon && icon !== "none") this.icons(parent, draft);
	}

	swatches(parent: HTMLElement, card: DraftCard) {
		const box = field(parent, t("색상", "Colors"));
		const row = box.createDiv({ cls: "ac-colors" });
		for (const [bg, fg] of colors) {
			const btn = button(row, bg || t("테마 기본값", "Theme default"), bg ? undefined : "ban");
			if (bg) btn.empty();
			btn.style.setProperty("--ac-swatch", bg || "var(--background-primary)");
			btn.setAttribute("aria-pressed", String(card.color === bg && card.textColor === fg));
			this.registerDomEvent(btn, "click", () => {
				card.color = bg;
				card.textColor = fg;
				this.rebuild();
			});
		}
		for (const key of ["color", "textColor"] as const) {
			const label = key === "color" ? t("배경색", "Background") : t("글자색", "Text color");
			const item = row.createEl("label", { cls: "ac-custom-color", attr: { title: label } });
			setIcon(item.createSpan(), key === "color" ? "paint-bucket" : "type");
			const input = item.createEl("input", { type: "color", attr: { "aria-label": label } });
			input.value = card[key] || (key === "color" ? "#ffffff" : "#222222");
			this.registerDomEvent(input, "input", () => {
				card[key] = input.value;
				row.querySelectorAll("button").forEach(btn => btn.setAttribute("aria-pressed", "false"));
				this.change();
			});
		}
	}

	layout(parent: HTMLElement, draft: Draft, styles: string[]) {
		presetPicker(this, parent, draft, this.change);
		const row = parent.createDiv({ cls: "ac-layout" });
		this.select(row, t("열 개수", "Columns"), ["0", "1", "2", "3", "4", "5", "6"], String(draft.columns),
			v => draft.columns = Number(v), v => v === "0" ? t("자동", "Auto") : v);
		this.select(row, t("카드 비율", "Ratio"), ratios, draft.ratio, v => draft.ratio = v);
		this.select(row, t("배치", "Layout"), ["vertical", "horizontal"], draft.horizontal ? "horizontal" : "vertical",
			v => draft.horizontal = v === "horizontal", v => v === "horizontal" ? t("가로", "Horizontal") : t("세로", "Vertical"));
		const name = t("이미지 비율", "Image size");
		const slider = parent.createDiv({ cls: "ac-row ac-slider" });
		slider.createSpan({ text: name });
		const el = slider.createEl("input", { type: "range", attr: { "aria-label": name, min: "0", max: "100", step: "1" } });
		el.value = String(draft.imageRatio);
		const output = slider.createSpan({ text: el.value + "%" });
		this.registerDomEvent(el, "input", () => {
			output.setText(el.value + "%");
			draft.imageRatio = Number(el.value);
			this.change();
		});
		if (styles.length || draft.style) {
			this.select(parent, t("커스텀 스타일", "Custom style"), [...new Set(["", ...styles, draft.style])], draft.style,
				v => draft.style = v, v => v || t("기본", "Default"));
		}
	}
}
