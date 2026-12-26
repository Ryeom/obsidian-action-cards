import { App, getFrontMatterInfo, Notice, parseYaml, stringifyYaml } from "obsidian";

function mergeYaml(content: string, props: Record<string, unknown>) {
	const info = getFrontMatterInfo(content);
	const current: unknown = info.exists ? parseYaml(info.frontmatter) : null;
	if (current != null && (typeof current !== "object" || Array.isArray(current))) {
		throw new Error("템플릿의 속성 형식을 확인해 주세요.");
	}
	const yaml = stringifyYaml({ ...current, ...props }).trimEnd();
	const body = info.exists ? content.slice(info.contentStart) : "\n" + content;
	return `---\n${yaml}\n---\n${body}`;
}

export async function createNewFileFromTemplate(app: App, tPath: string, rawArgs: string, sourcePath: string) {
	try {
		const tFile = app.metadataCache.getFirstLinkpathDest(tPath, sourcePath);
		if (!tFile) {
			new Notice("템플릿 탐색 실패");
			return;
		}
		let content = await app.vault.read(tFile);
		if (rawArgs) {
			let props: Record<string, unknown>;
			if (rawArgs.startsWith("{")) {
				try {
					props = JSON.parse(rawArgs) as Record<string, unknown>;
				} catch {
					new Notice("JSON 형식 오류");
					return;
				}
			} else {
				props = { tags: rawArgs.split(",").map(t => t.trim()).filter(Boolean) };
			}
			if (Object.keys(props).length) content = mergeYaml(content, props);
		}

		const now = new Date();
		const dateStr = `${now.getFullYear()}년 ${String(now.getMonth() + 1).padStart(2, '0')}월 ${String(now.getDate()).padStart(2, '0')}일`;
		const timeStr = `${String(now.getHours()).padStart(2, '0')}시 ${String(now.getMinutes()).padStart(2, '0')}분 ${String(now.getSeconds()).padStart(2, '0')}초 생성`;
		const base = `무제 ${dateStr} ${timeStr}`;
		let finalPath = `${base}.md`;
		let counter = 1;
		while (app.vault.getAbstractFileByPath(finalPath)) finalPath = `${base} (${counter++}).md`;

		const nFile = await app.vault.create(finalPath, content);
		await app.workspace.getLeaf('tab').openFile(nFile);
		new Notice("병합 완료");
	} catch (error) {
		console.error("Template creation failed:", {
			templatePath: tPath,
			args: rawArgs,
			error
		});
		new Notice(`생성 실패: ${error instanceof Error ? error.message : '알 수 없는 오류'}`);
	}
}
