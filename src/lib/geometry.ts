export const FIT_SCALE = 0.82;
const MIN_SCALE = 0.5;
const MAX_SCALE = 2.4;

// Top and bottom are larger to clear the caption and zoom buttons in Map.astro.
export const EDGE_PADDING = { top: 24, right: 16, bottom: 44, left: 16 };

// Stops the padding shrinking the map on very short screens.
const MAX_PADDING_SHARE = 0.3;

export const clampScale = (v: number) =>
  Math.max(MIN_SCALE, Math.min(MAX_SCALE, v));

interface EdgePadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export function paddingFor(hostW: number, hostH: number): EdgePadding {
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

export interface ContentBox {
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
}

export function computeFitScale(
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

export function clampAxis(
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

export interface View {
  scale: number;
  tx: number;
  ty: number;
}

/** Zoom so the point (ox, oy), measured from the map's centre, stays put. */
export function zoomAbout(
  view: View,
  scale: number,
  ox: number,
  oy: number,
): View {
  const ratio = scale / view.scale;
  return {
    scale,
    tx: ox - (ox - view.tx) * ratio,
    ty: oy - (oy - view.ty) * ratio,
  };
}
