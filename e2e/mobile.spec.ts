import { expect, test } from "@playwright/test";
import { EDGE_PADDING } from "../src/lib/geometry";
import { expectActivePanel } from "./helpers";

function scaleOf(matrix: string): number {
  const match = matrix.match(/matrix\(([^,]+),/);
  if (!match) throw new Error(`unexpected transform: ${matrix}`);
  return Number(match[1]);
}

test.describe("mobile map", { tag: "@mobile" }, () => {
  test("the mobile map is the visible instance and the desktop instance is not", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator('[data-map="mobile"]')).toBeVisible();
    await expect(page.locator('[data-map="desktop"]')).toBeHidden();

    const box = await page.locator('[data-map="mobile"]').boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(50);
    expect(box!.height).toBeGreaterThan(50);
  });

  test("mobile starts fitted at scale(0.82)", async ({ page }) => {
    await page.goto("/");
    const inner = page.locator('[data-map="mobile"] [data-map-inner]');
    const transform = await inner.evaluate(
      (el) => getComputedStyle(el).transform,
    );
    expect(scaleOf(transform)).toBeCloseTo(0.82, 2);
  });

  test("zoom in increases scale and Fit map returns to exactly the fitted scale", async ({
    page,
  }) => {
    await page.goto("/");
    const inner = page.locator('[data-map="mobile"] [data-map-inner]');

    const start = scaleOf(
      await inner.evaluate((el) => getComputedStyle(el).transform),
    );
    expect(start).toBeCloseTo(0.82, 2);

    await page.locator('[data-zoom="in"]').click();
    const zoomedIn = scaleOf(
      await inner.evaluate((el) => getComputedStyle(el).transform),
    );
    expect(zoomedIn).toBeGreaterThan(start);

    await page.locator('[data-zoom="out"]').click();
    await page.locator('[data-zoom="out"]').click();
    const zoomedOut = scaleOf(
      await inner.evaluate((el) => getComputedStyle(el).transform),
    );
    expect(zoomedOut).toBeLessThan(start);

    await page.locator('[data-zoom="reset"]').click();
    const fitted = scaleOf(
      await inner.evaluate((el) => getComputedStyle(el).transform),
    );
    expect(fitted).toBeCloseTo(0.82, 2);
  });

  test("zoom buttons carry the expected accessible labels", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator('[data-zoom="out"]')).toHaveAttribute(
      "aria-label",
      "Zoom out",
    );
    await expect(page.locator('[data-zoom="reset"]')).toHaveAttribute(
      "aria-label",
      "Fit map",
    );
    await expect(page.locator('[data-zoom="in"]')).toHaveAttribute(
      "aria-label",
      "Zoom in",
    );
  });

  test("pinching zooms about the fingers", async ({ page }) => {
    await page.goto("/");
    const drift = await page.locator('[data-map="mobile"]').evaluate((map) => {
      map.setPointerCapture = () => {}; // synthetic pointers cannot be captured
      const chip = map.querySelector('[data-node="backend"]')!;
      const centre = () => {
        const r = chip.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width };
      };
      const send = (type: string, id: number, x: number, y: number) =>
        map.dispatchEvent(
          new PointerEvent(type, {
            pointerId: id,
            clientX: x,
            clientY: y,
            bubbles: true,
          }),
        );
      const a = centre();
      send("pointerdown", 1, a.x - 30, a.y);
      send("pointerdown", 2, a.x + 30, a.y);
      send("pointermove", 1, a.x - 75, a.y);
      send("pointermove", 2, a.x + 75, a.y);
      const b = centre();
      return {
        x: Math.abs(b.x - a.x),
        y: Math.abs(b.y - a.y),
        grew: b.w / a.w,
      };
    });
    expect(drift.grew).toBeGreaterThan(2);
    expect(drift.x).toBeLessThan(3);
    expect(drift.y).toBeLessThan(3);
  });

  test("lifting one finger after a pinch carries on as a pan", async ({
    page,
  }) => {
    await page.goto("/");
    const chip = await page.locator('[data-map="mobile"]').evaluate((map) => {
      map.setPointerCapture = () => {}; // synthetic pointers cannot be captured
      const node = map.querySelector('[data-node="backend"]')!;
      const position = () => {
        const { x, y } = node.getBoundingClientRect();
        return { x, y };
      };
      const send = (type: string, id: number, x: number, y: number) =>
        map.dispatchEvent(
          new PointerEvent(type, {
            pointerId: id,
            clientX: x,
            clientY: y,
            bubbles: true,
          }),
        );
      const r = map.getBoundingClientRect();
      const cx = r.x + r.width / 2;
      const cy = r.y + r.height / 2;
      send("pointerdown", 1, cx - 30, cy);
      send("pointerdown", 2, cx + 30, cy);
      send("pointermove", 1, cx - 75, cy);
      send("pointermove", 2, cx + 75, cy);
      const pinched = position();
      send("pointerup", 2, cx + 75, cy);
      const lifted = position();
      send("pointermove", 1, cx - 55, cy - 15);
      return { pinched, lifted, panned: position() };
    });
    expect(chip.lifted).toEqual(chip.pinched);
    expect(chip.panned.x - chip.lifted.x).toBeCloseTo(20, 1);
    expect(chip.panned.y - chip.lifted.y).toBeCloseTo(-15, 1);
  });

  test("a pinch then a viewport resize keeps the zoom level", async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const map = page.locator('[data-map="mobile"]');
    const inner = map.locator("[data-map-inner]");
    const scale = async () =>
      scaleOf(await inner.evaluate((el) => getComputedStyle(el).transform));

    const fitted = await scale();
    await map.evaluate((el) => {
      el.setPointerCapture = () => {}; // synthetic pointers cannot be captured
      const send = (type: string, id: number, x: number) =>
        el.dispatchEvent(
          new PointerEvent(type, { pointerId: id, clientX: x, clientY: 300 }),
        );
      send("pointerdown", 1, 150);
      send("pointerdown", 2, 210);
      send("pointermove", 2, 240);
      send("pointerup", 1, 150);
      send("pointerup", 2, 240);
    });
    const pinched = await scale();
    expect(pinched).toBeGreaterThan(fitted);

    await page.setViewportSize({ width: 844, height: 390 });
    // The refit runs a frame after the resize is observed.
    await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => requestAnimationFrame(done)),
          ),
        ),
    );
    expect(await scale()).toBeCloseTo(pinched, 5);
  });

  test("rotating the phone refits every chip inside the map", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    await page.setViewportSize({ width: 844, height: 390 });

    const escaped = () =>
      page.locator('[data-map="mobile"]').evaluate((map) => {
        const frame = map.getBoundingClientRect();
        return [...map.querySelectorAll<HTMLElement>("[data-node]")]
          .filter((chip) => {
            const r = chip.getBoundingClientRect();
            return (
              r.left < frame.left - 0.5 ||
              r.right > frame.right + 0.5 ||
              r.top < frame.top - 0.5 ||
              r.bottom > frame.bottom + 0.5
            );
          })
          .map((chip) => chip.dataset.node);
      });
    await expect.poll(escaped).toEqual([]);
  });

  test("tapping a node opens its panel", async ({ page }) => {
    await page.goto("/");
    await page.locator('[data-map="mobile"] [data-node="gruntify"]').tap();
    await expect(page).toHaveURL("/gruntify");
    await expectActivePanel(page, "gruntify");
  });

  for (const [edge, dx, dy] of [
    ["left", 900, 0],
    ["right", -900, 0],
    ["top", 0, 900],
    ["bottom", 0, -900],
  ] as const) {
    test(`panning to the ${edge} stops short of the map edge`, async ({
      page,
    }) => {
      await page.goto("/");
      const box = (await page.locator('[data-map="mobile"]').boundingBox())!;
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;

      await page.locator('[data-zoom="in"]').click();
      await page.locator('[data-zoom="in"]').click();

      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + dx, cy + dy, { steps: 10 });
      await page.mouse.up();

      const inset = await page.evaluate(() => {
        const host = document.querySelector('[data-map="mobile"]')!;
        const h = host.getBoundingClientRect();
        const chips = [
          ...host.querySelectorAll("[data-map-inner] [data-node]"),
        ].map((el) => el.getBoundingClientRect());
        const content = {
          left: Math.min(...chips.map((r) => r.left)),
          right: Math.max(...chips.map((r) => r.right)),
          top: Math.min(...chips.map((r) => r.top)),
          bottom: Math.max(...chips.map((r) => r.bottom)),
        };
        return {
          left: content.left - h.left,
          right: h.right - content.right,
          top: content.top - h.top,
          bottom: h.bottom - content.bottom,
          overflowsX: content.right - content.left > h.width,
          overflowsY: content.bottom - content.top > h.height,
        };
      });

      const overflows =
        edge === "left" || edge === "right"
          ? inset.overflowsX
          : inset.overflowsY;
      expect(overflows, `content overflows the map on the ${edge} axis`).toBe(
        true,
      );

      expect(inset[edge], `${edge} inset at the pan limit`).toBeGreaterThan(
        EDGE_PADDING[edge] - 2,
      );
      expect(inset[edge], `${edge} inset at the pan limit`).toBeLessThan(
        EDGE_PADDING[edge] + 2,
      );
    });
  }

  test("dragging the map does not open a node", async ({ page }) => {
    await page.goto("/");
    const node = page.locator('[data-map="mobile"] [data-node="deckos"]');
    const box = (await node.boundingBox())!;

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      box.x + box.width / 2 - 90,
      box.y + box.height / 2 + 40,
      {
        steps: 10,
      },
    );
    await page.mouse.up();

    await expect(page).toHaveURL("/");
  });
});

test.describe("the tap prompt", { tag: "@mobile" }, () => {
  test("the map opens showing the pan and zoom caption", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-hint-pan]")).toBeVisible();
    await expect(page.locator("[data-hint-tap]")).toBeHidden();
  });

  test("the prompt takes over after a few seconds with nothing open", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto("/");
    await page.clock.fastForward(5000);
    await expect(page.locator("[data-hint-tap]")).toBeVisible();
    await expect(page.locator("[data-hint-pan]")).toBeHidden();
  });

  test("the swap does not move or resize the caption", async ({ page }) => {
    await page.clock.install();
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const caption = page.locator("[data-map-hint]");
    const before = (await caption.boundingBox())!;

    await page.clock.fastForward(5000);
    await expect(page.locator("[data-hint-tap]")).toBeVisible();
    const after = (await caption.boundingBox())!;

    expect(after.x, "caption x").toBeCloseTo(before.x, 0);
    expect(after.y, "caption y").toBeCloseTo(before.y, 0);
    expect(after.width, "caption width").toBeCloseTo(before.width, 0);
    expect(after.height, "caption height").toBeCloseTo(before.height, 0);
  });

  test("a node route never prompts, because its panel is already open", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto("/gruntify");
    await page.clock.fastForward(5000);
    await expect(page.locator("[data-hint-tap]")).toBeHidden();
    await expect(page.locator("[data-hint-pan]")).toBeVisible();
  });

  test("opening a node retires the prompt for the rest of the page", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto("/");
    await page.clock.fastForward(5000);
    await expect(page.locator("[data-hint-tap]")).toBeVisible();

    await page.locator('[data-map="mobile"] [data-node="gruntify"]').tap();
    await expect(page.locator("[data-hint-tap]")).toBeHidden();

    await page.locator("[data-sheet-close]").tap();
    await page.clock.fastForward(5000);
    await expect(page.locator("[data-hint-tap]")).toBeHidden();
    await expect(page.locator("[data-hint-pan]")).toBeVisible();
  });

  test("a reload arms the prompt again", async ({ page }) => {
    await page.clock.install();
    await page.goto("/");
    await page.locator('[data-map="mobile"] [data-node="gruntify"]').tap();
    await page.locator("[data-sheet-close]").tap();
    await expect(page.locator("[data-hint-tap]")).toBeHidden();

    await page.reload();

    await page.clock.fastForward(5000);
    await expect(page.locator("[data-hint-tap]")).toBeVisible();
  });
});
