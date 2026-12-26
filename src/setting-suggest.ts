import { inSection, settingKeys } from "./editor-context";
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
        const query = line.trim().toLowerCase();
        if (cursor.ch !== line.length || !this.allSettings.some(item => item.label.includes(query)) ||
            !inSection(editor, cursor.line, "setting")) return null;
        return { start: { line: cursor.line, ch: line.length - line.trimStart().length }, end: cursor, query };
    }

    getSuggestions({ query, editor, start }: EditorSuggestContext): SettingKeyword[] {
        const used = settingKeys(editor, start.line);
        return this.allSettings.filter(item => !used.has(item.label) && item.label.includes(query));
    }

    renderSuggestion(item: SettingKeyword, el: HTMLElement): void {
        renderKeyword(el, item);
    }

    selectSuggestion(item: SettingKeyword, evt: MouseEvent | KeyboardEvent): void {
        const context = this.context;
        if (context) {
            context.editor.replaceRange(item.value, context.start, context.end);
            context.editor.setCursor({ line: context.start.line, ch: context.start.ch + item.value.length });
        }
    }
}
