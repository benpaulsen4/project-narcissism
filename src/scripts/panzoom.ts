export const FIT_SCALE = 0.82;
const MIN_SCALE = 0.5;
const MAX_SCALE = 2.4;
const DRAG_THRESHOLD_PX = 6;

// Top and bottom are larger to clear the caption and zoom buttons in Map.astro.
const EDGE_PADDING = { top: 24, right: 16, bottom: 44, left: 16 };

// Without this cap, a map under 227px tall (568x232, toolbars showing) fits much smaller.
const MAX_PADDING_SHARE = 0.3;

interface EdgePadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

function paddingFor(hostW: number, hostH: number): EdgePadding {
  const fit = (start: number, end: number, host: number): [number, number] => {
    const budget = host * MAX_PADDING_SHARE;
    const total = start + end;
    if (total <= budget) return [start, end];
    const k = budget / total;
    return [start * k, end * k];
  };
  const [top, bottom] = fit(EDGE_PADDING.top, EDGE_PADDING.bottom, hostH);
  const [left, right] = fit(EDGE_PADDING.left, EDGE_PADDING.right, hostW);
  return { top, right, bottom, left };
}

interface ContentBox {
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
}

function computeFitScale(
  hostW: number,
  hostH: number,
  content: ContentBox | null,
): number {
  if (
    !content ||
    content.width <= 0 ||
    content.height <= 0 ||
    hostW <= 0 ||
    hostH <= 0
  ) {
    return FIT_SCALE;
  }
  const pad = paddingFor(hostW, hostH);
  const availW = Math.max(hostW - pad.left - pad.right, 1);
  const availH = Math.max(hostH - pad.top - pad.bottom, 1);
  const needed = Math.min(availW / content.width, availH / content.height);
  return Math.min(FIT_SCALE, needed);
}

function clampAxis(
  v: number,
  offset: number,
  size: number,
  hostSize: number,
  scale: number,
  padStart: number,
  padEnd: number,
): number {
  const scaledSize = size * scale;
  const half = scaledSize / 2;
  const avail = hostSize - padStart - padEnd;
  const center = (padStart - padEnd) / 2;

  if (scaledSize <= avail) {
    return center - offset * scale;
  }
  const min = hostSize / 2 - padEnd - half - offset * scale;
  const max = half - hostSize / 2 + padStart - offset * scale;
  return Math.min(max, Math.max(min, v));
}

export function initPanZoom(): void {
  const host = document.querySelector<HTMLElement>('[data-map="mobile"]');
  const inner = host?.querySelector<HTMLElement>("[data-map-inner]");
  if (!host || !inner) return;

  let scale = FIT_SCALE;
  let fitScale = FIT_SCALE;
  let tx = 0;
  let ty = 0;
  let userAdjusted = false;
  let content: ContentBox | null = null;

  const points = new Map<number, { x: number; y: number }>();
  let panBase: { x: number; y: number; tx: number; ty: number } | null = null;
  let pinchBase: { distance: number; scale: number } | null = null;
  let moved = 0;

  const apply = () => {
    inner.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
  };

  const clamp = (v: number) => Math.max(MIN_SCALE, Math.min(MAX_SCALE, v));

  const measureContent = (): ContentBox | null => {
    const nodeEls = inner.querySelectorAll<HTMLElement>("[data-node]");
    if (nodeEls.length === 0) return null;

    const prevTransform = inner.style.transform;
    inner.style.transform = "none";
    const hostRect = host.getBoundingClientRect();

    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const el of nodeEls) {
      const r = el.getBoundingClientRect();
      left = Math.min(left, r.left);
      top = Math.min(top, r.top);
      right = Math.max(right, r.right);
      bottom = Math.max(bottom, r.bottom);
    }
    inner.style.transform = prevTransform;

    if (!Number.isFinite(left)) return null;

    const hostCenterX = hostRect.left + hostRect.width / 2;
    const hostCenterY = hostRect.top + hostRect.height / 2;
    return {
      width: right - left,
      height: bottom - top,
      offsetX: (left + right) / 2 - hostCenterX,
      offsetY: (top + bottom) / 2 - hostCenterY,
    };
  };

  const clampTranslation = () => {
    if (!content) return;
    const hostRect = host.getBoundingClientRect();
    const pad = paddingFor(hostRect.width, hostRect.height);
    tx = clampAxis(
      tx,
      content.offsetX,
      content.width,
      hostRect.width,
      scale,
      pad.left,
      pad.right,
    );
    ty = clampAxis(
      ty,
      content.offsetY,
      content.height,
      hostRect.height,
      scale,
      pad.top,
      pad.bottom,
    );
  };

  const recomputeFit = (resnap: boolean) => {
    content = measureContent();
    const hostRect = host.getBoundingClientRect();
    fitScale = computeFitScale(hostRect.width, hostRect.height, content);

    if (resnap) {
      scale = fitScale;
      tx = 0;
      ty = 0;
    }
    clampTranslation();
    apply();
  };

  const zoomAt = (factor: number, clientX: number, clientY: number) => {
    userAdjusted = true;
    const rect = host.getBoundingClientRect();
    const ox = clientX - rect.left - rect.width / 2;
    const oy = clientY - rect.top - rect.height / 2;
    const next = clamp(scale * factor);
    const ratio = next / scale;
    tx = ox - (ox - tx) * ratio;
    ty = oy - (oy - ty) * ratio;
    scale = next;
    clampTranslation();
    apply();
  };

  const distance = () => {
    const [a, b] = [...points.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  host.addEventListener("pointerdown", (event: PointerEvent) => {
    if ((event.target as Element).closest("[data-zoom]")) return;

    points.set(event.pointerId, { x: event.clientX, y: event.clientY });
    moved = 0;

    if (points.size === 1) {
      panBase = { x: event.clientX, y: event.clientY, tx, ty };
      pinchBase = null;
    } else if (points.size === 2) {
      pinchBase = { distance: distance(), scale };
      panBase = null;
    }

    host.setPointerCapture(event.pointerId);
  });

  host.addEventListener("pointermove", (event: PointerEvent) => {
    if (!points.has(event.pointerId)) return;
    points.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (points.size === 1 && panBase) {
      const dx = event.clientX - panBase.x;
      const dy = event.clientY - panBase.y;
      moved = Math.max(moved, Math.hypot(dx, dy));
      if (moved > DRAG_THRESHOLD_PX) userAdjusted = true;
      tx = panBase.tx + dx;
      ty = panBase.ty + dy;
      clampTranslation();
      apply();
    } else if (points.size === 2 && pinchBase && pinchBase.distance > 0) {
      moved = DRAG_THRESHOLD_PX + 1;
      userAdjusted = true;
      scale = clamp(pinchBase.scale * (distance() / pinchBase.distance));
      clampTranslation();
      apply();
    }
  });

  const endPointer = (event: PointerEvent) => {
    points.delete(event.pointerId);

    if (points.size === 0) {
      panBase = null;
      pinchBase = null;
    } else if (points.size === 1) {
      const [remaining] = [...points.values()];
      panBase = { x: remaining.x, y: remaining.y, tx, ty };
      pinchBase = null;
    }

    inner.dataset.dragged = moved > DRAG_THRESHOLD_PX ? "1" : "";
    window.setTimeout(() => {
      inner.dataset.dragged = "";
    }, 60);
  };

  host.addEventListener("pointerup", endPointer);
  host.addEventListener("pointercancel", endPointer);

  host.addEventListener(
    "wheel",
    (event: WheelEvent) => {
      event.preventDefault();
      zoomAt(event.deltaY < 0 ? 1.12 : 0.89, event.clientX, event.clientY);
    },
    { passive: false },
  );

  for (const button of host.querySelectorAll<HTMLElement>("[data-zoom]")) {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const rect = host.getBoundingClientRect();
      const kind = button.dataset.zoom;

      if (kind === "reset") {
        userAdjusted = false;
        scale = fitScale;
        tx = 0;
        ty = 0;
        clampTranslation();
        apply();
      } else {
        zoomAt(
          kind === "in" ? 1.2 : 1 / 1.2,
          rect.left + rect.width / 2,
          rect.top + rect.height / 2,
        );
      }
    });
  }

  recomputeFit(true);
  document.fonts.ready.then(() => recomputeFit(!userAdjusted));

  let resizePending = false;
  const resizeObserver = new ResizeObserver(() => {
    if (resizePending) return;
    resizePending = true;
    requestAnimationFrame(() => {
      resizePending = false;
      recomputeFit(!userAdjusted);
    });
  });
  resizeObserver.observe(host);
}
