import { expect, test } from "@playwright/test";

test.use({ javaScriptEnabled: false });

const ROUTES = [
  ["/", "ben"],
  ["/frontend", "frontend"],
  ["/backend", "backend"],
  ["/platform", "platform"],
  ["/product", "product"],
  ["/deckos", "deckos"],
  ["/watchthis", "watchthis"],
  ["/api-workshop", "api-workshop"],
  ["/imperfections", "imperfections"],
  ["/gruntify", "gruntify"],
  ["/qut", "qut"],
] as const;

for (const [path, id] of ROUTES) {
  test(`${path} serves its panel active without JavaScript`, async ({
    page,
  }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator(`[data-panel="${id}"]`)).toHaveAttribute(
      "data-active",
      "",
    );
  });
}

test("every route serves exactly one h1, on its own panel", async ({
  page,
}) => {
  for (const [path, id] of ROUTES) {
    await page.goto(path);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator(`[data-panel="${id}"] h1`)).toHaveCount(1);
    await expect(page.locator("[data-panel] h2")).toHaveCount(10);
  }
});

test("every panel's copy is in the DOM on every route", async ({ page }) => {
  await page.goto("/qut");
  await expect(page.locator("[data-panel]")).toHaveCount(11);
  await expect(
    page.locator('[data-panel="watchthis"]', {
      hasText: "TMDB data underneath",
    }),
  ).toHaveCount(1);
});

test("the 404 page is noindex and claims no canonical URL", async ({
  page,
}) => {
  await page.goto("/404");
  await expect(
    page.locator('head meta[name="robots"][content="noindex"]'),
  ).toHaveCount(1);
  await expect(page.locator('head link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator('main a[href="/"]')).toHaveCount(1);
});

test("node chips are real links without JavaScript", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('[data-node="deckos"]').first()).toHaveAttribute(
    "href",
    "/deckos",
  );
});

test("clicking a node chip with JavaScript off performs a real navigation", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('[data-node="gruntify"]:visible').click();

  await expect(page).toHaveURL("/gruntify");
  await expect(page.locator('[data-panel="gruntify"]')).toHaveAttribute(
    "data-active",
    "",
  );
});

test("the career-years figure is server-rendered and non-empty", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "the uptime footer line only renders visibly on the desktop map",
  );

  await page.goto("/");
  const years = page.locator("[data-career-years]");
  await expect(years).toBeVisible();
  const text = (await years.textContent())?.trim() ?? "";
  expect(text.length).toBeGreaterThan(0);
  expect(Number(text)).toBeGreaterThan(0);
});

test("the status word is server-rendered and non-empty on every route", async ({
  page,
}) => {
  for (const [path] of ROUTES) {
    await page.goto(path);
    const status = page.locator("[data-status]").first();
    const text = (await status.textContent())?.trim() ?? "";
    expect(text.length).toBeGreaterThan(0);
    expect(text).toContain("currently");
  }
});

test.describe("the reading sheet without JavaScript", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(
      testInfo.project.name !== "mobile",
      "the sheet is the mobile rendition of the panel",
    );
  });

  test("/ serves the map with the sheet closed", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-sheet]")).toHaveCount(1);
    await expect(page.locator("[data-sheet]")).toBeHidden();
  });

  test("a node route serves its sheet open", async ({ page }) => {
    await page.goto("/gruntify");
    await expect(page.locator("[data-sheet]")).toBeVisible();
    await expect(page.locator('[data-panel="gruntify"]')).toBeVisible();
  });

  test("/#ben opens the core node's sheet", async ({ page }) => {
    await page.goto("/#ben");
    await expect(page.locator("[data-sheet]")).toBeVisible();
    await expect(page.locator('[data-panel="ben"]')).toBeVisible();
  });

  test("the core node's chip links to the fragment that opens it", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.locator('[data-map="mobile"] [data-node="ben"]'),
    ).toHaveAttribute("href", "/#ben");
  });

  test("the close control is a real link back to the map", async ({ page }) => {
    await page.goto("/gruntify");
    await page.locator("[data-sheet-close]").click();

    await expect(page).toHaveURL("/");
    await expect(page.locator("[data-sheet]")).toBeHidden();
  });

  test("the close control also clears the fragment", async ({ page }) => {
    await page.goto("/#ben");
    await page.locator("[data-sheet-close]").click();

    await expect(page.locator("[data-sheet]")).toBeHidden();
  });
});
