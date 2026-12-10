/** Bounded focus requests for keyboard-wedge barcode inputs. No global key capture. */
export interface ScannerFocusOptions {
  target: () => string;
  active: () => boolean;
  ready: () => boolean;
  select?: boolean;
}

export function createScannerFocusController(options: ScannerFocusOptions, doc: Document) {
  const win = doc.defaultView!;
  let generation = 0;
  let pending: { id: string; generation: number; attempts: number } | null = null;
  let timer: number | undefined;
  let disposed = false;

  function stopTimer() {
    if (timer !== undefined) win.clearTimeout(timer);
    timer = undefined;
  }
  function cancel() {
    pending = null;
    stopTimer();
  }
  function interaction() {
    generation++;
    cancel();
  }
  function visible(element: Element) {
    return element.getClientRects().length > 0 &&
      win.getComputedStyle(element).visibility !== 'hidden' &&
      !element.closest('[hidden], [inert], [aria-hidden="true"]');
  }
  function attempt() {
    timer = undefined;
    if (!pending || disposed) return;
    if (!options.active() || pending.generation !== generation) { cancel(); return; }
    if (!options.ready()) return; // The reactive caller wakes us after loading/mutation.
    if (doc.visibilityState === 'hidden') { cancel(); return; }
    const input = doc.getElementById(pending.id);
    if (!(input instanceof HTMLInputElement) || input.disabled || input.readOnly || !visible(input)) {
      if (++pending.attempts < 40) schedule();
      else cancel();
      return;
    }
    const current = doc.activeElement;
    // Never pull focus out of an open modal or an interactive popup.
    const overlays = Array.from(doc.querySelectorAll('[aria-modal="true"], [role="dialog"][data-state="open"], [role="alertdialog"], [role="menu"][data-state="open"], [role="listbox"][data-state="open"]'))
      .filter(visible);
    const overlay = overlays.at(-1);
    if (overlay && !overlay.contains(input)) { cancel(); return; }
    if (current && current !== input) {
      const popup = current.closest('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]');
      if (popup && !popup.contains(input)) { cancel(); return; }
      const editing = current.matches('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="combobox"], [role="textbox"], [role="slider"], [role="spinbutton"]');
      if (editing && !current.closest('[data-library-scan-input]')) { cancel(); return; }
    }
    // Do not select existing text again merely because readiness changes.
    if (current !== input) input.focus();
    if (doc.activeElement === input) {
      if (options.select) input.select();
      cancel();
    } else if (++pending.attempts < 40) schedule();
    else cancel();
  }
  function schedule() {
    stopTimer();
    if (!disposed && pending && options.active() && options.ready()) {
      // Allow Vue's DOM flush and component-library focus scopes to settle.
      timer = win.setTimeout(attempt, 40);
    }
  }
  function request(ticket = generation, id = options.target()) {
    if (disposed || !options.active() || ticket !== generation || !id) return;
    cancel();
    pending = { id, generation: ticket, attempts: 0 };
    schedule();
  }
  function readinessChanged() {
    if (!options.active()) { cancel(); return; }
    schedule();
  }
  function onVisibilityChange() {
    if (doc.visibilityState === "hidden") interaction();
  }
  doc.addEventListener("visibilitychange", onVisibilityChange);
  win.addEventListener("blur", interaction);
  doc.addEventListener('pointerdown', interaction, true);
  doc.addEventListener('keydown', interaction, true);
  function dispose() {
    disposed = true;
    cancel();
    doc.removeEventListener('visibilitychange', onVisibilityChange);
    win.removeEventListener('blur', interaction);
    doc.removeEventListener('pointerdown', interaction, true);
    doc.removeEventListener('keydown', interaction, true);
  }
  return { capture: () => generation, request, readinessChanged, invalidate: interaction, dispose };
}
