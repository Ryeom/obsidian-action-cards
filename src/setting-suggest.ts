import { strings } from "./i18n";
import { renderKeyword } from "./suggestion";
import {
    App, TFile,
    Editor, EditorPosition, EditorSuggest, EditorSuggestContext, EditorSuggestTriggerInfo,
} from 'obsidian';

interface SettingKeyword {
    label: string;
    value: string;
    desc: string;
    icon: string;
}

export default class SettingSuggest extends EditorSuggest<SettingKeyword> {
    private allSettings: SettingKeyword[] = [
        { label: "preset", value: "preset: ", desc: strings.suggest.preset, icon: "layout-grid" },
        { label: "direction", value: "direction: ", desc: strings.suggest.direction, icon: "arrow-up-right" },
        { label: "ratio", value: "ratio: ", desc: strings.suggest.ratio, icon: "maximize" },
        { label: "img-ratio", value: "img-ratio: ", desc: strings.suggest.imgRatio, icon: "image" },
        { label: "title-size", value: "title-size: ", desc: strings.suggest.titleSize, icon: "type" },
        { label: "desc-size", value: "desc-size: ", desc: strings.suggest.descSize, icon: "align-left" },
        { label: "columns", value: "columns: ", desc: strings.suggest.columns, icon: "columns-3" },
        { label: "style", value: "style: ", desc: strings.suggest.style, icon: "palette" }
    ];

    constructor(app: App) { super(app); }

    onTrigger(cursor: EditorPosition, editor: Editor, file: TFile | null): EditorSuggestTriggerInfo | null {
        const line = editor.getLine(cursor.line);

        if (/[:|]/.test(line)) return null;

        let isInsideSetting = false;
        for (let i = cursor.line - 1; i >= 0; i--) {
            const l = editor.getLine(i);
            if (l.includes("```card-buttons")) {
                break;
            }
            if (/^\s*(?:```|~~~)/.test(l)) return null;
            if (l.trim() === "[setting]") isInsideSetting = true;
            if (l.includes("[card]")) {
                isInsideSetting = false;
                break;
            }
        }
        if (isInsideSetting) {
            return {
                start: { line: cursor.line, ch: 0 },
                end: { line: cursor.line, ch: line.length },
                query: line.trim()
            };
        }
        return null;
    }

    getSuggestions(context: EditorSuggestContext): SettingKeyword[] {
        const { query, editor, start } = context;
        let blockText = "";
        for (let i = start.line; i >= 0; i--) {
            const l = editor.getLine(i);
            blockText = l + "\n" + blockText;
            if (l.includes("```card-buttons")) break;
        }
        for (let i = start.line + 1; i < editor.lineCount(); i++) {
            const l = editor.getLine(i);
            if (l.includes("```")) break;
            blockText += l + "\n";
        }

        const available = this.allSettings.filter(setting => {
            const regex = new RegExp(`^${setting.label}\\s*:`, "m");
            return !regex.test(blockText);
        });

        if (!query) return available;
        return available.filter(s => s.label.toLowerCase().includes(query.toLowerCase()));
    }

    renderSuggestion(item: SettingKeyword, el: HTMLElement): void {
        renderKeyword(el, item);
    }

    selectSuggestion(item: SettingKeyword, evt: MouseEvent | KeyboardEvent): void {
        const context = this.context;
        if (context) {
            context.editor.replaceRange(item.value, { line: context.start.line, ch: 0 }, { line: context.start.line, ch: context.editor.getLine(context.start.line).length });
            context.editor.setCursor({ line: context.start.line, ch: item.value.length });
        }
    }
}