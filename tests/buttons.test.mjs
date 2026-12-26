import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, {
	alias: { obsidian: fileURLToPath(new URL("./obsidian.mjs", import.meta.url)) }
});
const { parseCardBlock, parseInline, parsePicture, splitFields } = await jiti.import("../src/syntax.ts");
const { resolveDynamicText } = await jiti.import("../src/scripts.ts");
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

test("scripts and dynamic text require a literal true opt-in", async () => {
	const app = { count: 0, plugins: { getPlugin: () => ({ api: {} }) } };
	const expr = "${++app.count}";
	for (const allowScripts of [undefined, false, "true"]) {
		const plugin = { app, settings: { allowScripts } };
		await handleAction(plugin, "js|app.count++", "Test.md");
		assert.equal(resolveDynamicText(plugin, expr, "Test.md"), expr);
		assert.equal(app.count, 0);
	}
});

test("opted-in actions and dv.current use the source note", async () => {
	const api = { page: path => ({ path }) };
	const plugin = { settings: { allowScripts: true }, app: { plugins: { getPlugin: () => ({ api }) } } };
	await handleAction(plugin, "js | Run | app.check = app.check || 123", "Source.md");
	assert.equal(plugin.app.check, 123);
	assert.equal(resolveDynamicText(plugin, "${dv.current().path}", "Source.md"), "Source.md");
	assert.equal(api.current, undefined);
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
