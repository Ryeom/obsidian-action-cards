import type { Editor, EditorPosition } from "obsidian";
import { enclosingFence } from "./builder/editor";

type Lines = Pick<Editor, "getLine" | "lineCount">;

// Suggest only in a card-buttons fence, never in ordinary Markdown or another
// plugin's code block. Ordinary prose should end the lookup immediately.
export function inSection(editor: Editor, line: number, section: "setting" | "card") {
	let found = false;
	for (let i = line - 1; i >= 0; i--) {
		const text = editor.getLine(i).trim();
		if (/^(?:`{3,}|~{3,})/.test(text)) {
			if (!found || !/^(?:`{3,}|~{3,})\s*card-buttons\s*$/.test(text)) return false;
			// A literal example can itself be inside a longer Markdown fence.
			return enclosingFence(editor, editor.getValue())?.line === i;
		}
		if (found) continue;
		if (text === "[setting]" || text === "[card]") {
			if (text !== "[" + section + "]") return false;
			found = true;
		} else if (text && !/^(?:[\w-]+\s*[:|]|\/\/|#)/.test(text)) return false;
	}
	return false;
}

export function settingKeys(editor: Lines, line: number) {
	const keys = new Set<string>();
	for (const step of [-1, 1]) {
		for (let i = line + step; i >= 0 && i < editor.lineCount(); i += step) {
			const text = editor.getLine(i).trim();
			if (/^(?:\[|`{3,}|~{3,})/.test(text)) break;
			const key = /^([\w-]+)\s*[:|]/.exec(text)?.[1];
			if (key) keys.add(key.toLowerCase().replace(/_/g, "-"));
		}
	}
	return keys;
}

export function fileTrigger(editor: Editor, cursor: EditorPosition) {
	const before = editor.getLine(cursor.line).slice(0, cursor.ch);
	const card = /^\s*(?:picture\s*[:|]|action\s*[:|]\s*(?:open|create)\s*\|)\s*([^:|`]*)$/.exec(before);
	const inline = /(?:^|[^`])`\[!\s*(?:open|create)\s*\|(?:[^`|]*\|)?\s*([^`|:]*)$/.exec(before);
	if (card) {
		if (!inSection(editor, cursor.line, "card")) return null;
	} else if (!inline || enclosingFence(editor, editor.getValue())) return null;
	const query = (card ?? inline)?.[1] ?? "";
	return { start: { line: cursor.line, ch: cursor.ch - query.length }, end: cursor, query };
}
