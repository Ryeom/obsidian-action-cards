import * as obsidian from "obsidian";
import { App, Notice } from "obsidian";
import type WithButtonsPlugin from "./main";

interface Dataview {
	page?(path: string): unknown;
	current?(): unknown;
}

type DataviewApp = App & {
	plugins?: { getPlugin?(id: string): { api?: Dataview } | null };
};

// Both actions and Dataview expressions go through the same explicit trust check.
// This runs with plugin privileges, without sandboxing.
export function runScript(plugin: WithButtonsPlugin, code: string, dv?: Dataview): unknown {
	if (plugin.settings.allowScripts !== true) {
		new Notice("Action Cards 설정에서 JavaScript를 허용하세요.");
		return;
	}
	const run = new Function("app", "Notice", "obsidian", "dv", code) as
		(app: App, notice: typeof Notice, api: typeof obsidian, dv?: Dataview) => unknown;
	return run(plugin.app, Notice, obsidian, dv);
}

let dataviewWarningShown = false;

export function resolveDynamicText(plugin: WithButtonsPlugin, text: string, sourcePath: string): string {
	if (!text.includes("${") || plugin.settings.allowScripts !== true) return text;

	const app: DataviewApp = plugin.app;
	const api = app.plugins?.getPlugin?.("dataview")?.api ?? (window as Window & { DataviewAPI?: Dataview }).DataviewAPI;
	if (!api) {
		if (!dataviewWarningShown) {
			new Notice("동적 문구를 사용하려면 Dataview 플러그인을 켜 주세요.", 5000);
			dataviewWarningShown = true;
		}
		return text;
	}

	// The global Dataview API lacks the inline API's dv.current().
	const dv = Object.create(api) as Dataview;
	if (api.page && sourcePath) dv.current = () => api.page?.(sourcePath);
	return text.replace(/\$\{([\s\S]*?)\}/g, (_: string, expression: string) => {
		try {
			const value = runScript(plugin, `return (${expression});`, dv);
			if (value == null) return "";
			if (typeof value === "string") return value;
			return JSON.stringify(value) ?? "";
		} catch (error) {
			console.error("Action Cards: Dynamic text evaluation failed:", error);
			return "Err";
		}
	});
}
