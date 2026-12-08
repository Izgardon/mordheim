/**
 * Escape in a search whose list is open closes the list only (a combobox, as WAI-ARIA has it), not
 * the surface around it with the form being filled in.
 */
export function closeListFirst(event: { target: EventTarget | null; preventDefault: () => void }) {
  const target = event.target;
  if (
    target instanceof HTMLElement &&
    target.getAttribute("role") === "combobox" &&
    target.getAttribute("aria-expanded") === "true"
  ) {
    event.preventDefault();
  }
}

/**
 * Outside-interaction handler for anything built on the Radix dialog: a tap inside a portaled
 * dropdown or select (or anything marked `data-allow-dialog-interaction`) keeps the surface open.
 */
export function keepOpenForPortals(event: {
  target: EventTarget | null;
  preventDefault: () => void;
}) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }
  if (
    target.closest("[data-radix-popper-content-wrapper]") ||
    target.closest("[data-radix-select-content]") ||
    target.closest("[data-allow-dialog-interaction]")
  ) {
    event.preventDefault();
  }
}
