import { expect, test } from "@playwright/test";
import { CORE_ID } from "../src/lib/graph";
import { expectActivePanel } from "./helpers";

test.describe("mobile reading sheet", { tag: "@mobile" }, () => {
  test("the home route renders the sheet closed", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-sheet]")).toHaveCount(1);
    await expect(page.locator("[data-sheet]")).toBeHidden();
  });

  test("the map fills the viewport below the header in portrait", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 393, height: 659 });
    await page.goto("/");

    const map = (await page.locator('[data-map="mobile"]').boundingBox())!;
    const header = (await page.locator("header").boundingBox())!;
    expect(map.height).toBeGreaterThan(500);
    expect(map.y + map.height).toBeGreaterThan(659 - 2);
    expect(map.y).toBeGreaterThanOrEqual(header.height);
  });

  test("the map fills the viewport below the header in landscape", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto("/");

    const map = (await page.locator('[data-map="mobile"]').boundingBox())!;
    expect(map.height).toBeGreaterThan(250);
    expect(map.y + map.height).toBeGreaterThan(390 - 2);
  });

  test("a node route renders the sheet already open", async ({ page }) => {
    await page.goto("/gruntify");
    await expect(page.locator("[data-sheet]")).toBeVisible();
    await expect(page.locator('[data-panel="gruntify"]')).toBeVisible();
  });

  test("tapping a node chip opens the sheet on that node", async ({ page }) => {
    await page.goto("/");
    await page.locator('[data-map="mobile"] [data-node="gruntify"]').tap();

    await expect(page).toHaveURL("/gruntify");
    await expect(page.locator("[data-sheet]")).toBeVisible();
    await expectActivePanel(page, "gruntify");
  });

  test("the close control shuts the sheet and returns to the map", async ({
    page,
  }) => {
    await page.goto("/gruntify");
    await page.locator("[data-sheet-close]").tap();

    await expect(page.locator("[data-sheet]")).toBeHidden();
    await expect(page).toHaveURL("/");
  });

  test("a closing sheet keeps showing the node it was opened on", async ({
    page,
  }) => {
    await page.goto("/gruntify");
    const opacities = await page.evaluate(async () => {
      const opacity = (id: string) =>
        getComputedStyle(document.querySelector(`[data-panel="${id}"]`)!)
          .opacity;
      document.querySelector<HTMLElement>("[data-sheet-close]")!.click();
      await new Promise(requestAnimationFrame);
      return { gruntify: opacity("gruntify"), ben: opacity("ben") };
    });
    expect(opacities).toEqual({ gruntify: "1", ben: "0" });
  });

  test("tapping the space above the sheet closes it", async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 659 });
    await page.goto("/gruntify");

    const surface = (await page.locator("[data-sheet-surface]").boundingBox())!;
    expect(surface.y, "dismiss gap above the sheet").toBeGreaterThan(40);

    await page.touchscreen.tap(196, surface.y / 2);

    await expect(page.locator("[data-sheet]")).toBeHidden();
    await expect(page).toHaveURL("/");
  });

  test("closing is a history entry, so back reopens the node", async ({
    page,
  }) => {
    await page.goto("/");
    await page.locator('[data-map="mobile"] [data-node="gruntify"]').tap();
    await page.locator("[data-sheet-close]").tap();
    await expect(page).toHaveURL("/");

    await page.goBack();

    await expect(page).toHaveURL("/gruntify");
    await expect(page.locator("[data-sheet]")).toBeVisible();
    await expectActivePanel(page, "gruntify");
  });

  test("the core node opens at /#ben", async ({ page }) => {
    await page.goto("/");
    await page.locator('[data-map="mobile"] [data-node="ben"]').tap();

    await expect(page).toHaveURL("/#ben");
    await expect(page.locator("[data-sheet]")).toBeVisible();
    await expectActivePanel(page, CORE_ID);
  });

  test("a cold load of /#ben opens the sheet on the core node", async ({
    page,
  }) => {
    await page.goto("/#ben");
    await expect(page.locator("[data-sheet]")).toBeVisible();
    await expect(page.locator('[data-panel="ben"]')).toBeVisible();
  });

  test("back from /#ben closes the sheet", async ({ page }) => {
    await page.goto("/");
    await page.locator('[data-map="mobile"] [data-node="ben"]').tap();
    await expect(page.locator("[data-sheet]")).toBeVisible();

    await page.goBack();

    await expect(page).toHaveURL("/");
    await expect(page.locator("[data-sheet]")).toBeHidden();
  });

  test("escape closes the sheet", async ({ page }) => {
    await page.goto("/gruntify");
    await page.keyboard.press("Escape");

    await expect(page.locator("[data-sheet]")).toBeHidden();
    await expect(page).toHaveURL("/");
  });

  test("a closed sheet takes its panel out of the tab order", async ({
    page,
  }) => {
    await page.goto("/gruntify");
    await page.locator("[data-sheet-close]").tap();

    await expect(
      page.locator('[data-panel="gruntify"] a').first(),
    ).toBeHidden();
  });

  test("opening the sheet moves focus to its close control", async ({
    page,
  }) => {
    await page.goto("/");
    await page.locator('[data-map="mobile"] [data-node="gruntify"]').tap();
    await expect(page.locator("[data-sheet-close]")).toBeFocused();
  });

  test("the header and map are inert only while the sheet covers them", async ({
    page,
  }) => {
    const covered = page.locator("header[inert], nav[inert]");
    await page.goto("/");
    await expect(covered).toHaveCount(0);

    await page.locator('[data-map="mobile"] [data-node="gruntify"]').tap();
    await expect(covered).toHaveCount(2);

    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(covered).toHaveCount(0);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(covered).toHaveCount(2);

    await page.goBack();
    await expect(covered).toHaveCount(0);
  });

  test("closing returns focus to the chip that opened the sheet", async ({
    page,
  }) => {
    await page.goto("/");
    await page.locator('[data-map="mobile"] [data-node="gruntify"]').tap();
    await page.locator("[data-sheet-close]").tap();
    await expect(
      page.locator('[data-map="mobile"] [data-node="gruntify"]'),
    ).toBeFocused();
  });

  test("back and forward are announced, but taps are not", async ({ page }) => {
    await page.goto("/");
    const announcer = page.locator("[data-announce]");
    const home = await page.title();

    await page.locator('[data-map="mobile"] [data-node="gruntify"]').tap();
    await expect(page.locator("[data-sheet-close]")).toBeFocused();
    await expect(announcer).toHaveText("");
    const gruntify = await page.title();

    await page.goBack();
    await expect(announcer).toHaveText(home);
    await page.goForward();
    await expect(announcer).toHaveText(gruntify);
  });

  test("opening another node from an open sheet swaps the panel", async ({
    page,
  }) => {
    await page.goto("/gruntify");
    await page.locator("[data-sheet-close]").tap();
    await page.locator('[data-map="mobile"] [data-node="deckos"]').tap();

    await expect(page).toHaveURL("/deckos");
    await expectActivePanel(page, "deckos");
  });
});

// Runs in Chromium only: WebKit can leave links out of the tab order.
test(
  "the first Tab on a node route lands in the sheet",
  { tag: "@desktop" },
  async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/gruntify");
    await expect(page.locator("html")).toHaveAttribute("data-js", "");
    await page.keyboard.press("Tab");
    await expect(page.locator("[data-sheet-close]")).toBeFocused();
  },
);

test.describe(
  "desktop panel is untouched by the sheet",
  { tag: "@desktop" },
  () => {
    test("the panel is visible and the close control is not", async ({
      page,
    }) => {
      await page.goto("/");
      await expect(page.locator('[data-panel="ben"]')).toBeVisible();
      await expect(page.locator("[data-sheet-close]")).toHaveCount(1);
      await expect(page.locator("[data-sheet-close]")).toBeHidden();
    });

    test("the panel sits beside the map rather than over it", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/gruntify");

      const map = (await page.locator('[data-map="desktop"]').boundingBox())!;
      const surface = (await page
        .locator("[data-sheet-surface]")
        .boundingBox())!;
      expect(surface.x).toBeGreaterThanOrEqual(map.x + map.width - 1);
      expect(surface.y).toBeLessThan(map.y + 2);
    });

    test("clicking the core node stays on / without a fragment", async ({
      page,
    }) => {
      await page.goto("/gruntify");
      await page.locator('[data-map="desktop"] [data-node="ben"]').click();
      await expect(page).toHaveURL("/");
    });
  },
);
