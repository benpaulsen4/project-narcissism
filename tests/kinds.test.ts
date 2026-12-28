import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { KIND_STYLE } from "../src/lib/kinds";

const read = (path: string) => readFileSync(path, "utf8");
const [dark, light] = read("src/styles/global.css").split("@media");
const token = (theme: string, name: string) =>
  theme.match(new RegExp(`--color-${name}: (#[0-9a-f]{6});`))![1];

it.each(Object.entries(KIND_STYLE))(
  "%s uses the same colour in OG images as in the dark theme",
  (_, { dot, hex }) => {
    expect(hex).toBe(token(dark, dot.match(/[a-z]+$/)![0]));
  },
);

it("OG images use the dark theme's background and text colours", () => {
  const colours = read("src/pages/og/[node].png.ts").match(/#[0-9a-f]{6}/g);
  expect(colours).toEqual(
    ["canvas", "ink", "muted"].map((name) => token(dark, name)),
  );
});

it("the browser's theme-color matches the header in both themes", () => {
  const metas = read("src/layouts/Base.astro").matchAll(
    /content="(#[0-9a-f]{6})"\s+media="\(prefers-color-scheme: (\w+)\)"/g,
  );
  expect(
    Object.fromEntries([...metas].map(([, hex, theme]) => [theme, hex])),
  ).toEqual({ light: token(light, "panel"), dark: token(dark, "panel") });
});
