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

describe.each([
  ["dark", dark],
  ["light", light],
])("%s theme", (_, theme) => {
  const contrast = (a: string, b: string) => {
    const [low, high] = [a, b]
      .map((t) =>
        luminance(theme.match(new RegExp(`--color-${t}: #([0-9a-f]{6})`))![1]),
      )
      .sort((x, y) => x - y);
    return (high + 0.05) / (low + 0.05);
  };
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
  it("links and buttons are readable", () => {
    expect(contrast("accent", "panel")).toBeGreaterThan(4.5);
    expect(contrast("accent", "depth-1")).toBeGreaterThan(4.5);
    expect(contrast("on-accent", "accent")).toBeGreaterThan(4.5);
  });
});
