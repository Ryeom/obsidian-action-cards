import { App, FuzzyMatch, FuzzySuggestModal, getIconIds, setIcon } from "obsidian";
import { t } from "./labels";

type Kind = "image" | "icon" | "note" | "command";
interface Choice { value: string; name: string; icon: string; }

export function choices(app: App, kind: Kind): Choice[] {
	switch (kind) {
		case "icon":
			return getIconIds().map(icon => ({ value: icon, name: icon.replace(/^lucide-/, ""), icon }));
		case "command": {
			const commands = (app as App & { commands?: { listCommands?(): { id: string; name: string }[] } }).commands;
			return (commands?.listCommands?.() ?? []).map(c => ({ value: c.id, name: c.name, icon: "terminal" }));
		}
		case "image":
			return app.vault.getFiles().filter(f => /^(png|jpe?g|webp|gif|svg|avif|bmp)$/i.test(f.extension))
				.map(f => ({ value: f.path, name: f.name, icon: "image" }));
		case "note":
			return app.vault.getMarkdownFiles().map(f => ({ value: f.path, name: f.basename, icon: "file-text" }));
	}
}

export class Picker extends FuzzySuggestModal<Choice> {
	private items: Choice[];

	constructor(app: App, kind: Kind, private choose: (value: string) => void) {
		super(app);
		this.items = choices(app, kind);
		this.setPlaceholder({
			image: t("보관함 이미지 검색", "Find a vault image"), note: t("노트 검색", "Find a note"),
			icon: t("아이콘 검색", "Find an icon"), command: t("명령어 검색", "Find a command")
		}[kind]);
		this.emptyStateText = t("검색 결과가 없습니다.", "No matches found.");
	}

	getItems() { return this.items; }
	getItemText(item: Choice) { return item.name + " " + item.value; }
	renderSuggestion({ item }: FuzzyMatch<Choice>, el: HTMLElement) {
		el.addClass("wb-suggestion");
		setIcon(el.createDiv({ cls: "wb-suggestion-icon" }), item.icon);
		const text = el.createDiv();
		text.createDiv({ text: item.name });
		if (item.value !== item.name && item.icon !== item.value) text.createDiv({ text: item.value, cls: "wb-suggestion-desc" });
	}
	onChooseItem(item: Choice) { this.choose(item.value); }
}
