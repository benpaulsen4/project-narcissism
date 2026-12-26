import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { KIND_STYLE } from "../src/lib/kinds";

const [dark] = readFileSync("src/styles/global.css", "utf8").split("@media");

it.each(Object.entries(KIND_STYLE))(
  "%s uses the same colour in OG images as in the dark theme",
  (_, { dot, hex }) => {
    expect(dark).toContain(`--color-${dot.replace("bg-", "")}: ${hex};`);
  },
);
