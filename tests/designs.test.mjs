import test from "node:test";
import assert from "node:assert/strict";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url);
const { readLibrary, initialDesign, cardDesign, inlineDesign, storeDesign, deleteDesign,
	applyCardDesign, applyInlineDesign } = await jiti.import("../src/designs.ts");
const { newDraft, newCard, serialize, readDraft } = await jiti.import("../src/builder/model.ts");
const { newInline, inlineContent, readInline } = await jiti.import("../src/builder/inline-model.ts");

test("existing settings and invalid library data fall back to the original defaults", () => {
	for (const settings of [null, { allowScripts: true }, { designs: [null, {}, {kind:"card", colors:[]}],
		defaults: { card: "saved:missing", inline: "foo" } }]) {
		const library = readLibrary(settings);
		assert.deepEqual(library, { designs: [], defaults: { card: "classic", inline: "pill" } });
	}
});

test("grid style cycles colors without retaining or overwriting content", () => {
	const source = newDraft("private");
	source.preset = "cover";
	source.ratio = "16:9";
	source.cards.push({ ...newCard(), title: "private", visual: "image", image: "private.png", color: "#ffaa00", value: "private.md" });
	const design = cardDesign(source);
	assert.ok(!JSON.stringify(design).includes("private"));
	const target = newDraft("Read");
	target.cards.push({ ...newCard(), title: "One", value: "Inbox.md" }, { ...newCard(), title: "Two", value: "Journal.md" });
	applyCardDesign(target, design);
	assert.deepEqual(target.cards.map(c => c.title), ["Read", "One", "Two"]);
	assert.deepEqual(target.cards.map(c => c.value), ["#todo", "Inbox.md", "Journal.md"]);
	assert.deepEqual(target.cards.map(c => c.color), ["#e7e6ff", "#ffaa00", "#e7e6ff"]);
	assert.deepEqual(readDraft(serialize(target)), target);
});

test("saved inline icon, preset and colors leave the action and mobile scheme untouched", () => {
	const design = inlineDesign({ ...newInline("private"), preset: "marker", icon: "star", color: "#fff0cf" });
	assert.ok(!JSON.stringify(design).includes("private"));
	const button = { ...newInline("Calendar"), action: "url", value: "example.org", extra: "calendar://" };
	applyInlineDesign(button, design);
	assert.equal(button.icon, "star");
	assert.equal(button.value, "example.org");
	assert.equal(button.extra, "calendar://");
	assert.deepEqual(readInline(inlineContent(button)), button);
});

test("save, reload, rename, duplicate protection and delete keep defaults independent", () => {
	let library = readLibrary();
	const card = { ...cardDesign(newDraft()), preset: "pop" };
	assert.ok(storeDesign(library, card, " Work "));
	assert.ok(!storeDesign(library, card, "work"));
	assert.ok(!storeDesign(library, card, "  "));
	assert.ok(storeDesign(library, inlineDesign(newInline()), "Work"));
	library.defaults = { card: "saved:Work", inline: "saved:Work" };
	library = readLibrary(JSON.parse(JSON.stringify(library)));
	assert.equal(initialDesign("card", library).preset, "pop");
	assert.ok(storeDesign(library, card, "New", library.designs[0]));
	assert.equal(library.defaults.card, "saved:New");
	deleteDesign(library, library.designs[0]);
	assert.deepEqual(library.defaults, { card: "classic", inline: "saved:Work" });
});

test("malformed saved data cannot inject Markdown or override an action", () => {
	const item = { ...cardDesign(newDraft()), name: "Grid" };
	item.colors[0].action = "js";
	const library = readLibrary({ designs: [item, { ...item, name: "Bad", style: "test\n[card]" }] });
	assert.equal(library.designs.length, 1);
	assert.equal(library.designs[0].colors[0].action, undefined);
	const inline = inlineDesign(newInline());
	assert.equal(storeDesign(library, { ...inline, icon: "a|b" }, "X"), false);
	assert.equal(storeDesign(library, { ...inline, color: "${app}" }, "Y"), false);
});
