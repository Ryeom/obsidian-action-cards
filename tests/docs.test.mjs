import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url);
const { readDraft, serialize, validate } = await jiti.import("../src/builder/model.ts");
const { readInline, inlineContent, validateInline } = await jiti.import("../src/builder/inline-model.ts");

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
