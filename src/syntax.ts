import { parsePreset } from "./presets";

export interface CardData {
	title?: string;
	desc?: string;
	picture?: string;
	icon?: string;
	action?: string;
	color?: string;
	textColor?: string;
	if?: string;
}

export function parseCardBlock(source: string) {
	const settings: Record<string, string> = {};
	const cards: CardData[] = [];
	let section: Record<string, string> | undefined;

	for (const raw of source.split("\n")) {
		const line = raw.trim();
		if (line === "[setting]") {
			section = settings;
		} else if (line === "[card]") {
			section = {};
			cards.push(section);
		} else if (section) {
			const match = /^([\w-]+)\s*[:|]\s*(.*)$/.exec(line);
			if (!match?.[1] || !match[2]) continue;
			const [, key, value] = match;
			if (section === settings) {
				settings[key.toLowerCase().replace(/_/g, "-")] = value.replace(/\s+\/\/.*$/, "").trim();
			} else {
				section[key] = value;
			}
		}
	}

	const ratio = settings.ratio?.match(/^(\d+(?:\.\d+)?)\s*[:/]\s*(\d+(?:\.\d+)?)$/);
	const imageRatio = Number(settings["img-ratio"]?.replace(/%$/, ""));
	const columns = Number(settings.columns);
	return {
		cards: cards.filter(card => Object.keys(card).length),
		preset: parsePreset(settings.preset),
		autoColumns: settings.columns === "auto",
		columns: Number.isInteger(columns) && columns > 0 ? columns : undefined,
		ratio: ratio && Number(ratio[1]) > 0 && Number(ratio[2]) > 0 ? `${ratio[1]} / ${ratio[2]}` : undefined,
		imageRatio: Number.isFinite(imageRatio) ? Math.min(Math.max(imageRatio, 0), 100) : 60,
		titleSize: fontSize(settings["title-size"]),
		descSize: fontSize(settings["desc-size"]),
		horizontal: settings.direction?.toLowerCase() === "horizontal",
		styles: settings.style?.split(/\s+/) ?? [],
	};
}

function fontSize(value?: string) {
	const size = Number(value?.replace(/px$/, ""));
	return Number.isFinite(size) && size > 0 ? `${size}px` : undefined;
}

export function parsePicture(value: string) {
	const path = value.replace(/\s*\|\s*only(?:\s+\/\/.*)?$/i, "");
	return { path: path.trim(), only: path !== value };
}

export function parseInline(content: string) {
	// Keep JavaScript's logical OR intact in labels, expressions and scripts.
	const [type = "", label = "", value, ...options] = splitFields(content);
	const mobile = type === "url" && /^[a-z][a-z\d+.-]*:/i.test(options[0] ?? "") ? options.shift() : undefined;
	return { type, label, value: value || label, mobile, color: options[0], background: options[1] };
}

export function splitFields(content: string) {
	const fields: string[] = [];
	let start = 0;
	for (let i = 0; i < content.length; i++) {
		if (content[i] !== "|") continue;
		if (content[i + 1] === "|" && (fields[0] === "js" || content.lastIndexOf("${", i) > content.lastIndexOf("}", i))) {
			i++;
			continue;
		}
		fields.push(content.slice(start, i).trim());
		start = i + 1;
	}
	fields.push(content.slice(start).trim());
	return fields;
}
