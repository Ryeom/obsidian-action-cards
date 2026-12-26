import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url);
const { exportBundle, parseBundle, planImport, mergeSelected, maxBytes } = await jiti.import("../src/transfer/format.ts");
const { readLibrary } = await jiti.import("../src/designs.ts");
const sample = readFileSync(new URL("../docs/starter-presets.json", import.meta.url), "utf8");
const data = JSON.parse(sample);
const [cover, list, marker, pill] = data.presets;
const bundle = (...presets) => JSON.stringify({ ...data, presets });

test("starter bundle survives export, import and settings reload", () => {
	const incoming = parseBundle("\ufeff" + sample);
	assert.deepEqual(incoming, data.presets);
	const json = exportBundle(incoming, {});
	const rows = planImport([], parseBundle(json));
	const target = mergeSelected(readLibrary(), rows);
	assert.deepEqual(readLibrary(target).designs, incoming);
});

test("export includes only chosen designs, flattens card palette colors and preserves CSS IDs", () => {
	const card = { ...cover, action: "private note", style: "my-theme",
		colors: [{ color: "Sky", textColor: "white", hidden: "private path" }] };
	const inline = { ...marker, value: "private URL", extra: "private app", allowScripts: true };
	const text = exportBundle([card, inline], { Sky: "#33aaff", Other: "private" });
	assert.doesNotMatch(text, /private|allowScripts|defaults|customStyles/);
	const [a, b] = parseBundle(text);
	assert.equal(a.style, "my-theme");
	assert.deepEqual(a.colors, [{ color: "#33aaff", textColor: "white" }]);
	assert.equal(card.colors[0].color, "Sky");
	assert.deepEqual(b, marker);
});

test("review uses stable names, reserves pending names and separates kinds", () => {
	const existing = [{ ...cover, preset: "pop", name: "AURORA" }, list];
	const rows = planImport(existing, [cover, { ...cover, name: "Aurora (2)" }, list, { ...pill, name: "Aurora" }]);
	assert.deepEqual(rows.map(r => r.design.name), ["Aurora (3)", "Aurora (2)", "Day planner (2)", "Aurora"]);
	assert.deepEqual(rows.map(r => r.identical), [false, false, true, false]);
	assert.equal(cover.name, "Aurora");
});

test("selective import never replaces user data, even after a stale preview", () => {
	const settings = { designs: [cover], defaults: { card: "saved:Aurora", inline: "link" },
		allowScripts: false, customStyles: { local: "test" } };
	const rows = planImport(settings.designs, [list, pill]);
	const next = mergeSelected(settings, [rows[1]]);
	assert.deepEqual(next, { designs: [cover, pill], defaults: settings.defaults });
	assert.deepEqual(settings.designs, [cover]);
	assert.throws(() => mergeSelected(next, rows), { reason: "duplicate" });
	assert.deepEqual(next.designs, [cover, pill]);
});

test("reject unrelated files, unknown versions, duplicate names and oversized input", () => {
	for (const [input, reason] of [
		["[", "syntax"], ["null", "format"], ['{"allowScripts":true}', "format"],
		[JSON.stringify({ ...data, version: 2 }), "version"],
		[JSON.stringify({ ...data, defaults: {} }), "format"], [bundle(), "empty"],
		[bundle(list, { ...list, name: list.name.toUpperCase() }), "duplicate"],
		["가".repeat(maxBytes / 2), "size"], [bundle(...Array(501).fill(cover)), "size"]
	]) assert.throws(() => parseBundle(input), { reason });
});

test("reject the whole file if any preset has unsafe or invalid values", () => {
	for (const invalid of [
		null, [], { ...cover, colors: [null] }, { ...cover, columns: 0.5 }, { ...cover, name: " " },
		{ ...cover, style: "theme\n[card]" }, { ...marker, action: "js" },
		{ ...marker, icon: "a|b" }, { ...marker, textColor: "${app}" },
		{ ...marker, color: "url(https://example.org)" }, { ...marker, icon: "icon\nvalue" },
		{ ...cover, colors: [{ color: "red", textColor: "white", script: "run" }] },
		{ ...marker, preset: "future" }, { ...pill, ["__proto__"]: { dangerous: true } }
	]) assert.throws(() => parseBundle(bundle(list, invalid)), { reason: "item", index: 2 });
});
