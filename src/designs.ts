import { newCard, newDraft, ratios, type Draft, type DraftCard } from "./builder/model";
import { newInline, type InlineDraft } from "./builder/inline-model";
import { presets } from "./presets";
import { inlinePresets } from "./syntax";

type Swatch = Pick<DraftCard, "color" | "textColor">;
export type CardDesign = Omit<Draft, "cards"> & { kind: "card"; colors: Swatch[] };
export type InlineDesign = Pick<InlineDraft, "preset" | "icon" | "color" | "textColor"> & { kind: "inline" };
export type Design = CardDesign | InlineDesign;
export type Kind = Design["kind"];
export type SavedDesign = Design & { name: string };
export interface Library {
	designs: SavedDesign[];
	defaults: Record<Kind, string>;
}

// Whitelist visual fields. Never persist labels, image paths or actions in the library.
export function cardDesign(draft: Draft | CardDesign): CardDesign {
	const { preset, columns, ratio, horizontal, imageRatio, style } = draft;
	const pairs = "kind" in draft ? draft.colors : draft.cards;
	return { kind: "card", preset, columns, ratio, horizontal, imageRatio, style,
		colors: pairs.map(({ color, textColor }) => ({ color, textColor })) };
}

export function inlineDesign(draft: InlineDraft | InlineDesign): InlineDesign {
	const { preset, icon, color, textColor } = draft;
	return { kind: "inline", preset, icon, color, textColor };
}

export function applyCardDesign(draft: Draft, design: CardDesign) {
	const { preset, columns, ratio, horizontal, imageRatio, style, colors } = design;
	Object.assign(draft, { preset, columns, ratio, horizontal, imageRatio, style });
	draft.cards.forEach((card, i) => {
		const { color, textColor } = colors[i % colors.length]!;
		Object.assign(card, { color, textColor });
	});
}

export function applyInlineDesign(draft: InlineDraft, design: InlineDesign) {
	const { preset, icon, color, textColor } = design;
	Object.assign(draft, { preset, icon, color, textColor });
}

export function exampleGrid(design: CardDesign) {
	const draft = newDraft();
	draft.cards = design.colors.map(() => newCard());
	applyCardDesign(draft, design);
	return draft;
}

export function initialDesign(kind: Kind, library: Library): Design {
	const key = library.defaults[kind];
	const saved = library.designs.find(item => item.kind === kind && key === "saved:" + item.name);
	if (saved) return saved;
	if (kind === "card") return { ...cardDesign(newDraft()), preset: presets.find(id => id === key) ?? "classic" };
	return { ...inlineDesign(newInline()), preset: inlinePresets.find(id => id === key) ?? "pill" };
}

const field = (s: unknown): s is string => typeof s === "string" && !/[|`\r\n]/.test(s) && !s.includes("${");
const swatch = (s: Swatch) => !!s && field(s.color) && field(s.textColor);
export function validDesign(d: Design) {
	if (d?.kind === "inline") return inlinePresets.includes(d.preset) && field(d.icon) && swatch(d);
	return d?.kind === "card" && presets.includes(d.preset) && ratios.includes(d.ratio) &&
		Number.isInteger(d.columns) && d.columns >= 0 && d.columns <= 6 && typeof d.horizontal === "boolean" &&
		Number.isInteger(d.imageRatio) && d.imageRatio >= 0 && d.imageRatio <= 100 && field(d.style) &&
		Array.isArray(d.colors) && d.colors.length > 0 && d.colors.every(swatch);
}

export function readLibrary(data?: Partial<Library> | null): Library {
	const library: Library = { designs: [], defaults: { card: "classic", inline: "pill" } };
	if (Array.isArray(data?.designs)) {
		for (const entry of data.designs) {
			if (!validDesign(entry) || typeof entry.name !== "string" || !entry.name.trim()) continue;
			storeDesign(library, entry, entry.name);
		}
	}
	for (const kind of ["card", "inline"] as const) {
		const key = data?.defaults?.[kind];
		const builtins: readonly string[] = kind === "card" ? presets : inlinePresets;
		if (key && (builtins.includes(key) || library.designs.some(d => d.kind === kind && key === "saved:" + d.name))) {
			library.defaults[kind] = key;
		}
	}
	return library;
}

export function storeDesign(library: Library, design: Design, rawName: string, previous?: SavedDesign) {
	const name = rawName.trim();
	if (!name || !validDesign(design) || (previous && previous.kind !== design.kind)) return false;
	if (library.designs.some(d => d !== previous && d.kind === design.kind && d.name.toLowerCase() === name.toLowerCase())) return false;
	const saved = { ...(design.kind === "card" ? cardDesign(design) : inlineDesign(design)), name };
	if (previous) {
		const index = library.designs.indexOf(previous);
		if (index < 0) return false;
		library.designs[index] = saved;
		if (library.defaults[design.kind] === "saved:" + previous.name) library.defaults[design.kind] = "saved:" + name;
	} else library.designs.push(saved);
	return true;
}

export function deleteDesign(library: Library, saved: SavedDesign) {
	const index = library.designs.indexOf(saved);
	if (index < 0) return;
	library.designs.splice(index, 1);
	if (library.defaults[saved.kind] === "saved:" + saved.name) {
		library.defaults[saved.kind] = saved.kind === "card" ? "classic" : "pill";
	}
}
