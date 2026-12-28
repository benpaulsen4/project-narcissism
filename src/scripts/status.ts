import { careerYears, statusLine } from "../lib/dates";

const TICK_MS = 60_000;

export function initStatus(): void {
  const render = () => {
    for (const el of document.querySelectorAll<HTMLElement>("[data-status]")) {
      el.textContent = statusLine(el.dataset.status === "short");
    }
  };

  for (const el of document.querySelectorAll<HTMLElement>(
    "[data-career-years]",
  )) {
    el.textContent = String(careerYears());
  }

  render();
  window.setInterval(render, TICK_MS);
}
