import { Component, Modal, Notice, setIcon } from "obsidian";
import { button } from "../builder/form";
import { t } from "../builder/labels";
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
		size: t("한 번에 최대 1MB, 프리셋 500개까지 지원합니다.", "Use up to 1 MB and 500 presets per file."),
		syntax: t("JSON 문법을 확인하세요.", "Check the JSON syntax."),
		format: t("Action Cards 프리셋 파일을 선택하세요.", "Choose an Action Cards preset file."),
		version: t("지원하지 않는 프리셋 파일 버전입니다.", "Unsupported preset file version."),
		empty: t("프리셋이 비어 있습니다.", "No presets in this file."),
		item: t(`${n}번째 프리셋의 필드나 색상을 확인하세요.`, `Check the fields and colors of preset ${n}.`),
		duplicate: n ? t(`${n}번째 프리셋 이름이 중복됩니다.`, `Duplicate name at preset ${n}.`) :
			t("프리셋 목록이 변경되었습니다. 다시 열어 주세요.", "Your presets changed. Reopen the import.")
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
		this.titleEl.createSpan({ text: importing ? t("프리셋 가져오기", "Import presets") : t("프리셋 내보내기", "Export presets") });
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
		const cancel = button(row, t("취소", "Cancel"));
		this.ui.registerDomEvent(cancel, "click", () => this.close());
		return row;
	}

	private input() {
		this.reset();
		const file = this.contentEl.createEl("input", { type: "file", attr: { accept: ".json,application/json", hidden: "" } });
		const pick = button(this.contentEl, t("JSON 파일 선택", "Choose JSON file"), "file-json", true);
		pick.addClass("ac-file-pick");
		const label = this.contentEl.createEl("label", { cls: "ac-field" });
		label.createSpan({ text: t("또는 JSON 붙여 넣기", "Or paste JSON") });
		const text = label.createEl("textarea", { attr: { spellcheck: "false", placeholder: '{ "format": "action-cards-presets", … }' } });
		text.value = this.source;
		const preview = button(this.footer(), t("미리보기", "Preview"));
		preview.addClass("mod-cta");
		const load = (value: string) => {
			try {
				const entries = parseBundle(value);
				this.source = value;
				this.review(planImport(this.plugin.settings.designs, entries));
			} catch (e) {
				this.error.setText(e instanceof TransferError ? message(e) : t("파일을 확인하세요.", "Check your file."));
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
			} catch { this.error.setText(t("파일을 읽을 수 없습니다.", "Unable to read file.")); }
		});
	}

	private review(rows: ImportRow[]) {
		this.reset();
		const importing = this.mode === "import";
		this.contentEl.createDiv({ cls: "ac-note", text: importing ?
			t("선택한 디자인을 추가합니다. 기존 프리셋과 기본값은 유지됩니다.", "Add selected designs. Existing presets and defaults stay unchanged.") :
			t("디자인만 공유합니다. 노트 내용, 동작, 기본값은 포함되지 않습니다.", "Share designs only. Note content, actions and defaults stay private.") });
		const header = this.contentEl.createDiv({ cls: "ac-transfer-heading" });
		const all = header.createEl("label");
		const toggle = all.createEl("input", { type: "checkbox" });
		all.createSpan({ text: t("전체 선택", "Select all") });
		const count = header.createSpan({ attr: { "aria-live": "polite" } });
		const list = this.contentEl.createDiv({ cls: "ac-transfer-list" });
		const checks = rows.map(({ design, original, identical }) => {
			const row = list.createEl("label", { cls: "ac-transfer-row" });
			const check = row.createEl("input", { type: "checkbox", attr: { "aria-label": design.name } });
			check.checked = !identical;
			drawThumbnail(row.createSpan({ cls: "ac-thumbnail", attr: { "aria-hidden": "true" } }), design);
			const info = row.createSpan({ cls: "ac-transfer-info" });
			info.createSpan({ text: design.name });
			const kind = design.kind === "card" ? t("카드", "Card") + " · " + labels[design.preset][0] :
				t("인라인", "Inline") + " · " + names[design.preset];
			info.createSpan({ cls: "ac-note", text: kind + (design.kind === "card" && design.style ? " · CSS " + design.style : "") });
			if (original !== design.name) {
				row.createSpan({ cls: "ac-status", text: identical ? t("같은 디자인", "Identical") : t("새 이름", "Renamed") });
			} else {
				const dots = row.createSpan({ cls: "ac-dots" });
				for (const pair of (design.kind === "card" ? design.colors : [design]).slice(0, 5)) {
					dots.createSpan().style.backgroundColor = pair.color || "var(--interactive-accent)";
				}
			}
			return check;
		});
		if (rows.some(r => r.design.kind === "card" && r.design.style)) {
			this.contentEl.createDiv({ cls: "ac-note", text: t("CSS는 ID만 공유합니다. 대상 보관함에 같은 ID의 스타일이 있으면 적용됩니다.",
				"Only CSS IDs are shared. Matching styles in the destination vault will apply.") });
		}
		const footer = this.footer();
		const selected = () => rows.filter((_, i) => checks[i]!.checked);
		const primary = button(footer, importing ? t("가져오기", "Import") : t("보관함에 저장", "Save to vault"));
		primary.addClass("mod-cta");
		const secondary = button(footer, importing ? t("뒤로", "Back") : t("JSON 복사", "Copy JSON"));
		footer.insertBefore(secondary, primary);
		const update = () => {
			const n = selected().length;
			toggle.checked = n === rows.length;
			toggle.indeterminate = n > 0 && n < rows.length;
			count.setText(t(`${n} / ${rows.length}개 선택`, `${n} of ${rows.length} selected`));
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
					copy ? t("클립보드에 복사할 수 없습니다.", "Unable to copy to the clipboard.") :
						t("저장할 수 없습니다. 다시 시도하세요.", "Couldn't save. Try again."));
			} finally { this.busy = false; update(); }
		};
		this.ui.registerDomEvent(primary, "click", () => { void run(false); });
		this.ui.registerDomEvent(secondary, "click", () => { if (importing) this.input(); else void run(true); });
		update();
	}

	private async commit(rows: ImportRow[], copy: boolean) {
		const settings = this.plugin.settings;
		if (this.mode === "import") {
			await this.plugin.saveLibrary(mergeSelected(settings, rows));
			return t(`프리셋 ${rows.length}개를 가져왔습니다.`, `Imported ${rows.length} preset(s).`);
		}
		const text = exportBundle(rows.map(row => row.design), settings.palettes);
		if (copy) {
			const clipboard = this.contentEl.ownerDocument.defaultView?.navigator.clipboard;
			if (!clipboard) throw new Error("Clipboard unavailable");
			await clipboard.writeText(text);
			return t("프리셋 JSON을 복사했습니다.", "Preset JSON copied.");
		}
		const vault = this.app.vault;
		let path = "Action Cards presets.json";
		for (let i = 2; await vault.adapter.exists(path); i++) path = `Action Cards presets (${i}).json`;
		await vault.create(path, text);
		return t(`보관함에 저장했습니다 · ${path}`, `Saved to vault · ${path}`);
	}

	onClose() {
		this.ui.unload();
		this.contentEl.empty();
		this.plugin.transfer = undefined;
	}
}
