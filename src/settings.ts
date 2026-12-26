import { App, Notice, PluginSettingTab, requireApiVersion, Setting } from "obsidian";
import type WithButtonsPlugin from "./main";
import { CSSEditModal } from "./style-editor";

export interface WithButtonsSettings {
	allowScripts: boolean;
	customStyles: Record<string, string>;
	palettes: Record<string, string>;
}

export const DEFAULT_SETTINGS: WithButtonsSettings = {
	allowScripts: false,
	customStyles: {},
	palettes: { Primary: "#007bff", Danger: "#dc3545", Success: "#28a745", Warning: "#ffc107" }
};

interface Row {
	name: string;
	desc?: string;
	render: (setting: Setting) => void;
}

export class WithButtonsSettingTab extends PluginSettingTab {
	constructor(app: App, public plugin: WithButtonsPlugin) { super(app, plugin); }

	private async save() {
		await this.plugin.saveSettings();
		if (requireApiVersion("1.13.0")) this.update();
		else this.display();
	}

	// Compatibility with Obsidian versions before declarative settings.
	display() {
		this.containerEl.empty();
		for (const row of this.getSettingDefinitions()) {
			const setting = new Setting(this.containerEl).setName(row.name);
			if (row.desc) setting.setDesc(row.desc);
			row.render(setting);
		}
	}

	getSettingDefinitions(): Row[] {
		const { palettes, customStyles } = this.plugin.settings;
		const rows: Row[] = [{
			name: "JavaScript 실행 허용",
			desc: "노트를 열 때 ${...} 표현식이 자동 실행되며 js 버튼을 사용할 수 있습니다. 코드가 보관함을 읽거나 수정할 수 있으니 신뢰하는 보관함에서만 켜세요.",
			render: setting => {
				setting.addToggle(toggle => toggle.setValue(this.plugin.settings.allowScripts).onChange(async enabled => {
					this.plugin.settings.allowScripts = enabled;
					await this.plugin.saveSettings();
				}));
			}
		}, {
			name: "색상 팔레트",
			desc: "color와 textColor에 사용할 이름을 지정하세요.",
			render: setting => {
				setting.addButton(btn => btn.setButtonText("색상 추가").onClick(async () => {
					let n = Object.keys(palettes).length + 1;
					while (`Color ${n}` in palettes) n++;
					palettes[`Color ${n}`] = "#000000";
					await this.save();
				}));
			}
		}];

		for (const [name, color] of Object.entries(palettes)) {
			rows.push({
				name,
				render: setting => {
					let next = name;
					setting.addColorPicker(cp => cp.setValue(color).onChange(async value => {
						palettes[name] = value;
						await this.plugin.saveSettings();
					})).addText(input => input.setValue(name).setPlaceholder("색상 이름").onChange(value => {
						next = value.trim();
					})).addButton(btn => btn.setIcon("check").setTooltip("이름 변경 저장").onClick(async () => {
						if (next === name) return;
						if (!next || next in palettes) {
							new Notice("사용하지 않은 색상 이름을 입력하세요.");
							return;
						}
						palettes[next] = palettes[name] ?? color;
						delete palettes[name];
						await this.save();
					}));
					this.addDelete(setting, palettes, name);
				}
			});
		}

		rows.push({
			name: "커스텀 스타일",
			desc: "카드 설정의 style에 사용할 CSS를 편집하세요.",
			render: setting => {
				setting.addButton(btn => btn.setButtonText("테마 추가").onClick(async () => {
					customStyles[`theme_${Date.now()}`] = defaultCss;
					await this.save();
				}));
			}
		});
		for (const [id, css] of Object.entries(customStyles)) {
			rows.push({
				name: id,
				render: setting => {
					setting.addButton(btn => btn.setButtonText("편집").onClick(() => {
						new CSSEditModal(this.app, id, css, palettes, async (next, value) => {
							if (next !== id && next in customStyles) {
								new Notice("이미 사용 중인 스타일 ID입니다.");
								return false;
							}
							if (next !== id) delete customStyles[id];
							customStyles[next] = value;
							await this.save();
							return true;
						}).open();
					}));
					this.addDelete(setting, customStyles, id);
				}
			});
		}
		return rows;
	}

	private addDelete(setting: Setting, entries: Record<string, string>, key: string) {
		setting.addButton(btn => {
			if (requireApiVersion("1.13.0")) btn.setDestructive();
			else btn.setClass("mod-warning");
			btn.setIcon("trash").setTooltip("삭제").onClick(async () => {
				delete entries[key];
				await this.save();
			});
		});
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
