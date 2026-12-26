import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, {
	alias: { obsidian: fileURLToPath(new URL("./obsidian.mjs", import.meta.url)) }
});
const { translationsFor, strings } = await jiti.import("../src/i18n/index.ts");
const { timestamp } = await jiti.import("../src/i18n/timestamp.ts");
const { createNewFileFromTemplate } = await jiti.import("../src/template.ts");
const { Notice } = await jiti.import("obsidian");
const en = translationsFor("en");
const ko = translationsFor("ko");

test("Korean locales use Korean and other locales fall back to English", () => {
	for (const code of ["ko", "ko-KR", "KO_kr"]) assert.equal(translationsFor(code), ko);
	for (const code of ["en-US", "fr", "ja", "kok", ""]) assert.equal(translationsFor(code), en);
	assert.equal(ko.commands.insert, "카드 블록 삽입");
	assert.equal(en.commands.insert, "Insert card block");
	assert.equal(en.transfer.imported(1), "Imported 1 preset.");
	assert.equal(en.transfer.imported(2), "Imported 2 presets.");
	assert.equal(ko.transfer.selected(1, 3), "1 / 3개 선택");
	assert.equal(en.transfer.selected(1, 3), "1 of 3 selected");
});

test("English and Korean have matching, non-empty translations", () => {
	assert.deepEqual(Object.keys(en).sort(), Object.keys(ko).sort());
	for (const [section, entries] of Object.entries(en)) {
		assert.deepEqual(Object.keys(entries).sort(), Object.keys(ko[section]).sort());
		for (const [key, value] of Object.entries(entries)) {
			const other = ko[section][key];
			assert.equal(typeof value, typeof other);
			if (typeof value === "function") continue;
			assert.ok(value.trim() && other.trim(), section + "." + key);
			assert.doesNotMatch(value, /[가-힣]/);
		}
	}
});

test("template names use local time and preserve Korean naming", () => {
	const time = timestamp(new Date(2026, 0, 4, 0, 5, 3));
	assert.equal(en.template.fileName(time), "Untitled 2026-01-04 00-05-03");
	assert.equal(ko.template.fileName(time), "무제 2026년 01월 04일 00시 05분 03초 생성");
});

test("a name collision and a failed open keep the created note and identify it in the notice", async () => {
	const created = [];
	let lookups = 0;
	const app = {
		metadataCache: { getFirstLinkpathDest: () => ({ path: "Template.md" }) },
		vault: {
			read: async () => "Body",
			getAbstractFileByPath: () => lookups++ === 0,
			create: async (path, content) => { created.push({ path, content }); return { path }; }
		},
		workspace: { getLeaf: () => ({ openFile: async () => { throw Error("Closed tab"); } }) }
	};
	await createNewFileFromTemplate(app, "Template.md", "", "Notes/Home.md");
	assert.equal(created.length, 1);
	assert.equal(created[0].content, "Body");
	assert.match(created[0].path, /^무제 .*초 생성 \(1\)\.md$/);
	assert.equal(Notice.messages.at(-1), strings.notice.openFailed(created[0].path));
	await createNewFileFromTemplate(app, "Template.md", "{invalid", "Notes/Home.md");
	assert.equal(Notice.messages.at(-1), strings.notice.json);
	assert.equal(created.length, 1);
});
