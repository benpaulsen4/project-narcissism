import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/styles/global.css", "utf8");
const [dark, light] = css.split("@media (prefers-color-scheme: light)");

const luminance = (hex: string) => {
  const [r, g, b] = [0, 2, 4]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const dimmed = Number(
  css.match(/\[data-node\]\[data-dimmed\] > \* \{\s*opacity: ([\d.]+);/)![1],
);

describe.each([
  ["dark", dark],
  ["light", light],
])("%s theme", (_, theme) => {
  const hex = (token: string) =>
    theme.match(new RegExp(`--color-${token}: #([0-9a-f]{6})`))![1];
  const ratio = (a: string, b: string) => {
    const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (high + 0.05) / (low + 0.05);
  };
  const contrast = (a: string, b: string) => ratio(hex(a), hex(b));
  const blend = (top: string, bottom: string, alpha: number) =>
    [0, 2, 4]
      .map((i) => {
        const [a, b] = [top, bottom].map((c) =>
          parseInt(c.slice(i, i + 2), 16),
        );
        return Math.round(a * alpha + b * (1 - alpha))
          .toString(16)
          .padStart(2, "0");
      })
      .join("");
  const map = ["depth-1", "depth-2", "depth-3"];

  it.each([...map, "canvas", "panel", "chip"])(
    "text is readable on %s",
    (background) => {
      for (const text of ["ink", "muted"])
        expect(contrast(text, background)).toBeGreaterThan(4.5);
    },
  );
  it.each(map)("edges are visible on %s", (background) => {
    expect(contrast("edge", background)).toBeGreaterThan(3);
  });
  it("dimmed chip text stays legible", () => {
    const text = blend(hex("muted"), hex("depth-2"), dimmed);
    expect(ratio(text, hex("depth-2"))).toBeGreaterThanOrEqual(3.8);
  });
  it("links and buttons are readable", () => {
    expect(contrast("accent", "panel")).toBeGreaterThan(4.5);
    expect(contrast("accent", "depth-1")).toBeGreaterThan(4.5);
    expect(contrast("on-accent", "accent")).toBeGreaterThan(4.5);
  });
});
