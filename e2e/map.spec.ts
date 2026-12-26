import { expect, test } from "@playwright/test";
import { CORE_ID, pathFor } from "../src/lib/graph";
import { expectActivePanel, NODE_IDS, overlaps } from "./helpers";

test.describe("map navigation", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop");
  });

  for (const id of NODE_IDS.filter((id) => id !== CORE_ID)) {
    test(`clicking ${id} opens its panel and pushes its URL`, async ({
      page,
    }) => {
      await page.goto("/");
      await page.locator(`[data-node="${id}"]`).first().click();

      await expect(page).toHaveURL(pathFor(id));
      await expectActivePanel(page, id);
    });
  }

  test("navigating does not reload the page", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      (window as unknown as { __kept: boolean }).__kept = true;
    });

    await page.locator('[data-node="watchthis"]').first().click();
    await expect(page).toHaveURL("/watchthis");

    const kept = await page.evaluate(
      () => (window as unknown as { __kept?: boolean }).__kept === true,
    );
    expect(kept).toBe(true);
  });

  test("back and forward restore the right panel", async ({ page }) => {
    await page.goto("/");
    await page.locator('[data-node="deckos"]').first().click();
    await expect(page).toHaveURL("/deckos");

    await page.goBack();
    await expectActivePanel(page, CORE_ID);

    await page.goForward();
    await expectActivePanel(page, "deckos");
  });

  test("selecting a node updates the title, aria-current and history once", async ({
    page,
  }) => {
    await page.goto("/");
    const chip = page.locator('[data-map="desktop"] [data-node="qut"]');
    const start = await page.evaluate(() => history.length);
    const homeTitle = await page.title();
    const title = await page
      .locator('[data-panel="qut"]')
      .getAttribute("data-title");
    await chip.click();
    await chip.click();
    await expect(page).toHaveTitle(title!);
    await expect(chip).toHaveAttribute("aria-current", "page");
    expect(await page.evaluate(() => history.length)).toBe(start + 1);
    await page.goBack();
    await expect(page).toHaveTitle(homeTitle);
    await expect(chip).not.toHaveAttribute("aria-current");
  });

  test("selections are announced, but the initial load is not", async ({
    page,
  }) => {
    await page.goto("/gruntify");
    const announcer = page.locator("[data-announce]");
    await expect(page.locator("html")).toHaveAttribute("data-js", "");
    await expect(announcer).toHaveText("");

    const gruntify = await page.title();
    const qut = await page
      .locator('[data-panel="qut"]')
      .getAttribute("data-title");
    await page.locator('[data-map="desktop"] [data-node="qut"]').click();
    await expect(announcer).toHaveText(qut!);
    await page.goBack();
    await expect(announcer).toHaveText(gruntify);
    await page.goForward();
    await expect(announcer).toHaveText(qut!);
  });

  test("ctrl-click leaves the current page alone", async ({ page }) => {
    await page.goto("/");
    await page
      .locator('[data-map="desktop"] [data-node="qut"]')
      .click({ modifiers: ["ControlOrMeta"] });
    await expect(page).toHaveURL("/");
  });

  test("hovering a node traces its edges with real geometry and visibly dims the rest", async ({
    page,
  }) => {
    await page.goto("/");
    await page.locator('[data-node="watchthis"]').first().hover();

    const traced = page.locator("[data-edge][data-traced]").first();
    await expect(traced).toBeVisible();
    const box = await traced.boundingBox();
    expect(box).not.toBeNull();
    expect((box!.width ?? 0) + (box!.height ?? 0)).toBeGreaterThan(0);

    const dimmed = page.locator('[data-node="gruntify"]').first();
    await expect(dimmed).toHaveAttribute("data-dimmed", "");
    await expect(dimmed.locator("> span").first()).toHaveCSS("opacity", "0.8");

    const related = page.locator('[data-node="frontend"]').first();
    await expect(related.locator("> span").first()).toHaveCSS("opacity", "1");
  });

  test("the footer shows the node and edge counts", async ({ page }) => {
    await page.goto("/");
    const map = page.locator('[data-map="desktop"]');
    const nodes = await map.locator("[data-node]").count();
    const edges = await map.locator("[data-edge]").count();
    await expect(
      map.getByText(`${nodes} nodes · ${edges} edges`),
    ).toBeVisible();
  });

  test("the desktop map renders with a real, non-zero bounding box", async ({
    page,
  }) => {
    await page.goto("/");
    const map = page.locator('[data-map="desktop"]');
    await expect(map).toBeVisible();

    const box = await map.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(100);
    expect(box!.height).toBeGreaterThan(100);

    const chip = page.locator('[data-node="frontend"]').first();
    const chipBox = await chip.boundingBox();
    expect(chipBox).not.toBeNull();
    expect(chipBox!.y).toBeGreaterThanOrEqual(box!.y);
    expect(chipBox!.y).toBeLessThanOrEqual(box!.y + box!.height);
  });

  test("exactly one panel is active and the rest are inert, before and after a client-side swap", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("[data-panel]")).toHaveCount(NODE_IDS.length);
    await expectActivePanel(page, CORE_ID);

    await page.locator('[data-node="qut"]').first().click();
    await expect(page).toHaveURL("/qut");
    await expectActivePanel(page, "qut");
  });
});

test.describe("map geometry away from the two default viewports", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop");
  });

  async function visibleMapGeometry(page: import("@playwright/test").Page) {
    return page.evaluate(() => {
      const box = (el: Element) => el.getBoundingClientRect();
      const isVisible = (el: Element | null) =>
        !!el &&
        getComputedStyle(el).display !== "none" &&
        box(el).width > 0 &&
        box(el).height > 0;

      const desktopMap = document.querySelector('[data-map="desktop"]');
      const mobileMap = document.querySelector('[data-map="mobile"]');
      const rendition = isVisible(desktopMap)
        ? "desktop"
        : isVisible(mobileMap)
          ? "mobile"
          : "neither";
      const mapEl = (rendition === "desktop" ? desktopMap : mobileMap)!;
      const map = box(mapEl);
      const chips = [...mapEl.querySelectorAll("[data-node]")].map((el) => {
        const { left, right, top, bottom } = box(el);
        return {
          id: (el as HTMLElement).dataset.node!,
          rect: { left, right, top, bottom },
        };
      });

      const SLACK = 0.5;

      const escapes: string[] = [];
      for (const chip of chips) {
        const out = Math.max(
          map.left - chip.rect.left,
          chip.rect.right - map.right,
          map.top - chip.rect.top,
          chip.rect.bottom - map.bottom,
        );
        if (out > SLACK) {
          escapes.push(`${chip.id} clipped ${Math.round(out)}px by the map`);
        }
      }

      return { rendition, chips, escapes };
    });
  }

  const WIDTHS_AND_RENDITIONS: Array<[number, "desktop" | "mobile"]> = [
    [320, "mobile"],
    [390, "mobile"],
    [768, "mobile"],
    [800, "mobile"],
    [900, "mobile"],
    [1000, "mobile"],
    [1100, "mobile"],
    [1152, "desktop"],
    [1280, "desktop"],
    [1440, "desktop"],
    [1920, "desktop"],
  ];

  for (const [width, expected] of WIDTHS_AND_RENDITIONS) {
    test(`the ${expected} rendition is visible with no collisions or clipping at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");

      const { rendition, chips, escapes } = await visibleMapGeometry(page);
      const collisions = chips.flatMap((a, i) =>
        chips
          .slice(i + 1)
          .filter((b) => overlaps(a.rect, b.rect))
          .map((b) => `${a.id}/${b.id}`),
      );

      expect(rendition, `visible rendition at ${width}px`).toBe(expected);
      expect(collisions, `chip collisions at ${width}px`).toEqual([]);
      expect(escapes, `chips clipped at ${width}px`).toEqual([]);
    });
  }

  test("desktop chip metrics are capped at the design size from 1280px up, and scale down between 1152 and 1280", async ({
    page,
  }) => {
    const widthOfBenChip = async (width: number) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      return page
        .locator('[data-map="desktop"] [data-node="ben"]')
        .evaluate((el) => el.getBoundingClientRect().width);
    };

    const atDesign = await widthOfBenChip(1280);
    expect(await widthOfBenChip(1920)).toBeCloseTo(atDesign, 1);

    const at1200 = await widthOfBenChip(1200);
    const at1152 = await widthOfBenChip(1152);
    expect(at1200).toBeLessThan(atDesign);
    expect(at1152).toBeLessThan(at1200);
  });

  const MOBILE_BAND_FIT_VIEWPORTS: Array<[number, number]> = [
    [393, 659],
    [640, 360],
    [768, 900],
    [1000, 800],
    [1100, 700],
  ];

  for (const [width, height] of MOBILE_BAND_FIT_VIEWPORTS) {
    test(`the fitted mobile view has zero clipped chips at ${width}x${height}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");

      const { rendition, escapes } = await visibleMapGeometry(page);
      expect(rendition, `visible rendition at ${width}x${height}`).toBe(
        "mobile",
      );
      expect(escapes, `chips clipped at ${width}x${height}`).toEqual([]);
    });
  }

  test("the map refits after a resize with reduced motion", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    await page.setViewportSize({ width: 640, height: 360 });
    await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        ),
    );

    const caption = (await page.locator("[data-map-hint]").boundingBox())!;
    const chip = (await page
      .locator('[data-map="mobile"] [data-node="gruntify"]')
      .boundingBox())!;
    expect(chip.y).toBeGreaterThan(caption.y + caption.height);
  });

  test("dragging far beyond the content cannot strand it off-screen", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 640, height: 360 });
    await page.goto("/");

    const host = page.locator('[data-map="mobile"]');
    const box = (await host.boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;

    for (const [dx, dy] of [
      [-4000, 0],
      [4000, 0],
      [0, -4000],
      [0, 4000],
    ]) {
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + dx, cy + dy, { steps: 10 });
      await page.mouse.up();

      const { content, frame } = await page.evaluate(() => {
        const hostEl = document.querySelector('[data-map="mobile"]')!;
        const { left, right, top, bottom } = hostEl.getBoundingClientRect();
        const rects = [
          ...hostEl.querySelectorAll("[data-map-inner] [data-node]"),
        ].map((el) => el.getBoundingClientRect());
        return {
          content: {
            left: Math.min(...rects.map((r) => r.left)),
            right: Math.max(...rects.map((r) => r.right)),
            top: Math.min(...rects.map((r) => r.top)),
            bottom: Math.max(...rects.map((r) => r.bottom)),
          },
          frame: { left, right, top, bottom },
        };
      });

      expect(
        overlaps(content, frame, 0),
        "content still overlaps the host box",
      ).toBe(true);
    }
  });

  test("the map owns a short landscape phone until a panel is opened (640x360)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 640, height: 360 });
    await page.goto("/");

    const closed = await page.evaluate(() => {
      const host = document
        .querySelector('[data-map="mobile"]')!
        .getBoundingClientRect();
      const sheet = document.querySelector("[data-sheet]")!;
      return {
        mapHeight: host.height,
        mapBottom: host.bottom,
        sheetHidden: getComputedStyle(sheet).visibility === "hidden",
        viewportHeight: window.innerHeight,
      };
    });

    expect(closed.sheetHidden, "sheet hidden on /").toBe(true);
    expect(closed.mapHeight, "map height").toBeGreaterThan(200);
    expect(
      closed.mapBottom,
      "map reaches the bottom of the viewport",
    ).toBeGreaterThan(closed.viewportHeight - 2);
  });

  test("an opened panel is readable on a short landscape phone (640x360)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 640, height: 360 });
    await page.goto("/gruntify");

    const measured = await page.evaluate(() => {
      const panel = document.querySelector("[data-panel][data-active]")!;
      const host = panel.parentElement!;
      return {
        hostHeight: host.getBoundingClientRect().height,
        panelTop: panel.getBoundingClientRect().top,
        panelHeight: panel.getBoundingClientRect().height,
        viewportHeight: window.innerHeight,
      };
    });

    expect(measured.hostHeight, "panel host height").toBeGreaterThan(120);
    expect(measured.panelTop, "active panel top").toBeLessThan(
      measured.viewportHeight,
    );
    expect(measured.panelTop, "active panel top").toBeGreaterThanOrEqual(0);
    expect(measured.panelHeight, "readable panel height").toBeGreaterThan(180);
  });

  test.describe("mobile rendition at 1000px", () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 1000, height: 800 });
      await page.goto("/");
      await expect(page.locator('[data-map="mobile"]')).toBeVisible();
      await expect(page.locator('[data-map="desktop"]')).toBeHidden();
    });

    test("zoom buttons carry their labels and change the map transform", async ({
      page,
    }) => {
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

      const inner = page.locator('[data-map="mobile"] [data-map-inner]');
      const before = await inner.evaluate(
        (el) => getComputedStyle(el).transform,
      );
      await page.locator('[data-zoom="in"]').click();
      const after = await inner.evaluate(
        (el) => getComputedStyle(el).transform,
      );
      expect(after).not.toBe(before);
    });

    test("a mouse can drag the map starting on a node", async ({ page }) => {
      await page.locator('[data-zoom="in"]').click();
      await page.locator('[data-zoom="in"]').click();
      await page.locator('[data-zoom="in"]').click();
      const chip = page.locator('[data-map="mobile"] [data-node="platform"]');
      const from = (await chip.boundingBox())!;
      await page.mouse.move(from.x + 10, from.y + 10);
      await page.mouse.down();
      await page.mouse.move(from.x + 10, from.y - 50, { steps: 10 });
      await page.mouse.up();
      const to = (await chip.boundingBox())!;
      expect(from.y - to.y).toBeGreaterThan(50);
      await expect(page).toHaveURL("/");
    });

    test("a plain click (no drag) on a node opens its panel", async ({
      page,
    }) => {
      await page.locator('[data-map="mobile"] [data-node="gruntify"]').click();
      await expect(page).toHaveURL("/gruntify");
      await expectActivePanel(page, "gruntify");
    });
  });
});
