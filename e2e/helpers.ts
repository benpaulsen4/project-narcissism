import { readdirSync, readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { pathFor } from "../src/lib/graph";

export const NODE_IDS = readdirSync("src/content/nodes")
  .filter((file) => file.endsWith(".md"))
  .map((file) => file.replace(/\.md$/, ""));
export const ROUTES = NODE_IDS.map((id) => [pathFor(id), id] as const);

export const DIMMED_OPACITY = readFileSync(
  "src/styles/global.css",
  "utf8",
).match(/\[data-node\]\[data-dimmed\] > \* \{\s*opacity: ([\d.]+);/)![1];

export async function expectActivePanel(page: Page, id: string) {
  const panel = page.locator(`[data-panel="${id}"]`);
  await expect(page.locator("[data-panel][data-active]")).toHaveCount(1);
  await expect(panel).toHaveAttribute("data-active", "");
  await expect(panel).not.toHaveAttribute("inert");
  await expect(page.locator("[data-panel][inert]")).toHaveCount(
    NODE_IDS.length - 1,
  );
}

export type Box = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};
export const overlaps = (a: Box, b: Box, slack = 0.5) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > slack &&
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > slack;

/** Sends touch points to the mobile map as synthetic pointer events. */
export async function touchMap(page: Page) {
  const map = page.locator('[data-map="mobile"]');
  await page.evaluate(() => document.fonts.ready);
  await map.evaluate((el) => {
    el.setPointerCapture = () => {}; // synthetic pointers cannot be captured
  });
  return (type: string, pointerId: number, clientX: number, clientY: number) =>
    map.dispatchEvent(type, { pointerId, clientX, clientY });
}
