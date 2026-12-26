import { readLibrary, type Library } from "./designs";

export interface WithButtonsSettings extends Library {
	fitDataview: boolean;
	customStyles: Record<string, string>;
	palettes: Record<string, string>;
}

const defaultPalette = { Primary: "#007bff", Danger: "#dc3545", Success: "#28a745", Warning: "#ffc107" };

function readMap(raw: unknown, fallback: Record<string, string> = {}) {
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ...fallback };
	const result: Record<string, string> = {};
	for (const [name, value] of Object.entries(raw)) {
		if (typeof value === "string" && name.trim() && !(name in Object.prototype)) result[name] = value;
	}
	return result;
}

export type SettingsChange = (current: Readonly<WithButtonsSettings>) => Partial<WithButtonsSettings>;

// Calculate each change against the last successful save. A failed write must
// neither change the UI's source of truth nor prevent subsequent retries.
export class SettingsStore {
	readonly current: WithButtonsSettings;
	private pending = Promise.resolve();

	constructor(raw: Partial<WithButtonsSettings> | null, private write: (data: WithButtonsSettings) => Promise<void>) {
		this.current = {
			...readLibrary(raw),
			fitDataview: raw?.fitDataview === true,
			customStyles: readMap(raw?.customStyles),
			palettes: readMap(raw?.palettes, defaultPalette)
		};
	}

	save(change: SettingsChange) {
		const result = this.pending.then(async () => {
			const next = { ...this.current, ...change(this.current) };
			await this.write(next);
			Object.assign(this.current, next);
		});
		this.pending = result.catch(() => undefined);
		return result;
	}
}

export function styleChange(settings: WithButtonsSettings, id: string | undefined, next: string, css = "") {
	const customStyles = { ...settings.customStyles };
	if (next && next !== id && next in customStyles) throw new Error("Duplicate style ID");
	if (next) customStyles[next] = css;
	if (!id || id === next) return { customStyles };
	delete customStyles[id];
	const designs = settings.designs.map(design => {
		if (design.kind !== "card" || !design.style.split(/\s+/).includes(id)) return design;
		const style = design.style.split(/\s+/).map(key => key === id ? next : key).filter(Boolean).join(" ");
		return { ...design, style };
	});
	return { customStyles, designs };
}
