import type { Plugin } from "obsidian";

const className = "ac-fit-dataview";

// A class per window keeps this independent of Dataview's render cycle.
export function registerNoteLayout(plugin: Plugin, initial: boolean) {
	const workspace = plugin.app.workspace;
	const documents = new Set<Document>([workspace.containerEl.ownerDocument]);
	workspace.iterateAllLeaves(leaf => { documents.add(leaf.getContainer().doc); });

	let enabled = initial;
	function update(value: boolean) {
		enabled = value;
		for (const doc of documents) doc.body.classList.toggle(className, value);
	}

	plugin.registerEvent(workspace.on("window-open", (_, win) => {
		documents.add(win.document);
		win.document.body.classList.toggle(className, enabled);
	}));
	plugin.registerEvent(workspace.on("window-close", (_, win) => {
		documents.delete(win.document);
	}));
	plugin.register(() => {
		update(false);
		documents.clear();
	});
	update(initial);
	return update;
}
