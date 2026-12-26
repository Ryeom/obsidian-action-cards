import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, {
	alias: { obsidian: fileURLToPath(new URL("./obsidian.mjs", import.meta.url)) }
});
const { newDraft, newCard, serialize, readDraft, validate, markdown } = await jiti.import("../src/builder/model.ts");
const { parseCardBlock } = await jiti.import("../src/syntax.ts");
const { prepareEdit } = await jiti.import("../src/builder/editor.ts");
const { presets, columnCount, fixedLayout } = await jiti.import("../src/presets.ts");

test("presets round-trip without changing actions, colors or manual layout choices", () => {
	const draft = { ...newDraft("Today"), horizontal: true, imageRatio: 35, columns: 2, style: "project" };
	const original = serialize(draft);
	assert.doesNotMatch(original, /^preset:/m);
	for (const preset of presets) {
		const source = serialize({ ...draft, preset });
		assert.equal(parseCardBlock(source).preset, preset);
		const reopened = readDraft(source);
		assert.deepEqual(reopened, { ...draft, preset });
		assert.equal(serialize({ ...reopened, preset: "classic" }), original);
	}
});

test("unknown presets fall back to classic without silently rewriting the block", () => {
	const source = serialize({ ...newDraft("Today"), preset: "cover" }).replace("preset: cover", "preset: future");
	assert.equal(parseCardBlock(source).preset, "classic");
	assert.equal(readDraft(source), undefined);
});

test("list defaults to one column and respects an explicit column count", () => {
	assert.deepEqual(presets.filter(fixedLayout), ["launcher", "list", "cover"]);
	for (const preset of presets) {
		assert.equal(columnCount(preset, 6), preset === "list" ? 1 : 6);
		assert.equal(columnCount(preset, 6, undefined, true), preset === "list" ? 1 : 3);
		assert.equal(columnCount(preset, 6, 2, true), 2);
		assert.equal(columnCount(preset, 0), 1);
	}
});

test("auto columns and visual settings survive reopening a grid", () => {
	const draft = newDraft("오늘 할 일");
	draft.horizontal = true;
	draft.style = "project";
	draft.imageRatio = 35;
	draft.cards.push({ ...newCard(), title: "A: B", visual: "image", image: "Images/cover.jpg", only: true,
		action: "url", value: "https://example.org/path", extra: "calendar://" });
	const source = serialize(draft);
	const parsed = parseCardBlock(source);
	assert.equal(parsed.autoColumns, true);
	assert.equal(parsed.cards[1].picture, "Images/cover.jpg | only");
	assert.equal(parsed.cards[1].action, "url | https://example.org/path | calendar://");
	assert.deepEqual(readDraft(source), draft);
	const fixed = serialize({ ...draft, columns: 1 });
	assert.equal(readDraft(fixed).columns, 1);
});

test("every builder action can be edited without changing Markdown", () => {
	for (const [action, value, extra] of [
		["open", "Folder/Note.md", ""], ["command", "graph:open", ""],
		["url", "example.org", "example://"], ["search", "tag:#todo", ""],
		["create", "Templates/Daily.md", '{"tags":["a","b"]}'], ["copy", "[card]: data", ""],
		["toggle", "done", "Tasks.md"], ["none", "", ""]
	]) {
		const card = { ...newCard(), visual: "none", title: action, action, value, extra };
		assert.equal(validate(card), undefined);
		const text = serialize({ ...newDraft(), cards: [card] });
		assert.equal(serialize(readDraft(text)), text);
	}
});

test("unsafe or incomplete inputs give a specific problem", () => {
	const card = newDraft("Test").cards[0];
	for (const [patch, issue] of [
		[{ title: " " }, "title"], [{ visual: "image" }, "image"], [{ value: "" }, "value"],
		[{ value: "one | two" }, "separator"], [{ desc: "foo\n[card]" }, "separator"],
		[{ value: "${app.test}" }, "expression"], [{ action: "url", value: "javascript:x" }, "url"],
		[{ action: "url", value: "https://example.org", extra: "data:abc" }, "scheme"],
		[{ action: "create", extra: "{bad}" }, "json"]
	]) assert.equal(validate({ ...card, ...patch }), issue);
});

test("manual properties and scripts are never silently removed", () => {
	const source = serialize(newDraft("Example"));
	for (const line of ["if: false", "// a note", "title-size: 20", "action: js | app.run()"]) {
		assert.equal(readDraft(source + "\n" + line), undefined);
	}
});

function editorAt(value, line, ch = 0) {
	const lines = () => value.split("\n");
	const offset = pos => lines().slice(0, pos.line).reduce((total, text) => total + text.length + 1, 0) + pos.ch;
	return {
		getCursor: () => ({ line, ch }), getValue: () => value, getLine: i => lines()[i],
		lineCount: () => lines().length, getSelection: () => "", posToOffset: offset,
		getRange: (from, to) => value.slice(offset(from), offset(to)),
		replaceRange: (text, from, to) => { value = value.slice(0, offset(from)) + text + value.slice(offset(to)); },
		setCursor: pos => { line = pos.line; ch = pos.ch; }
	};
}

test("inserting into a line and editing again preserves the surrounding note", () => {
	const editor = editorAt("BeforeAfter", 0, 6);
	const insert = prepareEdit(editor);
	insert.draft.cards[0].title = "New";
	assert.ok(insert.apply());
	assert.equal(editor.getValue(), "Before\n" + markdown(insert.draft) + "\nAfter");
	editor.setCursor({ line: 4, ch: 1 });
	const edit = prepareEdit(editor);
	assert.ok(edit.editing);
	edit.draft.cards[0].title = "Updated";
	assert.ok(edit.apply());
	assert.equal(editor.getValue(), "Before\n" + markdown(edit.draft) + "\nAfter");
});

test("the builder protects YAML, other code blocks and concurrent changes", () => {
	assert.equal(prepareEdit(editorAt("---\na: true\n---\nText", 1)), undefined);
	assert.equal(prepareEdit(editorAt("```js\nconst a = 0;\n```", 1)), undefined);
	const editor = editorAt("Before", 0);
	const edit = prepareEdit(editor);
	editor.replaceRange("After", { line: 0, ch: 0 }, { line: 0, ch: 6 });
	assert.equal(edit.apply(), false);
	assert.equal(editor.getValue(), "After");
});
