import { Component, Modal, Notice, setIcon } from "obsidian";
import { button } from "../builder/form";
import { strings } from "../i18n";
import { labels, names } from "../builder/preset-picker";
import { drawThumbnail } from "../design-thumbnail";
import type WithButtonsPlugin from "../main";
import { exportBundle, maxBytes, mergeSelected, parseBundle, planImport, TransferError, type ImportRow } from "./format";

type Mode = "import" | "export";

export function openTransfer(plugin: WithButtonsPlugin, mode: Mode) {
	plugin.transfer?.close();
	plugin.transfer = new TransferModal(plugin, mode);
	plugin.transfer.open();
}

function message(error: TransferError) {
	const n = error.index;
	return {
		size: strings.transfer.size,
		syntax: strings.transfer.syntax,
		format: strings.transfer.format,
		version: strings.transfer.version,
		empty: strings.transfer.empty,
		item: strings.transfer.item(n),
		duplicate: n ? strings.transfer.duplicate(n) :
			strings.transfer.changed
	}[error.reason];
}

export class TransferModal extends Modal {
	private ui = new Component();
	private error!: HTMLElement;
	private busy = false;
	private source = "";

	constructor(private plugin: WithButtonsPlugin, private mode: Mode) {
		super(plugin.app);
	}

	onOpen() {
		this.modalEl.addClass("ac-transfer");
		const importing = this.mode === "import";
		setIcon(this.titleEl.createSpan(), importing ? "download" : "upload");
		this.titleEl.createSpan({ text: importing ? strings.transfer.import : strings.transfer.export });
		if (importing) this.input();
		else this.review(this.plugin.settings.designs.map(design => ({ design, original: design.name, identical: false })));
	}

	private reset() {
		this.ui.unload();
		this.ui = new Component();
		this.ui.load();
		this.contentEl.empty();
		this.error = this.contentEl.createDiv({ cls: "ac-transfer-error", attr: { role: "alert" } });
	}

	private footer() {
		this.contentEl.appendChild(this.error);
		const row = this.contentEl.createDiv({ cls: "ac-transfer-footer" });
		const cancel = button(row, strings.common.cancel);
		this.ui.registerDomEvent(cancel, "click", () => this.close());
		return row;
	}

	private input() {
		this.reset();
		const file = this.contentEl.createEl("input", { type: "file", attr: { accept: ".json,application/json", hidden: "" } });
		const pick = button(this.contentEl, strings.transfer.choose, "file-json", true);
		pick.addClass("ac-file-pick");
		const label = this.contentEl.createEl("label", { cls: "ac-field" });
		label.createSpan({ text: strings.transfer.paste });
		const text = label.createEl("textarea", { attr: { spellcheck: "false", placeholder: '{ "format": "action-cards-presets", … }' } });
		text.value = this.source;
		const preview = button(this.footer(), strings.common.preview);
		preview.addClass("mod-cta");
		const load = (value: string) => {
			try {
				const entries = parseBundle(value);
				this.source = value;
				this.review(planImport(this.plugin.settings.designs, entries));
			} catch (e) {
				this.error.setText(e instanceof TransferError ? message(e) : strings.transfer.invalid);
			}
		};
		this.ui.registerDomEvent(preview, "click", () => load(text.value));
		this.ui.registerDomEvent(pick, "click", () => file.click());
		this.ui.registerDomEvent(file, "change", async () => {
			const selected = file.files?.[0];
			file.value = "";
			if (!selected) return;
			if (selected.size > maxBytes) { this.error.setText(message(new TransferError("size"))); return; }
			try {
				const value = await selected.text();
				if (file.isConnected) load(value);
			} catch { this.error.setText(strings.transfer.unreadable); }
		});
	}

	private review(rows: ImportRow[]) {
		this.reset();
		const importing = this.mode === "import";
		this.contentEl.createDiv({ cls: "ac-note", text: importing ?
			strings.transfer.importHint :
			strings.transfer.exportHint });
		const header = this.contentEl.createDiv({ cls: "ac-transfer-heading" });
		const all = header.createEl("label");
		const toggle = all.createEl("input", { type: "checkbox" });
		all.createSpan({ text: strings.transfer.all });
		const count = header.createSpan({ attr: { "aria-live": "polite" } });
		const list = this.contentEl.createDiv({ cls: "ac-transfer-list" });
		const checks = rows.map(({ design, original, identical }) => {
			const row = list.createEl("label", { cls: "ac-transfer-row" });
			const check = row.createEl("input", { type: "checkbox", attr: { "aria-label": design.name } });
			check.checked = !identical;
			drawThumbnail(row.createSpan({ cls: "ac-thumbnail", attr: { "aria-hidden": "true" } }), design);
			const info = row.createSpan({ cls: "ac-transfer-info" });
			info.createSpan({ text: design.name });
			const kind = design.kind === "card" ? strings.common.card + " · " + labels[design.preset][0] :
				strings.settings.inline + " · " + names[design.preset];
			info.createSpan({ cls: "ac-note", text: kind + (design.kind === "card" && design.style ? " · CSS " + design.style : "") });
			if (original !== design.name) {
				row.createSpan({ cls: "ac-status", text: identical ? strings.transfer.identical : strings.transfer.renamed });
			} else {
				const dots = row.createSpan({ cls: "ac-dots" });
				for (const pair of (design.kind === "card" ? design.colors : [design]).slice(0, 5)) {
					dots.createSpan().style.backgroundColor = pair.color || "var(--interactive-accent)";
				}
			}
			return check;
		});
		if (rows.some(r => r.design.kind === "card" && r.design.style)) {
			this.contentEl.createDiv({ cls: "ac-note", text: strings.transfer.cssHint });
		}
		const footer = this.footer();
		const selected = () => rows.filter((_, i) => checks[i]!.checked);
		const primary = button(footer, importing ? strings.settings.import : strings.transfer.saveToVault);
		primary.addClass("mod-cta");
		const secondary = button(footer, importing ? strings.transfer.back : strings.transfer.copy);
		footer.insertBefore(secondary, primary);
		const update = () => {
			const n = selected().length;
			toggle.checked = n === rows.length;
			toggle.indeterminate = n > 0 && n < rows.length;
			count.setText(strings.transfer.selected(n, rows.length));
			primary.disabled = this.busy || !n;
			secondary.disabled = this.busy || (!importing && !n);
		};
		this.ui.registerDomEvent(list, "change", () => { this.error.empty(); update(); });
		this.ui.registerDomEvent(toggle, "change", () => {
			checks.forEach(check => { check.checked = toggle.checked; });
			this.error.empty();
			update();
		});
		const run = async (copy: boolean) => {
			if (this.busy) return;
			this.busy = true;
			update();
			try {
				const result = await this.commit(selected(), copy);
				if (this.plugin.transfer === this) this.close();
				new Notice(result);
			} catch (e) {
				this.error.setText(e instanceof TransferError ? message(e) :
					copy ? strings.common.copyFailed :
						strings.common.saveFailed);
			} finally { this.busy = false; update(); }
		};
		this.ui.registerDomEvent(primary, "click", () => { void run(false); });
		this.ui.registerDomEvent(secondary, "click", () => { if (importing) this.input(); else void run(true); });
		update();
	}

	private async commit(rows: ImportRow[], copy: boolean) {
		const settings = this.plugin.settings;
		if (this.mode === "import") {
			await this.plugin.saveSettings(current => mergeSelected(current, rows));
			return strings.transfer.imported(rows.length);
		}
		const text = exportBundle(rows.map(row => row.design), settings.palettes);
		if (copy) {
			const clipboard = this.contentEl.ownerDocument.defaultView?.navigator.clipboard;
			if (!clipboard) throw new Error("Clipboard unavailable");
			await clipboard.writeText(text);
			return strings.transfer.copied;
		}
		const vault = this.app.vault;
		let path = "Action Cards presets.json";
		for (let i = 2; await vault.adapter.exists(path); i++) path = `Action Cards presets (${i}).json`;
		await vault.create(path, text);
		return strings.transfer.saved(path);
	}

	onClose() {
		this.ui.unload();
		this.contentEl.empty();
		this.plugin.transfer = undefined;
	}
}
