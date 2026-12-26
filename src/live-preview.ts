import { editorInfoField, editorLivePreviewField } from "obsidian";
import { syntaxTree } from "@codemirror/language";
import { Decoration, EditorView, ViewPlugin, ViewUpdate } from "@codemirror/view";
import { isInlineAction } from "./action-policy";
import { InlineButtonWidget } from "./inline-button";
import type WithButtonsPlugin from "./main";

// Keep both backticks outside the replacement. Obsidian hides them independently.
export function* inlineRanges(text: string, offset: number, selections: readonly {from: number; to: number}[]) {
	for (const match of text.matchAll(/`\[!([^`\n]+?)!\]`/g)) {
		const start = offset + match.index;
		const end = start + match[0].length;
		if (!match[1] || !isInlineAction(match[1]) || selections.some(range => range.from <= end && range.to >= start)) continue;
		yield { from: start + 1, to: end - 1, content: match[1] };
	}
}

export function livePreview(plugin: WithButtonsPlugin) {
	function build(view: EditorView) {
		const { state } = view;
		if (!state.field(editorLivePreviewField, false)) return Decoration.none;
		const path = state.field(editorInfoField, false)?.file?.path ?? "";
		const tree = syntaxTree(state);
		const ranges = [];
		for (const { from, to } of view.visibleRanges) {
			const text = state.sliceDoc(from, to);
			for (const button of inlineRanges(text, from, state.selection.ranges)) {
				const node = tree.resolveInner(button.from, 1);
				if (!node.name.includes("inline-code") || node.from !== button.from || node.to !== button.to) continue;
				const widget = new InlineButtonWidget(button.content, plugin, path);
				ranges.push(Decoration.replace({ widget }).range(button.from, button.to));
			}
		}
		return Decoration.set(ranges, true);
	}

	return ViewPlugin.fromClass(class {
		decorations: ReturnType<typeof build>;
		constructor(view: EditorView) { this.decorations = build(view); }
		update(update: ViewUpdate) {
			if (update.docChanged || update.viewportChanged || update.selectionSet ||
				update.startState.field(editorLivePreviewField, false) !== update.state.field(editorLivePreviewField, false) ||
				syntaxTree(update.startState) !== syntaxTree(update.state)) {
				this.decorations = build(update.view);
			}
		}
	}, { decorations: v => v.decorations });
}
