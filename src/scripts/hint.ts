const HINT_DELAY_MS = 5000;

export function initHint(): void {
  const hint = document.querySelector<HTMLElement>("[data-map-hint]");
  const sheet = document.querySelector<HTMLElement>("[data-sheet]");
  if (!hint || !sheet) return;

  if (sheet.hasAttribute("data-open")) return;

  const timer = window.setTimeout(() => {
    hint.setAttribute("data-hint", "");
  }, HINT_DELAY_MS);

  const observer = new MutationObserver(() => {
    if (!sheet.hasAttribute("data-open")) return;
    window.clearTimeout(timer);
    hint.removeAttribute("data-hint");
    observer.disconnect();
  });
  observer.observe(sheet, { attributes: true, attributeFilter: ["data-open"] });
}
