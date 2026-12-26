import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, {
	alias: { obsidian: fileURLToPath(new URL("./obsidian.mjs", import.meta.url)) }
});
const { parseCardBlock, parseInline, parsePicture, splitFields } = await jiti.import("../src/syntax.ts");
const { displayText, displayColor, visibleWhen, noteData } = await jiti.import("../src/fields.ts");
const { blockedAction } = await jiti.import("../src/action-policy.ts");
const { handleAction } = await jiti.import("../src/actions.ts");
const { Notice, TFile } = await jiti.import("obsidian");

test("colon ratios keep both dimensions and action values keep their separators", () => {
	const { ratio, cards, columns } = parseCardBlock(
		"[setting]\r\nratio: 16:9\r\ncolumns: 2\r\n[card]\r\ntitle: A [card] B\r\naction: url | https://example.org:8080 | app://"
	);
	assert.equal(ratio, "16 / 9");
	assert.equal(columns, 2);
	assert.deepEqual(cards, [{ title: "A [card] B", action: "url | https://example.org:8080 | app://" }]);
});

test("legacy pipe settings, underscores, percentages and example comments", () => {
	const block = parseCardBlock("[setting]\nRatio | 3:4 // note\nimg_ratio|70% // note\ntitle-size|12px\nstyle|a b");
	assert.equal(block.ratio, "3 / 4");
	assert.equal(block.imageRatio, 70);
	assert.equal(block.titleSize, "12px");
	assert.deepEqual(block.styles, ["a", "b"]);
});

test("invalid layout values cannot produce a broken grid", () => {
	const block = parseCardBlock("[setting]\nratio: 16:0\ncolumns: -1\nimg-ratio: 250\ndesc-size: NaN");
	assert.equal(block.columns, undefined);
	assert.equal(block.ratio, undefined);
	assert.equal(block.descSize, undefined);
	assert.equal(block.imageRatio, 100);
});

test("image-only mode tolerates spaces", () => {
	assert.deepEqual(parsePicture("Photo.jpg | only"), { path: "Photo.jpg", only: true });
	assert.deepEqual(parsePicture("https://example.org/only"), { path: "https://example.org/only", only: false });
});

test("mobile URL scheme and inline colors are independent", () => {
	const url = parseInline("url | Calendar | example.org | calendar:// | white | #333");
	assert.equal(url.mobile, "calendar://");
	assert.equal(url.color, "white");
	assert.equal(url.background, "#333");
	const plain = parseInline("url|Site|example.org|white|red");
	assert.equal(plain.mobile, undefined);
	assert.equal(plain.color, "white");
	assert.equal(parseInline("copy|Label|text||red").background, "red");
});

test("logical OR in scripts and Dataview labels is not a field separator", () => {
	assert.deepEqual(splitFields("js | a || b"), ["js", "a || b"]);
	assert.equal(parseInline("js|Run|a || b|white").value, "a || b");
	assert.equal(parseInline("open|${dv.current().name || 'Untitled'}|Test").value, "Test");
});

test("legacy scripts are inert even with a previously enabled vault and Dataview", async () => {
	const app = { count: 0, plugins: { getPlugin() { throw Error("Unexpected Dataview lookup"); } } };
	for (const allowScripts of [undefined, false, "true", true]) {
		const plugin = { app, settings: { allowScripts } };
		for (const action of ["js|app.count++", "js | Label | app.count++", " JS | app.count++ "]) {
			assert.ok(blockedAction(action));
			await handleAction(plugin, action, "Test.md");
		}
		assert.equal(app.count, 0);
	}
});

test("dynamic display reads only scalar values from the source note", () => {
	const properties = { score: 0, done: false, 상태: "초안", count: 3, other: {x: 1} };
	const app = { metadataCache: { getCache(path) {
		assert.equal(path, "Folder/Note.v2.md");
		return { frontmatter: properties };
	} } };
	const note = noteData(app, "Folder/Note.v2.md");
	assert.equal(displayText("${file.name} · ${dv.current().file.path}", note), "Note.v2 · Folder/Note.v2.md");
	assert.equal(displayText("${dv.current().file.name} ${prop.상태} ${dv.current().score}", note), "Note.v2 초안 0");
	assert.equal(displayText('${dv.current().done ? "완료" : "진행중"}', note), "진행중");
	assert.equal(displayText("${prop.count ? 'yes' : 'no'}", note), "yes");
	assert.equal(visibleWhen("${!dv.current().done}", note), true);
	assert.equal(visibleWhen("${prop.done}", note), false);
	assert.equal(visibleWhen("${prop.missing}", note), false);
	assert.equal(visibleWhen("false", note), false);
	assert.equal(visibleWhen("true", note), true);
	assert.equal(displayColor('${prop.done ? "#00b894" : "#636e72"}', note), "#636e72");
	properties.done = true;
	assert.equal(visibleWhen("${dv.current().done}", note), true);
	assert.equal(displayColor('${prop.done ? "#00b894" : "#636e72"}', note), "#00b894");
});

test("unsupported input is inert and field results are never parsed twice", () => {
	const properties = Object.create({ inherited: "hidden" });
	Object.assign(properties, { list: [12], nested: { score: 4 }, indirect: "${file.name}", paint: "url(https://example.org)" });
	Object.defineProperty(properties, "getter", { get() { throw Error("getter was called"); } });
	const note = { path: "A.md", properties };
	for (const input of ["${++app.count}", "${dv.pages()}", "${prop.list}", "${prop.inherited}", "${prop.getter}",
		"${dv.current().nested.score}", "${prop.constructor}", "${prop.__proto__}", "${prop.indirect ? run() : 0}"]) {
		assert.equal(displayText(input, note), input);
		assert.equal(visibleWhen(input, note), false);
	}
	assert.equal(displayText("${prop.indirect}", note), "${file.name}");
	assert.equal(displayColor("${prop.paint}", note), "");
});

test("only an exact open-source-note target is supported in actions", async () => {
	const calls = [];
	const app = {
		commands: { executeCommandById: (...args) => calls.push(args) },
		workspace: { openLinkText: (...args) => calls.push(args) }
	};
	const plugin = { app, settings: { allowScripts: true } };
	for (const action of ["${prop.type} | x", "command | ${prop.cmd}", "url | https://example.org/${file.path}",
		"open | ${prop.path}", "open | ${file.path} | other", "toggle | ${prop.done}"]) {
		assert.ok(blockedAction(action));
		await handleAction(plugin, action, "A.md");
	}
	assert.deepEqual(calls, []);
	for (const target of ["${file.path}", "${dv.current().file.path}"]) {
		await handleAction(plugin, "open | " + target, "Folder/Note.md");
	}
	assert.deepEqual(calls, Array(2).fill(["Folder/Note.md", "Folder/Note.md", true]));
});

test("open uses the button's source path and supports legacy labelled cards", async () => {
	let opened;
	const app = { workspace: { openLinkText: (...args) => { opened = args; } } };
	await handleAction({ app, settings: {} }, "open | label | Target#Heading", "Folder/Note.md");
	assert.deepEqual(opened, ["Target#Heading", "Folder/Note.md", true]);
});

test("toggle awaits writing to the source note and never falls back to a different active file", async () => {
	const properties = { done: false };
	const file = new TFile("Note.md");
	const app = {
		vault: { getAbstractFileByPath: path => path === file.path ? file : null },
		fileManager: { processFrontMatter: async (target, update) => {
			assert.equal(target, file);
			await new Promise(resolve => setTimeout(resolve, 5));
			update(properties);
		} }
	};
	const plugin = { app, settings: {} };
	await handleAction(plugin, "toggle|done", file.path);
	assert.equal(properties.done, true);
	await handleAction(plugin, "toggle|done", "missing.md");
	assert.equal(properties.done, true);
	assert.match(Notice.messages.at(-1), /파일/);
});

test("search reports a missing core plugin instead of throwing", async () => {
	await handleAction({ app: {}, settings: {} }, "search|#todo", "Note.md");
	assert.match(Notice.messages.at(-1), /검색/);
});

const { inlineRanges } = await jiti.import("../src/live-preview.ts");

test("Live Preview leaves both backticks to Obsidian even in a scrolled viewport", () => {
	const text = "한글 `[!copy|첫째|text!]`";
	const [range] = inlineRanges(text, 50, []);
	assert.equal(text.slice(range.from - 50, range.to - 50), "[!copy|첫째|text!]");
	assert.equal(range.content, "copy|첫째|text");
});

test("overlapping selections and secondary cursors reveal the original Markdown", () => {
	const text = "`[!copy|a!]` `[!copy|b!]` `[!copy|c!]`";
	const ranges = [...inlineRanges(text, 0, [{ from: 0, to: 4 }, { from: 16, to: 16 }])];
	assert.deepEqual(ranges.map(button => button.content), ["copy|c"]);
});
