import { setIcon } from "obsidian";
import { strings } from "./i18n";

export function markDisabled(element: HTMLElement) {
	element.addClass("ac-unsupported");
	if (element.hasClass("card-item")) {
		setIcon(element.createSpan({ cls: "ac-disabled-icon", attr: { "aria-hidden": "true" } }), "ban");
	}
	element.setAttribute("aria-disabled", "true");
	element.setAttribute("title", strings.notice.unsupported);
}
