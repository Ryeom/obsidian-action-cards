export const presets = ["classic", "minimal", "launcher", "list", "cover", "pop"] as const;
export type Preset = typeof presets[number];

export function parsePreset(raw?: string): Preset {
	return presets.find(id => id === raw?.toLowerCase()) ?? "classic";
}

// Fixed compositions own their visual placement. Keep manual layout choices
// in the source so switching back restores them.
export function fixedLayout(preset: Preset) {
	return preset === "list" || preset === "launcher" || preset === "cover";
}

export function columnCount(preset: Preset, visible: number, columns?: number, auto = false) {
	if (columns) return columns;
	if (preset === "list") return 1;
	const count = Math.max(1, visible);
	return auto ? Math.min(3, count) : count;
}
