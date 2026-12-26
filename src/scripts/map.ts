import { CORE_ID, pathFor } from "../lib/graph";

const PANEL_SELECTOR = "[data-panel]";
const NODE_SELECTOR = "[data-node]";
const EDGE_SELECTOR = "[data-edge]";
const SHEET_SELECTOR = "[data-sheet]";
const SURFACE_SELECTOR = "[data-sheet-surface]";
const CLOSE_SELECTOR = "[data-sheet-close]";

interface View {
  id: string;
  open: boolean;
}

function urlFor(view: View, narrow: boolean): string {
  if (!view.open) return "/";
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
  const narrow = narrowQuery();

  const edgePairs = new Map(
    edges.map((edge) => [edge, (edge.dataset.edge ?? "").split(" ")]),
  );

  let current = viewFor(window.location);
  let opener: HTMLElement | null = null;

  const trace = (id: string | null) => {
    for (const edge of edges) {
      const pair = edgePairs.get(edge) ?? [];
      const on = id === null || pair.includes(id);
      edge.toggleAttribute("data-traced", id !== null && on);
      edge.toggleAttribute("data-dimmed", !on);
    }

    for (const node of nodes) {
      const nodeId = node.dataset.node ?? "";
      const related =
        id === null ||
        nodeId === id ||
        edges.some((edge) => {
          const pair = edgePairs.get(edge) ?? [];
          return pair.includes(id) && pair.includes(nodeId);
        });
      node.toggleAttribute("data-dimmed", !related);
    }
  };

  const select = (view: View, { push }: { push: boolean }) => {
    current = view;

    for (const panel of panels) {
      const on = panel.dataset.panel === view.id;
      panel.toggleAttribute("data-active", on);
      panel.toggleAttribute("inert", !on);
      if (on) panel.scrollTop = 0;
    }

    for (const node of nodes) {
      node.toggleAttribute("data-active", node.dataset.node === view.id);
    }

    sheet?.toggleAttribute("data-open", view.open);

    if (push) history.pushState(view, "", urlFor(view, narrow.matches));
    trace(view.id === CORE_ID ? null : view.id);
  };

  const open = (id: string, from: HTMLElement | null) => {
    opener = from;
    select({ id, open: true }, { push: true });
    if (narrow.matches) {
      // Wait a frame: the sheet is still visibility: hidden here.
      requestAnimationFrame(() => closer?.focus({ preventScroll: true }));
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

    if (
      narrow.matches &&
      current.open &&
      target?.closest(SHEET_SELECTOR) &&
      !target.closest(SURFACE_SELECTOR)
    ) {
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

  const onPop = () => select(viewFor(window.location), { push: false });

  // No aria-modal: focus is not trapped in the sheet.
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

  document.addEventListener("click", onClick);
  document.addEventListener("pointerover", onEnter);
  document.addEventListener("pointerout", onLeave);
  document.addEventListener("keydown", onKeyDown);
  window.addEventListener("popstate", onPop);
  narrow.addEventListener("change", syncRole);

  syncRole();
  select(current, { push: false });
  history.replaceState(current, "", urlFor(current, narrow.matches));
}
