import { describe, expect, it } from "vitest";
import {
  clampAxis,
  clampScale,
  computeFitScale,
  FIT_SCALE,
  zoomAbout,
} from "../src/lib/geometry";

const content = { width: 400, height: 600, offsetX: 0, offsetY: 0 };

describe("zoomAbout", () => {
  it("keeps the point under the fingers still", () => {
    const before = { scale: 1, tx: 10, ty: -20 };
    const after = zoomAbout(before, 2, 100, 50);
    const at = (v: typeof before) => [
      (100 - v.tx) / v.scale,
      (50 - v.ty) / v.scale,
    ];
    expect(at(after)).toEqual(at(before));
  });
});

describe("clampScale", () => {
  it("stops at both zoom limits", () => {
    expect(clampScale(0.1)).toBe(0.5);
    expect(clampScale(1)).toBe(1);
    expect(clampScale(10)).toBe(2.4);
  });
});

describe("computeFitScale", () => {
  it("never exceeds the design scale", () => {
    expect(computeFitScale(2000, 2000, content)).toBe(FIT_SCALE);
  });

  it("shrinks to fit a short map", () => {
    expect(computeFitScale(800, 300, content)).toBeLessThan(FIT_SCALE);
  });
});

describe("clampAxis", () => {
  it("centres content that fits", () => {
    expect(clampAxis(500, 0, 100, 400, 1, 16, 16)).toBe(0);
  });

  it("stops at the padding when it does not", () => {
    expect(clampAxis(5000, 0, 800, 400, 1, 16, 16)).toBe(216);
  });
});
