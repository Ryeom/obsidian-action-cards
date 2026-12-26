import { getLanguage, requireApiVersion } from "obsidian";
import { en } from "./en";
import { ko } from "./ko";

export function translationsFor(language: string): typeof en {
	return /^ko(?:[-_]|$)/i.test(language) ? ko : en;
}

// Obsidian reloads plugins when the app language changes. Older versions
// don't expose the configured language, so fall back to the device locale.
export const strings = translationsFor(requireApiVersion("1.8.7") ? getLanguage() : navigator.language);
