import { App, Notice, PluginSettingTab, requireApiVersion, Setting, setIcon } from "obsidian";
import type WithButtonsPlugin from "./main";
import { CSSEditModal } from "./style-editor";
import { strings } from "./i18n";
import { editDesign } from "./builder/design-editor";
import { deleteDesign, initialDesign, type Design, type Kind, type SavedDesign } from "./designs";
import { labels, names } from "./builder/preset-picker";
import { presets } from "./presets";
import { inlinePresets } from "./syntax";
import { drawThumbnail } from "./design-thumbnail";
import { openTransfer } from "./transfer/modal";
import { confirmRemoval, editPalette } from "./settings-dialogs";
import { markdown, newDraft } from "./builder/model";
import { inlineMarkdown, newInline } from "./builder/inline-model";
import { styleChange, type SettingsChange } from "./settings-store";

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
		else if (this.containerEl?.isConnected) this.renderLegacySettings();
	}

	private async save(change: SettingsChange) {
		try {
			await this.plugin.saveSettings(change);
			return true;
		} catch {
			new Notice(strings.common.saveFailed);
			return false;
		}
	}

	display() {
		this.renderLegacySettings();
	}

	private renderLegacySettings() {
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
			name: card ? strings.settings.cards : strings.settings.inlineButtons,
			render: setting => {
				thumbnail(setting, initialDesign(kind, settings));
				setting.addDropdown(drop => {
					if (card) {
						for (const id of presets) drop.addOption(id, labels[id][0]);
					} else {
						for (const id of inlinePresets) drop.addOption(id, names[id]);
					}
					for (const entry of settings.designs) {
						if (entry.kind === kind) drop.addOption("saved:" + entry.name, "★ " + entry.name);
					}
					drop.setValue(settings.defaults[kind]).onChange(async value => {
						const saved = await this.save(current => ({ defaults: { ...current.defaults, [kind]: value } }));
						if (!saved) drop.setValue(settings.defaults[kind]);
					});
				});
			}
		};
	}

	private savedRow(entry: SavedDesign): Row {
		const card = entry.kind === "card";
		return {
			id: entry.kind + ":" + entry.name, name: entry.name,
			desc: card ? strings.common.card + " · " + labels[entry.preset][0] + (entry.preset === "list" ? "" : " · " + entry.ratio) :
				strings.settings.inlineButton + " · " + names[entry.preset],
			render: setting => {
				thumbnail(setting, entry);
				setting.settingEl.addClass("ac-library-row");
				setting.controlEl.querySelector(".ac-dots")?.remove();
				const dots = setting.controlEl.createDiv({ cls: "ac-dots" });
				for (const pair of (entry.kind === "card" ? entry.colors : [entry]).slice(0, 5)) {
					dots.createSpan().style.backgroundColor = pair.color || "var(--interactive-accent)";
				}
				setting.addExtraButton(btn => btn.setIcon("pencil").setTooltip(strings.presets.editPreset)
					.onClick(() => editDesign(this.plugin, entry, entry)));
				this.removeButton(setting, entry.name, ({ designs, defaults }) => {
					const next = { designs: [...designs], defaults: { ...defaults } };
					deleteDesign(next, entry);
					return next;
				});
			}
		};
	}

	getSettingDefinitions(): Group[] {
		const settings = this.plugin.settings;
		const { palettes, customStyles } = settings;
		return [{
			type: "group", heading: strings.settings.defaults,
			items: [this.defaultRow("card"), this.defaultRow("inline")]
		}, {
			type: "group", heading: strings.presets.myPresets,
			items: [{
				name: strings.settings.createPreset,
				desc: strings.settings.saveHint,
				render: setting => {
					setting.settingEl.addClass("ac-new-design");
					for (const kind of ["card", "inline"] as const) {
						setting.addButton(btn => {
							btn.setButtonText(kind === "card" ? strings.common.card : strings.settings.inline);
							setIcon(btn.buttonEl.createSpan(), "plus");
							btn.onClick(() => editDesign(this.plugin, initialDesign(kind, settings)));
						});
					}
				}
			}, ...settings.designs.map(d => this.savedRow(d)), {
				name: strings.settings.share,
				render: setting => {
					setting.settingEl.addClass("ac-share-setting");
					setting.addButton(btn => btn.setButtonText(strings.settings.import)
						.onClick(() => openTransfer(this.plugin, "import")));
					setting.addButton(btn => btn.setButtonText(strings.settings.export)
						.setDisabled(!settings.designs.length).onClick(() => openTransfer(this.plugin, "export")));
				}
			}]
		}, {
			type: "group", heading: strings.settings.colors,
			items: [{
				name: strings.palette.title,
				render: setting => {
					setting.controlEl.querySelector(".ac-dots")?.remove();
					const dots = setting.controlEl.createDiv({ cls: "ac-dots" });
					for (const color of Object.values(palettes).slice(0, 6)) dots.createSpan().style.backgroundColor = color;
					setting.addButton(btn => btn.setButtonText(strings.settings.manageColors).onClick(() =>
						editPalette(this.app, palettes, next => this.save(() => ({ palettes: next })))));
				}
			}, {
				name: strings.settings.css,
				desc: strings.settings.cssHint,
				render: setting => {
					setting.addButton(btn => btn.setButtonText(strings.settings.addStyle).onClick(() => this.openStyle()));
				}
			}, ...Object.keys(customStyles).map((id): Row => ({
				id: "css:" + id, name: id, render: setting => {
					setting.addExtraButton(btn => btn.setIcon("pencil").setTooltip(strings.settings.editStyle).onClick(() => this.openStyle(id)));
					this.removeButton(setting, id, current => styleChange(current, id, ""));
				}
			}))]
		}, {
			type: "group", heading: strings.settings.layout,
			items: [{
				name: strings.settings.fitDataview,
				desc: strings.settings.fitDataviewHint,
				render: setting => {
					setting.addToggle(toggle => toggle.setValue(settings.fitDataview).onChange(async value => {
						if (!await this.save(() => ({ fitDataview: value }))) toggle.setValue(settings.fitDataview);
					}));
				}
			}]
		}, {
			type: "group", heading: strings.settings.help,
			items: [{
				name: strings.settings.copyExamples,
				desc: strings.settings.examplesHint,
				render: setting => {
					setting.addButton(btn => btn.setButtonText(strings.settings.copyMarkdown).onClick(async () => {
						const title = strings.common.findTasks;
						const snippet = markdown(newDraft(title)) + "\n\n" + inlineMarkdown({ ...newInline(title), value: "#todo" });
						try {
							await navigator.clipboard.writeText(snippet);
							new Notice(strings.settings.copied);
						} catch { new Notice(strings.common.copyFailed); }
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
				new Notice(strings.settings.uniqueStyle);
				return false;
			}
			return this.save(current => styleChange(current, id, next, value));
		}).open();
	}

	private removeButton(setting: Setting, name: string, change: SettingsChange) {
		setting.addExtraButton(btn => btn.setIcon("trash-2").setTooltip(strings.common.delete)
			.onClick(() => confirmRemoval(this.app, name, () => this.save(change))));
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
