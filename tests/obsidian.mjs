export class TFile {
	constructor(path) {
		this.path = path;
		this.extension = path.split(".").pop();
	}
}
export class Notice {
	static messages = [];
	constructor(message) { Notice.messages.push(message); }
}
export const Platform = { isMobile: false };
export class MarkdownRenderChild {}
export function getFrontMatterInfo(source) {
	const header = source.match(/^---\n[\s\S]*?\n---\n/);
	return { exists: !!header, contentStart: header?.[0].length ?? 0 };
}
export const requireApiVersion = () => true;
export const getLanguage = () => "ko";
export class EditorSuggest {
	constructor(app) { this.app = app; }
}
