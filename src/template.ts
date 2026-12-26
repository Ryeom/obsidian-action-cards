import { App, getFrontMatterInfo, Notice, parseYaml, stringifyYaml } from "obsidian";
import { strings } from "./i18n";
import { timestamp } from "./i18n/timestamp";

function mergeYaml(content: string, props: Record<string, unknown>) {
	const info = getFrontMatterInfo(content);
	const current: unknown = info.exists ? parseYaml(info.frontmatter) : null;
	if (current != null && (typeof current !== "object" || Array.isArray(current))) {
		throw new Error(strings.notice.properties);
	}
	const yaml = stringifyYaml({ ...current, ...props }).trimEnd();
	const body = info.exists ? content.slice(info.contentStart) : "\n" + content;
	return `---\n${yaml}\n---\n${body}`;
}

export async function createNewFileFromTemplate(app: App, tPath: string, rawArgs: string, sourcePath: string) {
	try {
		const tFile = app.metadataCache.getFirstLinkpathDest(tPath, sourcePath);
		if (!tFile) {
			new Notice(strings.notice.template);
			return;
		}
		let content = await app.vault.read(tFile);
		if (rawArgs) {
			let props: Record<string, unknown>;
			if (rawArgs.startsWith("{")) {
				try {
					props = JSON.parse(rawArgs) as Record<string, unknown>;
				} catch {
					new Notice(strings.notice.json);
					return;
				}
			} else {
				props = { tags: rawArgs.split(",").map(t => t.trim()).filter(Boolean) };
			}
			if (Object.keys(props).length) {
				try { content = mergeYaml(content, props); }
				catch {
					new Notice(strings.notice.properties);
					return;
				}
			}
		}

		const base = strings.template.fileName(timestamp(new Date()));
		let finalPath = `${base}.md`;
		let counter = 1;
		while (app.vault.getAbstractFileByPath(finalPath)) finalPath = `${base} (${counter++}).md`;

		const nFile = await app.vault.create(finalPath, content);
		try {
			await app.workspace.getLeaf("tab").openFile(nFile);
			new Notice(strings.notice.created);
		} catch {
			new Notice(strings.notice.openFailed(finalPath));
		}
	} catch {
		new Notice(strings.notice.createFailed);
	}
}
