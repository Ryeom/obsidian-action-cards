import { runScript } from "./scripts";
import { App, Notice, Platform, TFile } from "obsidian";
import { createNewFileFromTemplate } from "./template";
import { splitFields } from "./syntax";
import type WithButtonsPlugin from "./main";

type ActionApp = App & {
	commands?: { executeCommandById(id: string): boolean };
	internalPlugins?: {
		getPluginById?(id: string): {
			enabled?: boolean;
			instance?: { openGlobalSearch?(query: string): void };
		} | undefined;
	};
};

function openUrl(plugin: WithButtonsPlugin, address: string, scheme?: string) {
	const url = /^https?:\/\//i.test(address) ? address : `https://${address}`;
	if (!Platform.isMobile || !scheme || !/^[a-z][a-z\d+.-]*:/i.test(scheme) ||
		/^(javascript|data|file|vbscript|blob):/i.test(scheme)) {
		window.open(url);
		return;
	}
	plugin.cancelFallback?.();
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
		if (plugin.settings.allowScripts !== true && action.includes("${")) {
			new Notice("동적 값을 사용하려면 Action Cards 설정에서 JavaScript를 허용하세요.");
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
				new Notice(`복사되었습니다: ${value}`);
				break;
			case "command":
				if (!app.commands?.executeCommandById(value)) {
					new Notice(`명령어 실행 실패: '${value}' ID를 확인해주세요.`);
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
					new Notice("검색 코어 플러그인을 켜 주세요.");
				}
				break;
			}
			case "create":
				await createNewFileFromTemplate(app, first, [second, ...rest].join("|"), sourcePath);
				break;
			case "js":
				await runScript(plugin, value);
				break;
			case "toggle": {
				const file = second ? app.metadataCache.getFirstLinkpathDest(second, sourcePath)
					: app.vault.getAbstractFileByPath(sourcePath);
				if (!(file instanceof TFile) || file.extension !== "md") {
					new Notice("파일을 찾을 수 없습니다.");
					return;
				}
				await app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
					fm[first] = !fm[first];
				});
				break;
			}
			default:
				new Notice(`알 수 없는 액션: ${type}`);
		}
	} catch (error) {
		new Notice("액션 실행 중 오류가 발생했습니다.");
		console.error("Action Cards: Action execution failed:", error);
	}
}
