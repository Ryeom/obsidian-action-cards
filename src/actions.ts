import { blockedAction, opensSource } from "./action-policy";
import { strings } from "./i18n";
import { App, Notice, Platform, TFile } from "obsidian";
import { createNewFileFromTemplate } from "./template";
import { splitFields } from "./syntax";
import type WithButtonsPlugin from "./main";

type ActionApp = App & {
	commands?: { executeCommandById?(id: string): boolean };
	internalPlugins?: {
		getPluginById?(id: string): {
			enabled?: boolean;
			instance?: { openGlobalSearch?(query: string): void };
		} | undefined;
	};
};

function openUrl(plugin: WithButtonsPlugin, address: string, scheme?: string) {
	plugin.cancelFallback?.();
	const url = /^https?:\/\//i.test(address) ? address : `https://${address}`;
	if (!Platform.isMobile || !scheme || !/^[a-z][a-z\d+.-]*:/i.test(scheme) ||
		/^(javascript|data|file|vbscript|blob):/i.test(scheme)) {
		window.open(url);
		return;
	}
	const doc = activeDocument;
	const cancel = () => {
		doc.removeEventListener("visibilitychange", onChange);
		window.clearTimeout(timer);
		plugin.cancelFallback = undefined;
	};
	const onChange = () => { if (doc.hidden) cancel(); };
	const timer = window.setTimeout(() => {
		cancel();
		if (!doc.hidden) window.open(url);
	}, 500);
	doc.addEventListener("visibilitychange", onChange);
	plugin.cancelFallback = cancel;
	window.location.href = scheme;
}

export async function handleAction(plugin: WithButtonsPlugin, action: string, sourcePath: string) {
	const app: ActionApp = plugin.app;
	try {
		if (blockedAction(action)) return;
		if (opensSource(action)) {
			if (sourcePath) await app.workspace.openLinkText(sourcePath, sourcePath, true);
			return;
		}
		const [type, first, second, ...rest] = splitFields(action);
		if (!type || !first) return;
		// Older cards also allow "type | label | value".
		const value = second ?? first;
		switch (type) {
			case "url":
				openUrl(plugin, first, second);
				break;
			case "copy":
				await navigator.clipboard.writeText(value);
				new Notice(strings.notice.copied);
				break;
			case "command":
				if (!app.commands?.executeCommandById?.(value)) {
					new Notice(strings.notice.command(value));
				}
				break;
			case "open":
				await app.workspace.openLinkText(value, sourcePath, true);
				break;
			case "search": {
				const search = app.internalPlugins?.getPluginById?.("global-search");
				if (search?.enabled !== false && search?.instance?.openGlobalSearch) {
					search.instance.openGlobalSearch(value);
				} else {
					new Notice(strings.notice.search);
				}
				break;
			}
			case "create":
				await createNewFileFromTemplate(app, first, [second, ...rest].join("|"), sourcePath);
				break;
			case "toggle": {
				const file = second ? app.metadataCache.getFirstLinkpathDest(second, sourcePath)
					: app.vault.getAbstractFileByPath(sourcePath);
				if (!(file instanceof TFile) || file.extension !== "md") {
					new Notice(strings.notice.file);
					return;
				}
				// Abort the update rather than replacing an existing text, list or number.
				const invalidProperty = new Error("Expected a checkbox property");
				try {
					await app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
						const current = fm[first];
						if (first in Object.prototype || (current != null && typeof current !== "boolean")) throw invalidProperty;
						fm[first] = !current;
					});
				} catch (error) {
					if (error !== invalidProperty) throw error;
					new Notice(strings.notice.checkbox);
				}
				break;
			}
			default:
				new Notice(strings.notice.unknown(type));
		}
	} catch (error) {
		new Notice(strings.notice.failed);
		console.error("Action Cards: Action execution failed:", error);
	}
}
