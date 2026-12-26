import { Editor } from "obsidian";
import { InlinePreset, parseInline, splitFields } from "../syntax";
import { enclosingFence } from "./editor";
import { actions, DraftCard, newCard, validate } from "./model";

export type InlineDraft = DraftCard & { preset: InlinePreset };

export function newInline(title = ""): InlineDraft {
	return { ...newCard(), title, icon: "", preset: "pill", action: "search", value: title || "#todo" };
}

export function inlineContent(draft: InlineDraft) {
	const { action, title, value, icon, textColor, color, preset } = draft;
	const extra = draft.extra.trim();
	const fields = [action, title.trim(), value.trim()];
	if (action === "url" && extra) fields.push(extra);
	if (textColor || color) fields.push(textColor);
	if (color) fields.push(color);
	if (preset !== "classic") fields.push("preset=" + preset);
	if (icon) fields.push("icon=" + icon);
	if ((action === "create" || action === "toggle") && extra) fields.push("extra=" + extra);
	return fields.join("|");
}

export function inlineMarkdown(draft: InlineDraft) {
	return "`[!" + inlineContent(draft) + "!]`";
}

export function validateInline(draft: InlineDraft) {
	if (draft.title.includes("|") || [draft.title, draft.value, draft.extra].some(v => v.includes("`"))) return "inlineSeparator";
	return validate(draft);
}

export function readInline(content: string): InlineDraft | undefined {
	const parsed = parseInline(content);
	const action = actions.find(id => id === parsed.type && id !== "none");
	if (!action) return;
	const draft: InlineDraft = {
		...newInline(parsed.label || parsed.value), action, preset: parsed.preset, value: parsed.value,
		color: parsed.background ?? "", textColor: parsed.color ?? "",
		icon: parsed.icon ?? "", extra: parsed.mobile ?? parsed.extra ?? ""
	};
	if (content.includes("${") && validateInline(draft)) return;
	// Accept legacy shorthand and spaces. Don't drop unknown fields on save.
	const fields = splitFields(content);
	if (fields.length === 2) fields.push(parsed.value);
	if (!fields[1]) fields[1] = parsed.value;
	if (!fields[2]) fields[2] = parsed.value;
	if (fields.join("|") !== inlineContent(draft)) return;
	return draft;
}

export function prepareInlineEdit(editor: Editor) {
	const from = editor.getCursor("from");
	const to = editor.getCursor("to");
	const original = editor.getValue();
	if (from.line !== to.line || enclosingFence(editor, original)) return;
	const line = editor.getLine(from.line);
	let start = from.ch;
	let end = to.ch;
	let existing: InlineDraft | undefined;
	// Never insert nested backticks or replace a partial selection of inline code.
	for (const match of line.matchAll(/(`+)(.+?)\1/g)) {
		const left = match.index;
		const right = left + match[0].length;
		if (end <= left || start >= right) continue;
		if (start < left || end > right || match[1] !== "`") return;
		const content = match[2]?.match(/^\[!(.+)!\]$/)?.[1];
		existing = content ? readInline(content) : undefined;
		if (!existing) return;
		start = left;
		end = right;
		break;
	}
	const selected = line.slice(start, end);
	if (!existing && selected.includes("`")) return;
	if (!existing && selected.trim()) {
		start += selected.length - selected.trimStart().length;
		end -= selected.length - selected.trimEnd().length;
	}
	const draft = existing ?? newInline(selected.trim());
	const before = line.slice(0, start);
	const after = line.slice(end);
	return {
		draft, editing: !!existing, before, after,
		apply() {
			if (editor.getValue() !== original || validateInline(draft)) return false;
			const text = inlineMarkdown(draft);
			// Adjacent delimiters would turn two buttons into a single code span.
			const insert = (before.endsWith("`") ? " " : "") + text + (after.startsWith("`") ? " " : "");
			editor.replaceRange(insert, { line: from.line, ch: start }, { line: from.line, ch: end });
			editor.setCursor({ line: from.line, ch: start + insert.length });
			return true;
		}
	};
}
