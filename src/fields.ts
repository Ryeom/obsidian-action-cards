import type { App } from "obsidian";

// A fixed set of note fields, not an expression evaluator. Legacy dv.current()
// spellings use the same lookup against the source note's metadata cache.
type Scalar = string | number | boolean;
export interface NoteData {
	path: string;
	properties?: Record<string, unknown>;
}

// Obsidian keeps the same file object when a note or its parent folder moves.
export function sourceNote(app: App, path: string) {
	return (path && app.vault.getAbstractFileByPath(path)) || { path };
}

export function noteData(app: App, path: string): NoteData {
	return { path, properties: path ? app.metadataCache.getCache(path)?.frontmatter : undefined };
}

function parseField(token: string) {
	const match = /^(!?)\s*([^\s?]+)(?:\s*\?\s*(?:"([^"]*)"|'([^']*)')\s*:\s*(?:"([^"]*)"|'([^']*)'))?$/.exec(token.trim());
	const key = match?.[2];
	if (!match || !key) return;
	const name = /^(?:prop\.|dv\.current\(\)\.)([\p{L}\p{N}_-]+)$/u.exec(key)?.[1];
	const file = /^(?:dv\.current\(\)\.)?file\.(name|path)$/.exec(key)?.[1];
	if (!file && (!name || ["__proto__", "prototype", "constructor"].includes(name))) return;
	return { file, name, negate: !!match[1], yes: match[3] ?? match[4], no: match[5] ?? match[6] };
}

export function isDisplayTemplate(text: string) {
	return !text.replace(/\$\{([^{}]*)\}/g, (original: string, token: string) =>
		parseField(token) ? "" : original).includes("${");
}

function field(token: string, note: NoteData): Scalar | undefined {
	const parsed = parseField(token);
	if (!parsed) return;
	const { file, name, negate, yes, no } = parsed;
	let value: unknown;
	if (file === "path") value = note.path;
	else if (file === "name") value = note.path.slice(note.path.lastIndexOf("/") + 1).replace(/\.md$/i, "");
	else if (name && note.properties) value = Object.getOwnPropertyDescriptor(note.properties, name)?.value;
	if (typeof value !== "string" && typeof value !== "boolean" && typeof value !== "number") return;
	const result = negate ? !value : value;
	if (yes === undefined) return result;
	return result ? yes : no;
}

export function displayText(text: string, note: NoteData) {
	return text.replace(/\$\{([^{}]*)\}/g, (original: string, token: string) => {
		const value = field(token, note);
		return value === undefined ? original : String(value);
	});
}

export function visibleWhen(condition: string | undefined, note: NoteData) {
	if (!condition) return true;
	if (!condition.includes("${")) return !["false", "null", "undefined"].includes(condition);
	const token = /^\$\{([^{}]*)\}$/.exec(condition)?.[1];
	if (!token) return false;
	const value = field(token, note);
	return !!value && value !== "false";
}

// Never put arbitrary property strings into a CSS variable.
export function displayColor(input: string | undefined, note: NoteData) {
	if (!input) return "";
	if (!input.includes("${")) return input;
	const value = displayText(input, note);
	return /^(?:#[a-f\d]{3,8}|[\p{L}\p{N}_ -]+|(?:rgba?|hsla?)\([\d., %/+-]+\))$/iu.test(value) ? value : "";
}
