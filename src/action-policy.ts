// Action arguments are always literal. The only dynamic target is the
// source note itself, resolved separately after parsing the action.
export function opensSource(action: string) {
	return /^open\s*\|\s*\$\{(?:dv\.current\(\)\.)?file\.path\}$/.test(action.trim());
}

export function blockedAction(action: string) {
	return /^\s*js\s*(?:\||$)/i.test(action) || (action.includes("${") && !opensSource(action));
}
