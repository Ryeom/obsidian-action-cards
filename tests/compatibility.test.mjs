import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, {
	alias: { obsidian: fileURLToPath(new URL("./obsidian.mjs", import.meta.url)) }
});
const { strings } = await jiti.import("../src/i18n/index.ts");
const { sourceNote, noteData, displayText } = await jiti.import("../src/fields.ts");
const { handleAction } = await jiti.import("../src/actions.ts");
const { Notice, TFile, Platform } = await jiti.import("obsidian");
const { inlineRanges } = await jiti.import("../src/live-preview.ts");
const { SettingsStore, styleChange } = await jiti.import("../src/settings-store.ts");
const { registerNoteLayout } = await jiti.import("../src/note-layout.ts");
const { default: ActionSuggest } = await jiti.import("../src/action-suggest.ts");
const { default: FileSuggest } = await jiti.import("../src/file-suggest.ts");
const { default: SettingSuggest } = await jiti.import("../src/setting-suggest.ts");

test("Dataview layout is opt-in and survives unrelated settings changes", async () => {
	for (const raw of [null, {}, { fitDataview: "true" }, { fitDataview: false }]) {
		assert.equal(new SettingsStore(raw, async () => {}).current.fitDataview, false);
	}
	let persisted;
	const store = new SettingsStore(null, async next => { persisted = next; });
	await store.save(() => ({ fitDataview: true }));
	await store.save(() => ({ customStyles: { personal: "css" } }));
	assert.equal(new SettingsStore(persisted, async () => {}).current.fitDataview, true);
});

test("note width follows the setting in existing and new windows and resets on unload", () => {
	const makeDoc = () => {
		const classes = new Set(["theme-dark"]);
		return { classes, body: { classList: { toggle(key, enabled) {
			if (enabled) classes.add(key);
			else classes.delete(key);
		} } } };
	};
	const main = makeDoc(), popout = makeDoc(), extra = makeDoc();
	const listeners = new Map();
	const workspace = {
		containerEl: { ownerDocument: main },
		iterateAllLeaves: visit => visit({ getContainer: () => ({ doc: popout }) }),
		on: (name, fn) => listeners.set(name, fn)
	};
	let unload;
	const update = registerNoteLayout({
		app: { workspace }, registerEvent() {}, register(fn) { unload = fn; }
	}, false);
	const enabled = doc => doc.classes.has("ac-fit-dataview");
	assert.equal(enabled(main), false);
	update(true);
	listeners.get("window-open")({}, { document: extra });
	assert.ok([main, popout, extra].every(enabled));
	update(false);
	assert.ok(![main, popout, extra].some(enabled));
	listeners.get("window-close")({}, { document: extra });
	update(true);
	assert.equal(enabled(extra), false);
	unload();
	for (const doc of [main, popout, extra]) assert.deepEqual([...doc.classes], ["theme-dark"]);
});

test("settings refresh uses the legacy renderer before 1.13 and update from 1.13", async t => {
	const { api } = await jiti.import("obsidian");
	const { WithButtonsSettingTab } = await jiti.import("../src/settings.ts");
	const current = api.version;
	t.after(() => { api.version = current; });
	const tab = new WithButtonsSettingTab({}, {});
	const calls = [];
	tab.containerEl = { isConnected: true, empty: () => calls.push("legacy") };
	tab.getSettingDefinitions = () => [];
	api.version = "1.5.7";
	tab.refresh();
	tab.containerEl.isConnected = false;
	tab.refresh();
	api.version = "1.13.0";
	tab.update = () => calls.push("update");
	tab.refresh();
	assert.deepEqual(calls, ["legacy", "update"]);
});

test("changing inline presets and unloading remove only the button's colors", async () => {
	const { drawInline, InlineButtonChild } = await jiti.import("../src/inline-button.ts");
	const style = {
		fontSize: "14px",
		removeProperty(key) { delete this[key === "background-color" ? "backgroundColor" : key]; }
	};
	const el = {
		style, dataset: {}, empty() {}, addClass() {}, createSpan() {},
		setCssStyles: values => Object.assign(style, values),
		setCssProps: values => Object.assign(style, values),
		removeClass() {}, hasClass: () => false, removeAttribute() {}, setText() {}
	};
	const button = { label: "test", icon: "none", color: "black", background: "gold" };
	drawInline(el, { ...button, preset: "marker" });
	assert.equal(style["--ac-highlight"], "gold");
	assert.equal(style.backgroundColor, undefined);
	drawInline(el, { ...button, preset: "pill" });
	assert.equal(style["--ac-highlight"], undefined);
	assert.equal(style.backgroundColor, "gold");
	InlineButtonChild.prototype.onunload.call({ containerEl: el, plugin: { renderers: new Set() } });
	assert.equal(style.backgroundColor, undefined);
	assert.equal(style.color, undefined);
	assert.equal(style.fontSize, "14px");
});

function context(text) {
	const [before, after = ""] = text.split("¦");
	const lines = (before + after).split("\n");
	const cursor = { line: before.split("\n").length - 1, ch: before.split("\n").at(-1).length };
	const editor = {
		getLine: i => lines[i], getCursor: () => cursor, lineCount: () => lines.length,
		getValue: () => before + after, posToOffset: () => before.length
	};
	return { editor, cursor };
}
function trigger(suggest, text) {
	const { editor, cursor } = context(text);
	const result = suggest.onTrigger(cursor, editor, null);
	return result && { ...result, editor };
}

const grid = "```card-buttons\n[setting]\n";
const card = grid + "[card]\n";
test("autocomplete ignores prose, frontmatter, and unrelated code blocks", () => {
	const actions = new ActionSuggest({});
	const files = new FileSuggest({});
	const settings = new SettingSuggest({});
	for (const prefix of ["", "---\n", "```yaml\n", "~~~js\n", "```card-buttons\n```\n"]) {
		assert.equal(trigger(actions, prefix + "[card]\naction: "), null);
		assert.equal(trigger(files, prefix + "[card]\naction: open | "), null);
		assert.equal(trigger(settings, prefix + "[setting]\ncol"), null);
	}
	assert.equal(trigger(files, "Please open | Home"), null);
	assert.equal(trigger(actions, "````markdown\n" + card + "action: "), null);
	assert.equal(trigger(actions, card + "reaction: "), null);
	assert.equal(trigger(actions, grid + "action: "), null);
	assert.equal(trigger(settings, card + "col"), null);
	assert.equal(trigger(files, "```text\n`[!open|Label|T"), null);
	assert.equal(trigger(files, "---\nkey: `[!open|Label|T¦\n---\n"), null);
	assert.ok(trigger(actions, card + " action: "));
	assert.equal(trigger(files, card + "action | create | Temp").query, "Temp");
	assert.equal(trigger(files, "See `[!open|Label|Projects/H").query, "Projects/H");
	assert.equal(trigger(files, card + "picture: Images/").query, "Images/");
	const keys = settings.getSuggestions(trigger(settings, grid + "  IMG_RATIO | 50\ncoLumns: 3\n  "));
	assert.equal(keys.some(item => ["columns", "img-ratio"].includes(item.label)), false);
	assert.ok(keys.some(item => item.label === "preset"));
});

test("file suggestions stop after a page of matches and still find specific notes", () => {
	let count = 0;
	const vault = {
		*getMarkdownFiles() {
			for (let i = 0; i < 20000; i++) { count++; yield new TFile("Folder/" + i + ".md"); }
		},
		getFiles: () => [new TFile("Folder/A.AVIF"), new TFile("Folder/B.md")]
	};
	const files = new FileSuggest({ vault });
	assert.equal(files.getSuggestions(trigger(files, card + "action: open | ")).length, 100);
	assert.equal(count, 100);
	assert.equal(files.getSuggestions(trigger(files, card + "action: open | folder/19999"))[0].path, "Folder/19999.md");
	assert.deepEqual(files.getSuggestions(trigger(files, card + "picture: ")).map(f => f.path), ["Folder/A.AVIF"]);
});

test("unrelated inline code is preserved and legacy script buttons remain identifiable", () => {
	const text = "`[!other|text|data!]` `[!sample!]` `[!open|Note!]` `[!js|Old|run()!]`";
	assert.deepEqual([...inlineRanges(text, 0, [])].map(r => r.content), ["open|Note", "js|Old|run()"]);
});

test("renames and folder moves follow the source, even when the old path is reused", async () => {
	const file = new TFile("Draft.md");
	const properties = { done: false };
	const app = {
		vault: { getAbstractFileByPath: path => path === file.path ? file : new TFile(path) },
		metadataCache: { getCache: path => path === file.path ? { frontmatter: properties } : undefined },
		fileManager: { processFrontMatter: async (target, change) => { assert.equal(target, file); change(properties); } }
	};
	const source = sourceNote(app, file.path);
	file.path = "Archive/Final.md";
	await handleAction({ app }, "toggle | done", source.path);
	assert.equal(displayText("${file.name} ${prop.done}", noteData(app, source.path)), "Final true");
});

test("unavailable command and search APIs produce a notice", async () => {
	const plugin = { app: { commands: {}, internalPlugins: {} } };
	await handleAction(plugin, "command | graph:open", "Home.md");
	assert.equal(Notice.messages.at(-1), strings.notice.command("graph:open"));
	await handleAction(plugin, "search | test", "Home.md");
	assert.equal(Notice.messages.at(-1), strings.notice.search);
});

test("mobile fallback is cancelled when the app hides or a different link opens", async () => {
	const doc = new EventTarget();
	const launched = [];
	const win = {
		location: {}, open: url => launched.push(url),
		setTimeout: callback => { win.timer = callback; return 1; },
		clearTimeout: () => { win.timer = null; }
	};
	globalThis.activeDocument = doc;
	globalThis.window = win;
	Platform.isMobile = true;
	try {
		const plugin = { app: {} };
		const mobile = () => handleAction(plugin, "url | example.org | calendar://", "");
		await mobile();
		assert.equal(win.location.href, "calendar://");
		doc.hidden = true;
		doc.dispatchEvent(new Event("visibilitychange"));
		assert.equal(win.timer, null);
		doc.hidden = false;
		await mobile();
		await handleAction(plugin, "url | other.example.org", "");
		assert.equal(win.timer, null);
		await mobile();
		win.timer();
		assert.equal(plugin.cancelFallback, undefined);
		assert.deepEqual(launched, ["https://other.example.org", "https://example.org"]);
	} finally {
		delete globalThis.activeDocument;
		delete globalThis.window;
		Platform.isMobile = false;
	}
});

test("overlapping writes use the latest successful state, including after a rejected write", async () => {
	const snapshots = [];
	const store = new SettingsStore({ palettes: [], customStyles: { kept: "a", broken: null } }, async next => {
		await new Promise(resolve => setTimeout(resolve, 2));
		snapshots.push(next);
		if (snapshots.length === 2) throw Error("disk full");
	});
	const one = store.save(s => ({ defaults: { ...s.defaults, card: "cover" } }));
	const two = store.save(() => ({ palettes: { invalid: "should not persist" } }));
	const three = store.save(s => ({ defaults: { ...s.defaults, inline: "key" } }));
	assert.equal(store.current.defaults.card, "classic");
	await Promise.all([one, assert.rejects(two, /disk full/), three]);
	assert.deepEqual(store.current.defaults, { card: "cover", inline: "key" });
	assert.deepEqual(store.current.customStyles, { kept: "a" });
	assert.equal(store.current.palettes.invalid, undefined);
	assert.deepEqual(snapshots[2], store.current);
});

test("style changes and saved design references commit together", async () => {
	const settings = { designs: [{ name: "Grid", kind: "card", preset: "cover", columns: 0, ratio: "4:3",
		horizontal: false, imageRatio: 60, style: "old extra", colors: [{ color: "", textColor: "" }] }],
		customStyles: { old: "css" } };
	let fail = true;
	const store = new SettingsStore(settings, async () => { if (fail) throw Error("disk full"); });
	const rename = () => store.save(s => styleChange(s, "old", "new", "next css"));
	await assert.rejects(rename(), /disk full/);
	assert.deepEqual(store.current.customStyles, settings.customStyles);
	assert.equal(store.current.designs[0].style, "old extra");
	fail = false;
	await rename();
	assert.equal(store.current.designs[0].style, "new extra");
	assert.deepEqual(store.current.customStyles, { new: "next css" });
	await store.save(s => styleChange(s, "new", ""));
	assert.equal(store.current.designs[0].style, "extra");
});

test("toggle creates missing checkboxes and preserves non-boolean frontmatter", async () => {
	const file = new TFile("Home.md");
	const fm = { status: "active", score: 0, tags: ["project"], done: null };
	const app = {
		vault: { getAbstractFileByPath: () => file },
		fileManager: { processFrontMatter: async (_, update) => update(fm) }
	};
	for (const key of ["status", "score", "tags", "__proto__"]) {
		Notice.messages.length = 0;
		await handleAction({ app }, "toggle|" + key, file.path);
		assert.equal(Notice.messages.at(-1), strings.notice.checkbox);
	}
	await handleAction({ app }, "toggle|done", file.path);
	await handleAction({ app }, "toggle|new", file.path);
	assert.deepEqual(fm, { status: "active", score: 0, tags: ["project"], done: true, new: true });
});
