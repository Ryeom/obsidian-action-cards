// Let the browser parse CSS so that @media and @supports rules stay intact.
function scopeRules(rules: CSSRuleList, scope: string) {
	for (const rule of Array.from(rules)) {
		if ("selectorText" in rule) {
			const style = rule as CSSStyleRule;
			const selectors = style.selectorText;
			if (selectors.includes(":is(") || selectors.includes(":where(") || selectors.includes(":has(")) {
				style.selectorText = `${scope} :is(${selectors})`;
			} else {
				style.selectorText = selectors.split(",").map(part => {
					const selector = part.trim();
					return selector.includes(".card-buttons-container")
						? selector.replace(".card-buttons-container", scope)
						: `${scope} ${selector}`;
				}).join(", ");
			}
		} else if ("cssRules" in rule && !("appendRule" in rule)) {
			scopeRules((rule as CSSGroupingRule).cssRules, scope);
		}
	}
}

let nextId = 0;

export function applyStyle(container: HTMLElement, css: string) {
	const doc = container.ownerDocument;
	const Sheet = doc.defaultView?.CSSStyleSheet;
	if (!Sheet?.prototype.replaceSync || !doc.adoptedStyleSheets) return;
	const sheet = new Sheet();
	const id = String(++nextId);
	container.dataset.wbStyle = id;
	sheet.replaceSync(css);
	scopeRules(sheet.cssRules, `div[data-wb-style="${id}"]`);
	doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
	return () => { doc.adoptedStyleSheets = doc.adoptedStyleSheets.filter(s => s !== sheet); };
}
