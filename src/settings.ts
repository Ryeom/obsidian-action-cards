import { App, Notice, PluginSettingTab, requireApiVersion, Setting, setIcon } from "obsidian";
import type WithButtonsPlugin from "./main";
import { CSSEditModal } from "./style-editor";
import { t } from "./builder/labels";
import { editDesign } from "./builder/design-editor";
import { deleteDesign, initialDesign, type Design, type Kind, type Library, type SavedDesign } from "./designs";
import { labels, names } from "./builder/preset-picker";
import { presets } from "./presets";
import { inlinePresets } from "./syntax";
import { drawThumbnail } from "./design-thumbnail";
import { openTransfer } from "./transfer/modal";
import { confirmRemoval, editPalette } from "./settings-dialogs";
import { markdown, newDraft } from "./builder/model";
import { inlineMarkdown, newInline } from "./builder/inline-model";

export interface WithButtonsSettings extends Library {
	allowScripts: boolean;
	customStyles: Record<string, string>;
	palettes: Record<string, string>;
}

export const DEFAULT_SETTINGS: WithButtonsSettings = {
	designs: [], defaults: { card: "classic", inline: "pill" },
	allowScripts: false,
	customStyles: {},
	palettes: { Primary: "#007bff", Danger: "#dc3545", Success: "#28a745", Warning: "#ffc107" }
};

interface Row {
	id?: string;
	name: string;
	desc?: string;
	render: (setting: Setting) => void;
}
interface Group { type: "group"; heading: string; items: Row[] }

function thumbnail(setting: Setting, design: Design) {
	// The declarative settings renderer reuses the row across updates.
	setting.settingEl.addClass("ac-design-setting");
	setting.settingEl.querySelector(".ac-thumbnail")?.remove();
	const el = setting.settingEl.createDiv({ cls: "ac-thumbnail", attr: { "aria-hidden": "true" } });
	setting.settingEl.prepend(el);
	drawThumbnail(el, design);
}

export class WithButtonsSettingTab extends PluginSettingTab {
	constructor(app: App, public plugin: WithButtonsPlugin) { super(app, plugin); }

	refresh() {
		if (requireApiVersion("1.13.0")) this.update();
		else if (this.containerEl?.isConnected) this.display();
	}

	private async save() {
		await this.plugin.saveSettings();
		this.refresh();
	}

	display() {
		this.containerEl.empty();
		for (const group of this.getSettingDefinitions()) {
			new Setting(this.containerEl).setName(group.heading).setHeading();
			for (const row of group.items) {
				const setting = new Setting(this.containerEl).setName(row.name);
				if (row.desc) setting.setDesc(row.desc);
				row.render(setting);
			}
		}
	}

	private defaultRow(kind: Kind): Row {
		const settings = this.plugin.settings;
		const card = kind === "card";
		return {
			name: card ? t("카드", "Cards") : t("인라인 버튼", "Inline buttons"),
			render: setting => {
				thumbnail(setting, initialDesign(kind, settings));
				setting.addDropdown(drop => {
					if (card) presets.forEach(id => drop.addOption(id, labels[id][0]));
					else inlinePresets.forEach(id => drop.addOption(id, names[id]));
					for (const entry of settings.designs) {
						if (entry.kind === kind) drop.addOption("saved:" + entry.name, "★ " + entry.name);
					}
					drop.setValue(settings.defaults[kind]).onChange(async value => {
						await this.plugin.saveLibrary({ designs: settings.designs, defaults: { ...settings.defaults, [kind]: value } });
					});
				});
			}
		};
	}

	private savedRow(entry: SavedDesign): Row {
		const card = entry.kind === "card";
		return {
			id: entry.kind + ":" + entry.name, name: entry.name,
			desc: card ? t("카드", "Card") + " · " + labels[entry.preset][0] + (entry.preset === "list" ? "" : " · " + entry.ratio) :
				t("인라인 버튼", "Inline button") + " · " + names[entry.preset],
			render: setting => {
				thumbnail(setting, entry);
				setting.settingEl.addClass("ac-library-row");
				const dots = setting.controlEl.createDiv({ cls: "ac-dots" });
				for (const pair of (entry.kind === "card" ? entry.colors : [entry]).slice(0, 5)) {
					dots.createSpan().style.backgroundColor = pair.color || "var(--interactive-accent)";
				}
				setting.addExtraButton(btn => btn.setIcon("pencil").setTooltip(t("프리셋 편집", "Edit preset"))
					.onClick(() => editDesign(this.plugin, entry, entry)));
				this.removeButton(setting, entry.name, async () => {
					const { designs, defaults } = this.plugin.settings;
					const next = { designs: [...designs], defaults: { ...defaults } };
					deleteDesign(next, entry);
					await this.plugin.saveLibrary(next);
				});
			}
		};
	}

	getSettingDefinitions(): Group[] {
		const settings = this.plugin.settings;
		const { palettes, customStyles } = settings;
		return [{
			type: "group", heading: t("새 항목의 기본 디자인", "Defaults for new items"),
			items: [this.defaultRow("card"), this.defaultRow("inline")]
		}, {
			type: "group", heading: t("내 프리셋", "My presets"),
			items: [{
				name: t("프리셋 만들기", "Create a preset"),
				desc: t("생성기에서 작업 중인 디자인도 저장할 수 있습니다.", "You can also save a design from either builder."),
				render: setting => {
					setting.settingEl.addClass("ac-new-design");
					for (const kind of ["card", "inline"] as const) {
						setting.addButton(btn => {
							btn.setButtonText(kind === "card" ? t("카드", "Card") : t("인라인", "Inline"));
							setIcon(btn.buttonEl.createSpan(), "plus");
							btn.onClick(() => editDesign(this.plugin, initialDesign(kind, settings)));
						});
					}
				}
			}, ...settings.designs.map(d => this.savedRow(d)), {
				name: t("프리셋 공유", "Share presets"),
				render: setting => {
					setting.settingEl.addClass("ac-share-setting");
					setting.addButton(btn => btn.setButtonText(t("가져오기", "Import"))
						.onClick(() => openTransfer(this.plugin, "import")));
					setting.addButton(btn => btn.setButtonText(t("내보내기", "Export"))
						.setDisabled(!settings.designs.length).onClick(() => openTransfer(this.plugin, "export")));
				}
			}]
		}, {
			type: "group", heading: t("색상과 스타일", "Colors and styles"),
			items: [{
				name: t("색상 팔레트", "Color palette"),
				render: setting => {
					const dots = setting.controlEl.createDiv({ cls: "ac-dots" });
					for (const color of Object.values(palettes).slice(0, 6)) dots.createSpan().style.backgroundColor = color;
					setting.addButton(btn => btn.setButtonText(t("색상 관리", "Manage colors")).onClick(() =>
						editPalette(this.app, palettes, async next => {
							this.plugin.settings.palettes = next;
							await this.save();
						})));
				}
			}, {
				name: t("카드 CSS", "Card CSS"),
				desc: t("스타일 ID로 카드 그룹에 적용합니다.", "Apply a custom style to a grid by ID."),
				render: setting => {
					setting.addButton(btn => btn.setButtonText(t("스타일 추가", "Add style")).onClick(() => this.openStyle()));
				}
			}, ...Object.keys(customStyles).map((id): Row => ({
				id: "css:" + id, name: id, render: setting => {
					setting.addExtraButton(btn => btn.setIcon("pencil").setTooltip(t("스타일 편집", "Edit style")).onClick(() => this.openStyle(id)));
					this.removeButton(setting, id, async () => {
						delete customStyles[id];
						this.updateStyleReferences(id, "");
						await this.save();
					});
				}
			}))]
		}, {
			type: "group", heading: t("고급 설정", "Advanced"),
			items: [{
				name: t("JavaScript 실행 허용", "Allow JavaScript"),
				desc: t("신뢰하는 보관함에서만 켜세요. js 버튼과 노트를 열 때 자동 실행되는 ${...} 표현식이 파일을 변경하거나 네트워크에 접근할 수 있습니다.",
					"Only enable in trusted vaults. Script buttons and ${...} expressions can change files or access the network. Expressions run automatically on open."),
				render: setting => {
					setting.addToggle(toggle => toggle.setValue(settings.allowScripts).onChange(async enabled => {
						settings.allowScripts = enabled;
						await this.plugin.saveSettings();
					}));
				}
			}]
		}, {
			type: "group", heading: t("도움말", "Help"),
			items: [{
				name: t("예제 복사", "Copy examples"),
				desc: t("새 노트에 붙여 넣고 명령 팔레트에서 카드나 인라인 버튼을 편집해 보세요.",
					"Paste into a new note and edit the card or inline button from the command palette."),
				render: setting => {
					setting.addButton(btn => btn.setButtonText(t("Markdown 복사", "Copy Markdown")).onClick(async () => {
						const title = t("할 일 찾기", "Find tasks");
						const snippet = markdown(newDraft(title)) + "\n\n" + inlineMarkdown({ ...newInline(title), value: "#todo" });
						try {
							await navigator.clipboard.writeText(snippet);
							new Notice(t("예제를 복사했습니다.", "Examples copied."));
						} catch { new Notice(t("복사할 수 없습니다.", "Unable to copy.")); }
					}));
				}
			}]
		}];
	}

	private openStyle(id?: string) {
		const { customStyles, palettes } = this.plugin.settings;
		let nextId = "theme";
		for (let n = 2; nextId in customStyles; n++) nextId = "theme_" + n;
		new CSSEditModal(this.app, id ?? nextId, id ? customStyles[id]! : defaultCss, palettes, async (next, value) => {
			if (next !== id && next in customStyles) {
				new Notice(t("이미 사용 중인 스타일 ID입니다.", "Choose a unique style ID."));
				return false;
			}
			if (id && next !== id) {
				delete customStyles[id];
				this.updateStyleReferences(id, next);
			}
			customStyles[next] = value;
			await this.save();
			return true;
		}).open();
	}

	private updateStyleReferences(id: string, next: string) {
		for (const design of this.plugin.settings.designs) {
			if (design.kind === "card") design.style = design.style.split(" ").map(key => key === id ? next : key).filter(Boolean).join(" ");
		}
	}

	private removeButton(setting: Setting, name: string, remove: () => Promise<void>) {
		setting.addExtraButton(btn => btn.setIcon("trash-2").setTooltip(t("삭제", "Delete"))
			.onClick(() => confirmRemoval(this.app, name, remove)));
	}
}

const defaultCss = `.card-buttons-container { }
.card-item { }
.card-item:hover { }
.card-img-container { }
.card-info { }
.card-title { }
.card-desc { }
.card-item:active { }`;
