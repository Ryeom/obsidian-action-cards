import { fileTrigger } from "./editor-context";
import {
    App, TFile,
    Editor, EditorPosition, EditorSuggest, EditorSuggestContext, EditorSuggestTriggerInfo
} from 'obsidian';

export default class FileSuggest extends EditorSuggest<TFile> {
    constructor(app: App) { super(app); }

    onTrigger(cursor: EditorPosition, editor: Editor, file: TFile | null): EditorSuggestTriggerInfo | null {
        return fileTrigger(editor, cursor);
    }

    getSuggestions(context: EditorSuggestContext): TFile[] {
        const query = context.query.toLowerCase();
        const line = context.editor.getLine(context.start.line).slice(0, context.start.ch);
        const image = /^\s*picture\s*[:|]/.test(line);
        const files = image ? this.app.vault.getFiles() : this.app.vault.getMarkdownFiles();
        const matches: TFile[] = [];
        for (const file of files) {
            if (image && !/^(png|jpe?g|gif|svg|webp|avif|bmp)$/i.test(file.extension)) continue;
            if (file.path.toLowerCase().includes(query)) matches.push(file);
            if (matches.length >= 100) break;
        }
        return matches;
    }

    renderSuggestion(file: TFile, el: HTMLElement): void {
        const isImage = !['md'].includes(file.extension.toLowerCase());
        el.createDiv({ text: file.basename + (isImage ? `.${file.extension}` : ""), cls: "file-suggestion-title" });
        el.createEl("small", { text: file.path, cls: "wb-suggestion-desc" });
    }

    selectSuggestion(file: TFile, evt: MouseEvent | KeyboardEvent): void {
        const context = this.context;
        if (context) {
            context.editor.replaceRange(file.path, context.start, context.end);
        }
    }
}
