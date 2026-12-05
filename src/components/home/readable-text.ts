// Test helper (WS-170): an element's text as assistive technology reads it.

/** The element's text with every `aria-hidden="true"` subtree left out, spaces collapsed. */
export function readableText(element: Element): string {
  const copy = element.cloneNode(true) as Element;
  copy.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => {
    hidden.remove();
  });
  return copy.textContent.replace(/\s+/g, " ").trim();
}
