import { inSection } from "./editor-context";
import { strings } from "./i18n";
import { renderKeyword } from "./suggestion";
import {
    App, TFile,
    Editor, EditorPosition, EditorSuggest, EditorSuggestContext, EditorSuggestTriggerInfo,
} from 'obsidian';

interface ActionKeyword {
    label: string;
    value: string;
    desc: string;
    icon: string;
}

export default class ActionSuggest extends EditorSuggest<ActionKeyword> {
    private actionList: ActionKeyword[] = [
        { label: "url", value: "url | ", desc: strings.suggest.url, icon: "external-link" },
        { label: "create", value: "create | ", desc: strings.suggest.create, icon: "plus-square" },
        { label: "open", value: "open | ", desc: strings.suggest.open, icon: "file-text" },
        { label: "copy", value: "copy | ", desc: strings.suggest.copy, icon: "copy" },
        { label: "command", value: "command | ", desc: strings.suggest.command, icon: "terminal" },
        { label: "search", value: "search | ", desc: strings.suggest.search, icon: "search" },
        { label: "toggle", value: "toggle | ", desc: strings.suggest.toggle, icon: "toggle-left" }
    ];

    constructor(app: App) { super(app); }

    onTrigger(cursor: EditorPosition, editor: Editor, file: TFile | null): EditorSuggestTriggerInfo | null {
        const line = editor.getLine(cursor.line);
        const sub = line.substring(0, cursor.ch);
        const match = /^\s*action\s*[:|]\s*$/.test(sub);

        if (match && inSection(editor, cursor.line, "card")) {
            return {
                start: { line: cursor.line, ch: sub.length },
                end: cursor,
                query: ""
            };
        }
        return null;
    }

    getSuggestions(context: EditorSuggestContext): ActionKeyword[] {
        return this.actionList;
    }

    renderSuggestion(item: ActionKeyword, el: HTMLElement): void {
        renderKeyword(el, item);
    }

    selectSuggestion(item: ActionKeyword, evt: MouseEvent | KeyboardEvent): void {
        const context = this.context;
        if (context) {
            context.editor.replaceRange(item.value, context.start, context.end);
        }
    }
}
