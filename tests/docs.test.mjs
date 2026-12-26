import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url);
const { readDraft, serialize, validate } = await jiti.import("../src/builder/model.ts");
const { readInline, inlineContent, validateInline } = await jiti.import("../src/builder/inline-model.ts");

test("the release version and minimum Obsidian version agree across metadata files", () => {
	const read = path => JSON.parse(readFileSync(new URL("../" + path, import.meta.url), "utf8"));
	const manifest = read("manifest.json");
	const lock = read("package-lock.json");
	for (const pkg of [read("package.json"), lock, lock.packages[""]]) {
		assert.equal(pkg.version, manifest.version);
	}
	assert.equal(read("versions.json")[manifest.version], manifest.minAppVersion);
});

test("both installation guides use the stable Action Cards plugin ID", () => {
	const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
	assert.equal(manifest.id, "action-cards");
	for (const path of ["README.md", "docs/README.ko.md"]) {
		const guide = readFileSync(new URL("../" + path, import.meta.url), "utf8");
		assert.ok(guide.includes(`.obsidian/plugins/${manifest.id}/`), path);
	}
});

test("the guides and screenshot gallery link to existing files and headings", () => {
	for (const path of ["README.md", "docs/README.ko.md", "docs/screenshots/README.md", "docs/syntax.md", "docs/try-it.md"]) {
		const page = new URL("../" + path, import.meta.url);
		const markdown = readFileSync(page, "utf8");
		for (const [, href] of markdown.matchAll(/\]\(([^)\s]+)\)/g)) {
			const target = new URL(href, page);
			if (target.protocol !== "file:") continue;
			const message = `${path} → ${href}`;
			assert.ok(statSync(target, { throwIfNoEntry: false })?.isFile(), message);
			if (!target.hash) continue;
			const headings = readFileSync(target, "utf8").matchAll(/^#{1,6} (.+)$/gm);
			const anchors = Array.from(headings, ([, title]) => title.trim().toLowerCase().replaceAll(" ", "-"));
			assert.ok(anchors.includes(decodeURIComponent(target.hash.slice(1))), message);
		}
	}
});

test("the playground can be reopened by both builders and only uses search and copy", () => {
	const note = readFileSync(new URL("../docs/try-it.md", import.meta.url), "utf8").replaceAll("\r\n", "\n");
	const grids = [...note.matchAll(/```card-buttons\n([\s\S]+?)\n```/g)];
	const buttons = [...note.matchAll(/`\[!([^`\n]+?)!\]`/g)];
	assert.equal(grids.length, 1);
	assert.equal(buttons.length, 2);
	const draft = readDraft(grids[0][1]);
	assert.equal(serialize(draft), grids[0][1]);
	assert.deepEqual(draft.cards.map(c => c.action), ["search", "copy"]);
	for (const [index, card] of draft.cards.entries()) {
		assert.equal(validate(card), undefined);
		const source = buttons[index][1];
		const button = readInline(source);
		assert.equal(validateInline(button), undefined);
		assert.equal(inlineContent(button), source);
		assert.equal(button.action, card.action);
		assert.equal(button.value, card.value);
	}
});

test("the English and Korean toggle examples change labels and preserve their Markdown", async () => {
	const { displayText } = await jiti.import("../src/fields.ts");
	for (const [path, off, on] of [
		["README.md", "Mark done", "Reopen"],
		["docs/README.ko.md", "완료 처리", "다시 열기"],
		["docs/syntax.md", "Mark done", "Reopen"]
	]) {
		const text = readFileSync(new URL("../" + path, import.meta.url), "utf8");
		const source = text.match(/`\[!(toggle\|\$\{prop\.done[^`\n]+?)!\]`/)?.[1];
		assert.ok(source, path);
		const button = readInline(source);
		assert.equal(validateInline(button), undefined);
		assert.equal(inlineContent(button), source);
		assert.equal(button.value, "done");
		for (const done of [true, false]) {
			assert.equal(displayText(button.title, { path, properties: { done } }), done ? on : off);
		}
	}
});
