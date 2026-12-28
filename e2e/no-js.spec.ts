import { expect, test } from "@playwright/test";
import { STATUS_WORDS } from "../src/lib/dates";
import { expectActivePanel, NODE_IDS, ROUTES } from "./helpers";

test.use({ javaScriptEnabled: false });

for (const [path, id] of ROUTES) {
  test(`${path} serves its panel active without JavaScript`, async ({
    page,
  }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expectActivePanel(page, id);
  });
}

test("only links to other sites open in a new tab", async ({ page }) => {
  await page.goto("/");
  const links = await page.locator("a[href]").evaluateAll((els) =>
    els.map((el) => ({
      href: el.getAttribute("href")!,
      target: el.getAttribute("target"),
    })),
  );
  const isExternal = ({ href }: { href: string }) => href.startsWith("http");

  const markdownLink = page.locator(".prose-panel a[href^=http]").first();
  await expect(markdownLink).toHaveAttribute("target", "_blank");
  expect(links.filter(isExternal).length).toBeGreaterThan(3);
  for (const link of links)
    expect(link.target, link.href).toBe(isExternal(link) ? "_blank" : null);
});

test("every route serves exactly one h1, on its own panel", async ({
  page,
}) => {
  for (const [path, id] of ROUTES) {
    await page.goto(path);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator(`[data-panel="${id}"] h1`)).toHaveCount(1);
    await expect(page.locator("[data-panel] h2")).toHaveCount(
      NODE_IDS.length - 1,
    );
  }
});

test("every panel's copy is in the DOM on every route", async ({ page }) => {
  await page.goto("/qut");
  await expect(page.locator("[data-panel]")).toHaveCount(NODE_IDS.length);
  await expect(page.locator(".prose-panel")).toHaveText(
    NODE_IDS.map(() => /\S/),
  );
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

test("every sitemap URL is a page's canonical URL", async ({ page }) => {
  const sitemap = await (await page.request.get("/sitemap-0.xml")).text();
  const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(
    ([, url]) => url,
  );

  const canonicals = [];
  for (const [path] of ROUTES) {
    await page.goto(path);
    canonicals.push(
      await page.locator('link[rel="canonical"]').getAttribute("href"),
    );
  }
  expect(urls.sort()).toEqual(canonicals.sort());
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
  await expectActivePanel(page, "gruntify");
});

// Only the desktop map shows the uptime line.
test(
  "the career-years figure is server-rendered and non-empty",
  { tag: "@desktop" },
  async ({ page }) => {
    await page.goto("/");
    const years = page.locator("[data-career-years]");
    await expect(years).toBeVisible();
    const text = (await years.textContent())?.trim() ?? "";
    expect(text.length).toBeGreaterThan(0);
    expect(Number(text)).toBeGreaterThan(0);
  },
);

test("the status word is server-rendered and non-empty on every route", async ({
  page,
}) => {
  for (const [path] of ROUTES) {
    await page.goto(path);
    const status = page.locator("[data-status]").first();
    const text = (await status.textContent())?.trim() ?? "";
    expect(STATUS_WORDS.filter((word) => text.endsWith(word))).toHaveLength(1);
  }
});

test.describe(
  "the reading sheet without JavaScript",
  { tag: "@mobile" },
  () => {
    test("/ serves the map with the sheet closed", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator("[data-sheet]")).toHaveCount(1);
      await expect(page.locator("[data-sheet]")).toBeHidden();
    });

    test("controls that need JavaScript are hidden", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator("[data-map-hint]")).toHaveCount(1);
      await expect(page.locator("[data-hint-pan]")).toBeHidden();
      await expect(page.locator("[data-zoom]")).toHaveCount(3);
      await expect(page.locator("[data-zoom]:visible")).toHaveCount(0);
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

    test("the close control is a real link back to the map", async ({
      page,
    }) => {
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
  },
);
