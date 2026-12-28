import {
  clampAxis,
  clampScale,
  computeFitScale,
  FIT_SCALE,
  paddingFor,
  zoomAbout,
  type ContentBox,
  type View,
} from "../lib/geometry";

const DRAG_THRESHOLD_PX = 6;
const WHEEL_ZOOM_PER_PX = 0.002;
// Browsers report trackpad pinches as ctrl+wheel with small deltas.
const PINCH_ZOOM_PER_PX = 0.01;
const MAX_WHEEL_STEP = 0.25;
const WHEEL_LINE_PX = 16;

export function initPanZoom(): void {
  const host = document.querySelector<HTMLElement>('[data-map="mobile"]');
  const inner = host?.querySelector<HTMLElement>("[data-map-inner]");
  if (!host || !inner) return;

  let view: View = { scale: FIT_SCALE, tx: 0, ty: 0 };
  let fitScale = FIT_SCALE;
  let userAdjusted = false;
  let content: ContentBox | null = null;

  const points = new Map<number, { x: number; y: number }>();
  let panBase: { x: number; y: number; view: View } | null = null;
  let pinchBase: (ReturnType<typeof pinch> & { view: View }) | null = null;
  let moved = 0;

  const apply = () => {
    inner.style.transform = `translate(${view.tx}px, ${view.ty}px) scale(${view.scale})`;
  };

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
    const { scale } = view;
    view = {
      scale,
      tx: clampAxis(
        view.tx,
        content.offsetX,
        content.width,
        hostRect.width,
        scale,
        pad.left,
        pad.right,
      ),
      ty: clampAxis(
        view.ty,
        content.offsetY,
        content.height,
        hostRect.height,
        scale,
        pad.top,
        pad.bottom,
      ),
    };
  };

  const recomputeFit = (resnap: boolean) => {
    content = measureContent();
    const hostRect = host.getBoundingClientRect();
    fitScale = computeFitScale(hostRect.width, hostRect.height, content);

    if (resnap) view = { scale: fitScale, tx: 0, ty: 0 };
    clampTranslation();
    apply();
  };

  const zoomAt = (factor: number, clientX: number, clientY: number) => {
    userAdjusted = true;
    const rect = host.getBoundingClientRect();
    const ox = clientX - rect.left - rect.width / 2;
    const oy = clientY - rect.top - rect.height / 2;
    view = zoomAbout(view, clampScale(view.scale * factor), ox, oy);
    clampTranslation();
    apply();
  };

  const pinch = () => {
    const [a, b] = [...points.values()];
    const rect = host.getBoundingClientRect();
    return {
      distance: Math.hypot(a.x - b.x, a.y - b.y),
      x: (a.x + b.x) / 2 - rect.left - rect.width / 2,
      y: (a.y + b.y) / 2 - rect.top - rect.height / 2,
    };
  };

  const startGesture = () => {
    const [first] = [...points.values()];
    panBase = points.size === 1 ? { ...first, view } : null;
    pinchBase = points.size === 2 ? { ...pinch(), view } : null;
  };

  host.addEventListener("pointerdown", (event: PointerEvent) => {
    if ((event.target as Element).closest("[data-zoom]")) return;

    points.set(event.pointerId, { x: event.clientX, y: event.clientY });
    moved = 0;
    startGesture();
    host.setPointerCapture(event.pointerId);
  });

  host.addEventListener("pointermove", (event: PointerEvent) => {
    if (!points.has(event.pointerId)) return;
    points.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (panBase) {
      const dx = event.clientX - panBase.x;
      const dy = event.clientY - panBase.y;
      moved = Math.max(moved, Math.hypot(dx, dy));
      if (moved > DRAG_THRESHOLD_PX) userAdjusted = true;
      view = {
        ...panBase.view,
        tx: panBase.view.tx + dx,
        ty: panBase.view.ty + dy,
      };
      clampTranslation();
      apply();
    } else if (pinchBase && pinchBase.distance > 0) {
      moved = DRAG_THRESHOLD_PX + 1;
      userAdjusted = true;
      const now = pinch();
      const scale = clampScale(
        pinchBase.view.scale * (now.distance / pinchBase.distance),
      );
      view = zoomAbout(pinchBase.view, scale, pinchBase.x, pinchBase.y);
      view.tx += now.x - pinchBase.x;
      view.ty += now.y - pinchBase.y;
      clampTranslation();
      apply();
    }
  });

  const endPointer = (event: PointerEvent) => {
    points.delete(event.pointerId);
    startGesture();

    inner.dataset.dragged = moved > DRAG_THRESHOLD_PX ? "1" : "";
    window.setTimeout(() => {
      inner.dataset.dragged = "";
    }, 60);
  };

  host.addEventListener("pointerup", endPointer);
  host.addEventListener("pointercancel", endPointer);
  // Chips are links, which browsers drag natively.
  host.addEventListener("dragstart", (event) => event.preventDefault());

  const wheelPixels = ({ deltaY, deltaMode }: WheelEvent) => {
    if (deltaMode === WheelEvent.DOM_DELTA_LINE) return deltaY * WHEEL_LINE_PX;
    if (deltaMode === WheelEvent.DOM_DELTA_PAGE)
      return deltaY * host.clientHeight;
    return deltaY;
  };

  host.addEventListener(
    "wheel",
    (event: WheelEvent) => {
      event.preventDefault();
      const perPx = event.ctrlKey ? PINCH_ZOOM_PER_PX : WHEEL_ZOOM_PER_PX;
      const step = Math.max(
        -MAX_WHEEL_STEP,
        Math.min(MAX_WHEEL_STEP, -wheelPixels(event) * perPx),
      );
      zoomAt(Math.exp(step), event.clientX, event.clientY);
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
        view = { scale: fitScale, tx: 0, ty: 0 };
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
