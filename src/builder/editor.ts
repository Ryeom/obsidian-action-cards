import { Editor, getFrontMatterInfo } from "obsidian";
import { markdown, newDraft, readDraft } from "./model";

// Treat YAML as a protected fence in both builders.
export function enclosingFence(editor: Editor, original: string) {
	const from = editor.getCursor("from");
	const frontmatter = getFrontMatterInfo(original);
	if (frontmatter.exists && editor.posToOffset(from) < frontmatter.contentStart) return { line: 0, marker: "---", cards: false };
	let fence: { line: number; marker: string; cards: boolean } | undefined;
	for (let line = 0; line <= from.line; line++) {
		const text = editor.getLine(line);
		const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(text);
		if (!match?.[1]) continue;
		if (!fence) fence = { line, marker: match[1], cards: text === "```card-buttons" };
		else if (match[1].startsWith(fence.marker) && !match[2]?.trim() && line !== from.line) fence = undefined;
	}

	return fence;
}

export function prepareEdit(editor: Editor) {
	let from = editor.getCursor("from");
	let to = editor.getCursor("to");
	const original = editor.getValue();
	const fence = enclosingFence(editor, original);
	const editing = !!fence;
	let draft;
	if (fence) {
		if (!fence.cards) return;
		let end = fence.line + 1;
		while (end < editor.lineCount() && editor.getLine(end) !== "```") end++;
		if (end >= editor.lineCount() || to.line > end) return;
		from = { line: fence.line, ch: 0 };
		to = { line: end, ch: 3 };
		draft = readDraft(editor.getRange(from, to).slice("```card-buttons\n".length, -4));
		if (!draft) return;
	} else {
		if (from.line !== to.line) return;
		draft = newDraft(editor.getSelection().trim());
	}

	const prefix = from.ch ? "\n" : "";
	const suffix = to.ch < editor.getLine(to.line).length ? "\n" : "\n\n";
	return {
		draft, editing,
		apply() {
			if (editor.getValue() !== original) return false;
			const block = markdown(this.draft);
			const inserted = prefix + block + suffix;
			editor.replaceRange(editing ? block : inserted, from, to);
			if (!editing) editor.setCursor({ line: from.line + inserted.split("\n").length - 1, ch: 0 });
			return true;
		}
	};
}
