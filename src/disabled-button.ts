import { setIcon } from "obsidian";
import { t } from "./builder/labels";

export function markDisabled(element: HTMLElement) {
	element.addClass("ac-unsupported");
	if (element.hasClass("card-item")) {
		setIcon(element.createSpan({ cls: "ac-disabled-icon", attr: { "aria-hidden": "true" } }), "ban");
	}
	element.setAttribute("aria-disabled", "true");
	element.setAttribute("title", t("지원하지 않는 동작입니다. 소스 모드에서 기본 동작으로 바꿔 주세요.",
		"Unsupported action. Switch to Source mode and replace it with a built-in action."));
}
