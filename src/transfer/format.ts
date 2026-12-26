import { cardDesign, inlineDesign, validDesign, type Library, type SavedDesign } from "../designs";

const format = "action-cards-presets";
const version = 1;
export const maxBytes = 1024 * 1024;
const maxPresets = 500;

export class TransferError extends Error {
	constructor(readonly reason: "size" | "syntax" | "format" | "version" | "empty" | "item" | "duplicate", readonly index = 0) {
		super(reason);
	}
}

function record(value: unknown): value is Record<string, unknown> {
	return !!value && typeof value === "object" && !Array.isArray(value);
}

function onlyKeys(value: object, allowed: string[]) {
	return Object.keys(value).every(key => allowed.includes(key));
}

// These values may later be embedded in Markdown or CSS variables. Only accept
// literal colors and single theme variables, never CSS resources or expressions.
function color(value: string) {
	return value === "" || /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(value) ||
		/^[a-z]+$/i.test(value) || /^var\(--[\w-]+\)$/.test(value) ||
		/^(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\([\d., %+/-]+\)$/i.test(value);
}

function isPreset(value: unknown): value is SavedDesign {
	if (!record(value) || typeof value.name !== "string" || !value.name.trim() ||
		value.name !== value.name.trim() || /[\r\n\u2028\u2029]/.test(value.name)) return false;
	const item = value as SavedDesign;
	if (!validDesign(item)) return false;
	if (item.kind === "inline") {
		return onlyKeys(item, ["kind", "name", "preset", "icon", "color", "textColor"]) &&
			/^[\w-]*$/.test(item.icon) && color(item.color) && color(item.textColor);
	}
	return onlyKeys(item, ["kind", "name", "preset", "columns", "ratio", "horizontal", "imageRatio", "style", "colors"]) &&
		!/[{};<>\u2028\u2029]/.test(item.style) && item.colors.every(pair =>
			onlyKeys(pair, ["color", "textColor"]) && color(pair.color) && color(pair.textColor));
}

function key(d: SavedDesign) {
	return d.kind + ":" + d.name.toLowerCase();
}

function clean(entry: SavedDesign): SavedDesign {
	const design = entry.kind === "card" ? cardDesign(entry) : inlineDesign(entry);
	return { ...design, name: entry.name };
}

function validate(items: unknown) {
	if (!Array.isArray(items)) throw new TransferError("format");
	if (!items.length) throw new TransferError("empty");
	if (items.length > maxPresets) throw new TransferError("size");
	const seen = new Set<string>();
	return items.map((item: unknown, i) => {
		if (!isPreset(item)) throw new TransferError("item", i + 1);
		if (seen.has(key(item))) throw new TransferError("duplicate", i + 1);
		seen.add(key(item));
		return clean(item);
	});
}

function checkSize(text: string) {
	if (text.length > maxBytes || new TextEncoder().encode(text).length > maxBytes) throw new TransferError("size");
}

export function parseBundle(text: string): SavedDesign[] {
	checkSize(text);
	let data: unknown;
	try { data = JSON.parse(text.trim()); }
	catch { throw new TransferError("syntax"); }
	if (!record(data) || data.format !== format || !onlyKeys(data, ["format", "version", "presets"])) {
		throw new TransferError("format");
	}
	if (data.version !== version) throw new TransferError("version");
	return validate(data.presets);
}

export function exportBundle(entries: SavedDesign[], palettes: Record<string, string>) {
	const resolve = (name: string) => Object.prototype.hasOwnProperty.call(palettes, name) ? palettes[name]! : name;
	const items = entries.map(entry => {
		const copy = clean(entry);
		if (copy.kind === "card") {
			for (const pair of copy.colors) {
				pair.color = resolve(pair.color);
				pair.textColor = resolve(pair.textColor);
			}
		}
		return copy;
	});
	const text = JSON.stringify({ format, version, presets: validate(items) }, null, 2) + "\n";
	checkSize(text);
	return text;
}

export interface ImportRow {
	design: SavedDesign;
	original: string;
	identical: boolean;
}

// Reserve even unselected incoming names so checkbox changes never change the preview.
export function planImport(current: SavedDesign[], incoming: SavedDesign[]): ImportRow[] {
	const saved = new Map(current.map(item => [key(item), item]));
	const reserved = new Set([...current, ...incoming].map(key));
	return incoming.map(item => {
		const existing = saved.get(key(item));
		const design = clean(item);
		const identical = !!existing && JSON.stringify({ ...clean(existing), name: item.name }) === JSON.stringify(design);
		if (existing) {
			let n = 2;
			do { design.name = item.name + " (" + n++ + ")"; } while (reserved.has(key(design)));
			reserved.add(key(design));
		}
		return { design, original: item.name, identical };
	});
}

export function mergeSelected(current: Library, rows: ImportRow[]): Library {
	const additions = validate(rows.map(row => row.design));
	const used = new Set(current.designs.map(key));
	if (additions.some(d => used.has(key(d)))) throw new TransferError("duplicate");
	return { designs: [...current.designs, ...additions], defaults: { ...current.defaults } };
}
