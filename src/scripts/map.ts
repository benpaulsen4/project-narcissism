import { CORE_ID, pathFor } from "../lib/graph";
import { createTracer } from "./trace";

const PANEL_SELECTOR = "[data-panel]";
const NODE_SELECTOR = "[data-node]";
const EDGE_SELECTOR = "[data-edge]";
const SHEET_SELECTOR = "[data-sheet]";
const CLOSE_SELECTOR = "[data-sheet-close]";
const COVERED_SELECTOR = "[data-behind-sheet]";
const ANNOUNCE_SELECTOR = "[data-announce]";

interface View {
  id: string;
  open: boolean;
}

function urlFor(view: View, narrow: boolean): string {
  if (!view.open) return pathFor(CORE_ID);
  if (narrow && view.id === CORE_ID) return `/#${CORE_ID}`;
  return pathFor(view.id);
}

function viewFor(url: { pathname: string; hash: string }): View {
  const path = url.pathname.replace(/\/+$/, "");
  if (path !== "") return { id: path.slice(1), open: true };
  return { id: CORE_ID, open: url.hash === `#${CORE_ID}` };
}

function narrowQuery(): MediaQueryList {
  const width = getComputedStyle(document.documentElement)
    .getPropertyValue("--breakpoint-desktop")
    .trim();
  return window.matchMedia(`(width < ${width})`);
}

export function initMap(): void {
  document.documentElement.dataset.js = "";

  const nodes = [...document.querySelectorAll<HTMLElement>(NODE_SELECTOR)];
  const edges = [...document.querySelectorAll<SVGLineElement>(EDGE_SELECTOR)];
  const panels = [...document.querySelectorAll<HTMLElement>(PANEL_SELECTOR)];
  if (nodes.length === 0 || panels.length === 0) return;

  const sheet = document.querySelector<HTMLElement>(SHEET_SELECTOR);
  const closer = document.querySelector<HTMLElement>(CLOSE_SELECTOR);
  const announcer = document.querySelector<HTMLElement>(ANNOUNCE_SELECTOR);
  const covered = document.querySelectorAll<HTMLElement>(COVERED_SELECTOR);
  const narrow = narrowQuery();

  let current = viewFor(window.location);
  let opener: HTMLElement | null = null;

  const trace = createTracer(nodes, edges);

  const syncInert = () => {
    for (const el of covered) {
      el.toggleAttribute("inert", narrow.matches && current.open);
    }
  };

  const select = (view: View, { push }: { push: boolean }) => {
    current = view;

    // Before the panels: resetting scrollTop below applies styles straight away.
    sheet?.toggleAttribute("data-open", view.open);

    for (const panel of panels) {
      const on = panel.dataset.panel === view.id;
      panel.toggleAttribute("data-active", on);
      panel.toggleAttribute("inert", !on);
      if (on) {
        panel.scrollTop = 0;
        document.title = panel.dataset.title!;
      }
    }

    for (const node of nodes) {
      const on = node.dataset.node === view.id;
      node.toggleAttribute("data-active", on);
      if (on) node.setAttribute("aria-current", "page");
      else node.removeAttribute("aria-current");
    }

    syncInert();

    const url = urlFor(view, narrow.matches);
    if (push && url !== location.pathname + location.hash) {
      history.pushState(null, "", url);
    }
    trace(view.id === CORE_ID ? null : view.id);
  };

  const announce = () => {
    if (announcer) announcer.textContent = document.title;
  };

  const open = (id: string, from: HTMLElement | null) => {
    opener = from;
    select({ id, open: true }, { push: true });
    // On narrow screens a tap moves focus into the sheet instead of announcing.
    if (narrow.matches) {
      // Wait a frame: the sheet is still visibility: hidden here.
      requestAnimationFrame(() => closer?.focus({ preventScroll: true }));
    } else {
      announce();
    }
  };

  const close = () => {
    select({ id: CORE_ID, open: false }, { push: true });
    opener?.focus({ preventScroll: true });
    opener = null;
  };

  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented) return;
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;

    const target = event.target as Element | null;

    if (target?.closest(CLOSE_SELECTOR)) {
      event.preventDefault();
      close();
      return;
    }

    // Pointer capture retargets mouse clicks to the map, so look up the node by position.
    const node =
      target?.closest<HTMLElement>(NODE_SELECTOR) ??
      document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest<HTMLElement>(NODE_SELECTOR) ??
      null;
    if (!node) return;

    const inner = node.closest<HTMLElement>("[data-map-inner]");
    if (inner?.dataset.dragged === "1") {
      event.preventDefault();
      return;
    }

    event.preventDefault();
    open(node.dataset.node ?? CORE_ID, node);
  };

  const onEnter = (event: PointerEvent) => {
    const node = (event.target as Element | null)?.closest<HTMLElement>(
      NODE_SELECTOR,
    );
    if (!node || event.pointerType !== "mouse") return;
    trace(node.dataset.node === CORE_ID ? null : (node.dataset.node ?? null));
  };

  const onLeave = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;

    const node = (event.target as Element | null)?.closest<HTMLElement>(
      NODE_SELECTOR,
    );
    if (!node) return;

    const related = event.relatedTarget as Element | null;
    if (related && node.contains(related)) return;

    trace(current.id === CORE_ID ? null : current.id);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    if (!narrow.matches || !current.open) return;
    close();
  };

  const onPop = () => {
    select(viewFor(window.location), { push: false });
    announce();
  };

  const syncRole = () => {
    if (!sheet) return;
    if (narrow.matches) {
      sheet.setAttribute("role", "dialog");
      sheet.setAttribute("aria-label", "Reading panel");
    } else {
      sheet.removeAttribute("role");
      sheet.removeAttribute("aria-label");
    }
  };

  // Touch Safari only sends a click here if the sheet has its own listener.
  sheet?.addEventListener("click", (event) => {
    if (event.target !== sheet || !narrow.matches || !current.open) return;
    event.preventDefault();
    close();
  });
  document.addEventListener("click", onClick);
  document.addEventListener("pointerover", onEnter);
  document.addEventListener("pointerout", onLeave);
  document.addEventListener("keydown", onKeyDown);
  window.addEventListener("popstate", onPop);
  narrow.addEventListener("change", () => {
    syncRole();
    syncInert();
  });

  syncRole();
  select(current, { push: false });
}
