import { opensSource } from "../action-policy";
import { isDisplayTemplate } from "../fields";
import type { Preset } from "../presets";
import { parseCardBlock, parsePicture, splitFields } from "../syntax";

export const actions = ["open", "command", "url", "search", "create", "copy", "toggle", "none"] as const;
export type Action = typeof actions[number];
export type Visual = "icon" | "image" | "none";
export const ratios = ["1:1", "4:3", "16:9", "3:4", "2:1"];
export const colors = [
	["", ""], ["#e7e6ff", "#44369b"], ["#dceeff", "#16467d"], ["#d6f3eb", "#12554c"],
	["#fff0cf", "#824207"], ["#ffe1ea", "#992650"], ["#28334c", "#f5f7ff"]
] as const;

export interface DraftCard {
	title: string;
	desc: string;
	visual: Visual;
	icon: string;
	image: string;
	only: boolean;
	color: string;
	textColor: string;
	action: Action;
	value: string;
	extra: string;
}

export interface Draft {
	preset: Preset;
	cards: DraftCard[];
	columns: number;
	ratio: string;
	horizontal: boolean;
	imageRatio: number;
	style: string;
}

export function newCard(): DraftCard {
	return {
		title: "", desc: "", visual: "icon", icon: "file-text", image: "", only: false,
		color: "", textColor: "", action: "open", value: "", extra: ""
	};
}

export function newDraft(title = ""): Draft {
	return {
		preset: "classic",
		cards: [{ ...newCard(), title, icon: "list-checks", action: "search", value: "#todo",
			color: colors[1][0], textColor: colors[1][1] }],
		columns: 0, ratio: "4:3", horizontal: false, imageRatio: 60, style: ""
	};
}

export function serialize(draft: Draft) {
	const columns = draft.columns || "auto";
	const lines = ["[setting]", `columns: ${columns}`, `ratio: ${draft.ratio}`, `img-ratio: ${draft.imageRatio}`];
	if (draft.preset !== "classic") lines.push(`preset: ${draft.preset}`);
	if (draft.horizontal) lines.push("direction: horizontal");
	if (draft.style) lines.push(`style: ${draft.style}`);
	for (const card of draft.cards) {
		lines.push("", "[card]", `title: ${card.title.trim()}`);
		if (card.desc.trim()) lines.push(`desc: ${card.desc.trim()}`);
		if (card.visual === "icon") lines.push(`icon: ${card.icon}`);
		if (card.visual === "image" && card.image) lines.push(`picture: ${card.image}${card.only ? " | only" : ""}`);
		if (card.color) lines.push(`color: ${card.color}`);
		if (card.textColor) lines.push(`textColor: ${card.textColor}`);
		if (card.action !== "none") {
			const extra = card.extra.trim();
			lines.push(`action: ${card.action} | ${card.value.trim()}${extra ? " | " + extra : ""}`);
		}
	}
	return lines.join("\n");
}

export function markdown(draft: Draft) {
	return "```card-buttons\n" + serialize(draft) + "\n```";
}

// Only edit blocks we can reproduce exactly. Never drop custom settings or comments.
export function readDraft(source: string): Draft | undefined {
	const block = parseCardBlock(source);
	const cards: DraftCard[] = [];
	for (const item of block.cards) {
		const [type = "none", value = "", extra = ""] = splitFields(item.action ?? "none");
		const action = actions.find(a => a === type);
		if (!action) return;
		const { path, only } = parsePicture(item.picture ?? "");
		cards.push({
			title: item.title ?? "", desc: item.desc ?? "", action, value, extra,
			visual: path ? "image" : item.icon ? "icon" : "none", image: path, only,
			icon: item.icon ?? "file-text", color: item.color ?? "", textColor: item.textColor ?? ""
		});
	}
	const ratio = block.ratio?.replace(" / ", ":");
	if (!cards.length || !ratio || !ratios.includes(ratio) || (block.columns ?? 0) > 6) return;
	const draft = {
		preset: block.preset, cards, columns: block.columns ?? 0, ratio, imageRatio: block.imageRatio,
		horizontal: block.horizontal, style: block.styles.join(" ")
	};
	if (cards.some(card => !supportedFields(card))) return;
	if (cards.some(card => card.action !== "url" && card.action !== "toggle" && card.action !== "create" && card.extra)) return;
	return serialize(draft) === source ? draft : undefined;
}

export type Issue = "title" | "value" | "image" | "separator" | "url" | "scheme" | "json" | "expression";

function supportedFields(card: DraftCard) {
	return isDisplayTemplate(card.title) && isDisplayTemplate(card.desc) &&
		![card.extra, card.icon, card.image, card.color, card.textColor].some(v => v.includes("${")) &&
		(!card.value.includes("${") || (!card.extra.trim() && opensSource(card.action + "|" + card.value)));
}

export function validate(card: DraftCard): Issue | undefined {
	if (!card.title.trim()) return "title";
	if (card.visual === "image" && !card.image) return "image";
	if (card.action !== "none" && !card.value.trim()) return "value";
	if (Object.values(card).some(v => typeof v === "string" && /[\r\n]/.test(v))) return "separator";
	if (card.value.includes("|") || card.extra.includes("|")) return "separator";
	if (!supportedFields(card)) return "expression";
	if (card.action === "url") {
		const value = card.value.trim();
		if (/^[a-z][\w+.-]*:/i.test(value) && !/^https?:\/\//i.test(value)) return "url";
		try { new URL(/^https?:\/\//i.test(value) ? value : "https://" + value); }
		catch { return "url"; }
		if (card.extra && !/^(?!javascript:|data:|file:|vbscript:|blob:)[a-z][a-z\d+.-]*:/i.test(card.extra.trim())) return "scheme";
	}
	if (card.action === "create" && card.extra.trim().startsWith("{")) {
		try { JSON.parse(card.extra); }
		catch { return "json"; }
	}
	return undefined;
}
