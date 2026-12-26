export const actionIds = ["open", "command", "url", "search", "create", "copy", "toggle"] as const;

// Leave other plugins’ inline code alone, including similarly shaped markers.
export function isInlineAction(content: string) {
	const match = /^\s*([^|\s]+)\s*\|/.exec(content);
	const type = match?.[1];
	return !!type && (type.toLowerCase() === "js" || actionIds.some(id => id === type));
}

// Action arguments are always literal. The only dynamic target is the
// source note itself, resolved separately after parsing the action.
export function opensSource(action: string) {
	return /^open\s*\|\s*\$\{(?:dv\.current\(\)\.)?file\.path\}$/.test(action.trim());
}

export function blockedAction(action: string) {
	return /^\s*js\s*(?:\||$)/i.test(action) || (action.includes("${") && !opensSource(action));
}
