import type { TransferModal } from "./transfer/modal";
import { SettingsStore, type SettingsChange, type WithButtonsSettings } from "./settings-store";
import { DesignEditor } from "./builder/design-editor";
import { InlineBuilder, openInlineBuilder } from "./builder/inline-modal";
import { CardBuilder, openBuilder } from "./builder/modal";
import { strings } from "./i18n";
import { Plugin } from "obsidian";
import { WithButtonsSettingTab } from "./settings";
import FileSuggest from "./file-suggest";
import ActionSuggest from "./action-suggest";
import SettingSuggest from "./setting-suggest";
import { isInlineAction } from "./action-policy";
import { InlineButtonChild } from "./inline-button";
import { CardBlockRenderer } from "./card-renderer";
import { livePreview } from "./live-preview";
import { registerNoteLayout } from "./note-layout";

export default class WithButtonsPlugin extends Plugin {
	private store: SettingsStore;
	private updateLayout: (enabled: boolean) => void;
	settings: WithButtonsSettings;
	designer?: DesignEditor;
	transfer?: TransferModal;
	private settingsTab?: WithButtonsSettingTab;
	builder?: CardBuilder | InlineBuilder;
	cancelFallback?: () => void;
	readonly renderers = new Set<CardBlockRenderer | InlineButtonChild>();
	private renderTimer?: number;
	private refreshAll = false;
	private changedPaths = new Set<string>();

	async onload() {
		const saved = await this.loadData() as Partial<WithButtonsSettings> | null;
		this.store = new SettingsStore(saved, data => this.saveData(data));
		this.settings = this.store.current;
		this.updateLayout = registerNoteLayout(this, this.settings.fitDataview);
		this.registerEditorSuggest(new FileSuggest(this.app));
		this.registerEditorSuggest(new ActionSuggest(this.app));
		this.registerEditorSuggest(new SettingSuggest(this.app));
		this.registerEditorExtension(livePreview(this));

		this.registerEvent(this.app.vault.on("create", () => this.scheduleRender()));
		this.registerEvent(this.app.vault.on("delete", () => this.scheduleRender()));
		this.registerEvent(this.app.vault.on("rename", () => this.scheduleRender()));
		this.registerEvent(this.app.metadataCache.on("changed", file => this.scheduleRender(file.path)));
		this.register(() => {
			window.clearTimeout(this.renderTimer);
			this.cancelFallback?.();
			this.transfer?.close();
			this.designer?.close();
			this.builder?.close();
			this.renderers.forEach(renderer => renderer.unload());
			this.renderers.clear();
		});

		this.registerMarkdownPostProcessor((el, ctx) => {
			el.querySelectorAll<HTMLElement>("code:not(.inline-card-button)").forEach(code => {
				if (code.closest("pre")) return;
				const match = code.textContent?.trim().match(/^\[!(.+)!\]$/);
				if (match?.[1] && isInlineAction(match[1])) ctx.addChild(new InlineButtonChild(code, this, match[1], ctx.sourcePath));
			});
		});

		this.registerMarkdownCodeBlockProcessor("card-buttons", (source, el, ctx) => {
			ctx.addChild(new CardBlockRenderer(el, source, this, ctx.sourcePath));
		});
		this.settingsTab = new WithButtonsSettingTab(this.app, this);
		this.addSettingTab(this.settingsTab);

		const builderName = strings.commands.cards;
		this.addCommand({
			id: "open-card-builder",
			name: builderName,
			icon: "panels-top-left",
			editorCallback: (editor, ctx) => openBuilder(this, editor, ctx)
		});
		const inlineName = strings.commands.inline;
		this.addCommand({
			id: "open-inline-builder",
			name: inlineName,
			icon: "mouse-pointer-click",
			editorCallback: (editor, ctx) => openInlineBuilder(this, editor, ctx)
		});
		this.registerEvent(this.app.workspace.on("editor-menu", (menu, editor, ctx) => {
			menu.addItem(item => item.setTitle(builderName).setIcon("panels-top-left")
				.onClick(() => openBuilder(this, editor, ctx)));
			menu.addItem(item => item.setTitle(inlineName).setIcon("mouse-pointer-click")
				.onClick(() => openInlineBuilder(this, editor, ctx)));
		}));
		this.addCommand({
			id: "insert-card-block",
			name: strings.commands.insert,
			editorCallback: (editor) => {
				const snippet = [
					"```card-buttons", "[setting]", "columns: 3", "ratio: 3:4", "img-ratio: 60", "", "[card]",
					`title: ${strings.form.title}`, `desc: ${strings.form.description}`, "action: url|https://", "```"
				].join("\n");
				editor.replaceSelection(snippet);
			}
		});
	}

	private scheduleRender(path?: string) {
		if (!this.renderers.size) return;
		if (path) this.changedPaths.add(path);
		else this.refreshAll = true;
		if (this.renderTimer !== undefined) return;
		this.renderTimer = window.setTimeout(() => {
			this.renderTimer = undefined;
			const refreshAll = this.refreshAll;
			this.refreshAll = false;
			const changed = this.changedPaths;
			this.changedPaths = new Set();
			this.renderers.forEach(renderer => {
				if (refreshAll ? renderer instanceof CardBlockRenderer || renderer.hasDynamicText :
					renderer.hasDynamicText && changed.has(renderer.path)) renderer.render();
			});
		}, 100);
	}

	async saveSettings(change: SettingsChange) {
		const { palettes, customStyles, fitDataview } = this.settings;
		await this.store.save(change);
		if (fitDataview !== this.settings.fitDataview) this.updateLayout(this.settings.fitDataview);
		if (palettes !== this.settings.palettes || customStyles !== this.settings.customStyles) this.scheduleRender();
		this.settingsTab?.refresh();
	}
}
