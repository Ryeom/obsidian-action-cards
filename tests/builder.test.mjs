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

const { inlinePresets, parseInline } = await jiti.import("../src/syntax.ts");
const { inlineContent, newInline, prepareInlineEdit, readInline, validateInline } =
	await jiti.import("../src/builder/inline-model.ts");

test("every inline preset keeps color, icon, action and optional fields on re-edit", () => {
	for (const preset of inlinePresets) {
		for (const [action, value, extra] of [
			["open", "One note.md", ""], ["command", "graph:open", ""],
			["url", "example.com", "calendar://"], ["search", "#todo", ""],
			["create", "Template.md", '{"tags":["today"]}'], ["copy", "preset=marker", ""],
			["toggle", "done", "Target.md"]
		]) {
			const draft = { ...newInline("Test"), preset, action, value, extra,
				color: "#222222", textColor: "#ffffff", icon: "calendar" };
			assert.equal(validateInline(draft), undefined);
			const source = inlineContent(draft);
			assert.deepEqual(readInline(source), draft);
			const parsed = parseInline(source);
			assert.equal(parsed.mobile ?? parsed.extra ?? "", extra);
			assert.equal(parsed.preset, preset);
			assert.equal(parsed.value, value);
		}
	}
});

test("legacy label shorthand, mobile URLs and blank color slots remain editable", () => {
	assert.equal(readInline("copy | Hello").value, "Hello");
	assert.equal(readInline("url|Calendar|example.org|calendar://|white|#333").extra, "calendar://");
	assert.equal(inlineContent(readInline("copy|Label|text||red")), "copy|Label|text||red");
	assert.equal(readInline("copy|Label|value|icon=none").icon, "none");
	assert.equal(parseInline("search|Find|#todo|preset=unknown").preset, "classic");
});

test("inline editor preserves the sentence and only updates the chosen button", () => {
	const editor = editorAt("A Find me here. `[!copy|B|B!]`", 0, 1);
	const cursor = editor.getCursor;
	editor.getCursor = side => side === "to" ? { line: 0, ch: 10 } : cursor();
	const insert = prepareInlineEdit(editor);
	assert.equal(insert.draft.title, "Find me");
	assert.ok(insert.apply());
	assert.equal(editor.getValue(), "A `[!search|Find me|Find me|preset=pill!]` here. `[!copy|B|B!]`");
	editor.getCursor = cursor;
	editor.setCursor({ line: 0, ch: 7 });
	const edit = prepareInlineEdit(editor);
	assert.equal(edit.editing, true);
	edit.draft.preset = "key";
	assert.ok(edit.apply());
	assert.equal(editor.getValue(), "A `[!search|Find me|Find me|preset=key!]` here. `[!copy|B|B!]`");
});

test("inline builder protects other code, manual scripts and unknown options", () => {
	for (const text of ["`code`", "`[!js|Run|run()!]`", "`[!open|${app.test}|Home!]`",
		"`[!copy|A|B|preset=future!]`", "`[!copy|A|B|red|white|unknown!]`"]) {
		assert.equal(prepareInlineEdit(editorAt(text, 0, 2)), undefined);
	}
	assert.equal(prepareInlineEdit(editorAt("---\ntitle: Draft\n---\nHello", 1)), undefined);
	assert.equal(prepareInlineEdit(editorAt("```ts\nhello\n```", 1)), undefined);
	const editor = editorAt("Hello", 0, 3);
	const edit = prepareInlineEdit(editor);
	edit.draft.title = "Find";
	editor.setCursor({ line: 0, ch: 0 });
	editor.replaceRange("Changed", editor.getCursor(), editor.getCursor());
	assert.equal(edit.apply(), false);
});

test("inline validation rejects syntax delimiters and expressions", () => {
	const draft = newInline("Search");
	for (const patch of [{ title: "A|B" }, { value: "a`b" }, { title: "${app.test}" },
		{ action: "toggle", extra: "a|b" }, { action: "url", value: "javascript:alert(1)" }]) {
		assert.ok(validateInline({ ...draft, ...patch }));
	}
});

test("builders round-trip display fields and restrict dynamic action arguments", () => {
	const draft = newDraft("${file.name}");
	const card = draft.cards[0];
	card.desc = '${prop.완료 ? "완료" : "진행 중"}';
	card.action = "open";
	card.value = "${file.path}";
	assert.equal(validate(card), undefined);
	assert.deepEqual(readDraft(serialize(draft)), draft);
	const inline = newInline("${dv.current().file.name}");
	inline.action = "open";
	inline.value = "${dv.current().file.path}";
	assert.equal(validateInline(inline), undefined);
	assert.deepEqual(readInline(inlineContent(inline)), inline);
	for (const title of ["${run()}", "${prop.a.b}", "${!prop.constructor}", "${prop.done", "${unknown${file.name}}"]) {
		assert.equal(validate({ ...card, title }), "expression");
		assert.equal(readInline(inlineContent({ ...inline, title })), undefined);
	}
	assert.equal(validate({ ...card, action: "command" }), "expression");
	assert.equal(validateInline({ ...inline, value: "${prop.target}" }), "expression");
	assert.equal(readDraft(serialize({ ...draft, cards: [{ ...card, desc: "${run()}" }] })), undefined);
});
