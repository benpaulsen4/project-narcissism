import { expect, test } from "@playwright/test";
import { STATUS_WORDS } from "../src/lib/dates";
import { overlaps, type Box } from "./helpers";

test.describe("map spacing", { tag: "@desktop" }, () => {
  async function furnitureCollisions(page: import("@playwright/test").Page) {
    const { chips, overlays } = await page.evaluate(() => {
      const map = document.querySelector('[data-map="desktop"]')!;
      const inner = map.querySelector("[data-map-inner]")!;
      const toBox = (el: Element) => {
        const { left, right, top, bottom } = el.getBoundingClientRect();
        return { left, right, top, bottom };
      };
      const chips = [...inner.querySelectorAll("[data-node]")].map((el) => ({
        id: (el as HTMLElement).dataset.node!,
        rect: toBox(el),
      }));

      const overlays: Array<{ label: string; rect: Box }> = [];
      for (const child of map.children) {
        if (child.hasAttribute("data-map-inner")) continue;
        for (const el of [child, ...child.querySelectorAll("*")]) {
          const hasText = [...el.childNodes].some(
            (node) => node.nodeType === 3 && node.textContent!.trim(),
          );
          if (!hasText) continue;
          const { width, height } = el.getBoundingClientRect();
          if (width === 0 || height === 0) continue;
          overlays.push({
            label: (el.textContent ?? "").trim().slice(0, 24),
            rect: toBox(el),
          });
        }
      }

      return { chips, overlays };
    });

    const hits = chips.flatMap((chip) =>
      overlays
        .filter((overlay) => overlaps(chip.rect, overlay.rect))
        .map((overlay) => `${chip.id} over "${overlay.label}"`),
    );
    return { overlayCount: overlays.length, hits };
  }

  const DESKTOP_VIEWPORTS: Array<[number, number]> = [
    [1152, 640],
    [1280, 660],
    [1366, 660],
    [1440, 720],
    [1440, 900],
    [1920, 1080],
  ];

  for (const [width, height] of DESKTOP_VIEWPORTS) {
    test(`no chip sits on the map's overlay text at ${width}x${height}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");

      const { overlayCount, hits } = await furnitureCollisions(page);

      expect(overlayCount, "map overlay elements found").toBeGreaterThan(3);
      expect(hits, `chips over map furniture at ${width}x${height}`).toEqual(
        [],
      );
    });
  }

  const LONGEST_DESIGNED = "projecting";
  const LONGEST_POSSIBLE = STATUS_WORDS.reduce<string>(
    (longest, word) => (word.length > longest.length ? word : longest),
    "",
  );

  for (const [label, width, height, prefix] of [
    ["desktop", 1280, 900, "brisbane · currently "],
    ["mobile", 393, 659, "currently "],
  ] as const) {
    test(`the longest status word cannot widen the core chip (${label})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");

      const mapId =
        label === "desktop" ? '[data-map="desktop"]' : '[data-map="mobile"]';
      const chip = page.locator(`${mapId} [data-node="ben"]`);

      const status = chip.locator("[data-status]");
      const measure = async (word: string) => {
        await status.evaluate((el, text) => {
          el.textContent = text;
        }, `${prefix}${word}`);
        return (await chip.boundingBox())!;
      };

      const designed = await measure(LONGEST_DESIGNED);
      const longest = await measure(LONGEST_POSSIBLE);

      expect(longest.width, "core chip width with the long status").toBeCloseTo(
        designed.width,
        0,
      );
      expect(
        longest.height,
        "core chip height with the long status",
      ).toBeGreaterThan(designed.height);
    });
  }

  for (const [label, width, height] of [
    ["desktop", 1280, 900],
    ["mobile", 393, 659],
  ] as const) {
    test(`no chip meta line wraps (${label})`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");

      const wrapped = await page.evaluate(
        (mapId) => {
          const map = document.querySelector(mapId)!;
          const out: string[] = [];
          for (const chip of map.querySelectorAll("[data-node]")) {
            if ((chip as HTMLElement).dataset.kind === "core") continue;
            const meta =
              chip.querySelector("[data-dot]")!.parentElement!
                .nextElementSibling;
            if (!meta) continue;
            const lineHeight = parseFloat(getComputedStyle(meta).lineHeight);
            const height = meta.getBoundingClientRect().height;
            if (height > lineHeight * 1.5) {
              out.push(
                `${(chip as HTMLElement).dataset.node}: ${meta.textContent?.trim()}`,
              );
            }
          }
          return out;
        },
        label === "desktop" ? '[data-map="desktop"]' : '[data-map="mobile"]',
      );

      expect(wrapped, `chip meta lines wrapping (${label})`).toEqual([]);
    });
  }
});

test.describe("header", { tag: "@desktop" }, () => {
  const HEADER_WIDTHS = [320, 1023, 1024];

  for (const width of HEADER_WIDTHS) {
    test(`the header is a single row that fits at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");

      const result = await page.evaluate(() => {
        const header = document.querySelector("header")!;
        const kids = [...header.children].map((el) =>
          el.getBoundingClientRect(),
        );
        const centre = (r: DOMRect) => r.top + r.height / 2;
        return {
          rows: kids.length,
          stacked: Math.abs(centre(kids[0]) - centre(kids[1])) > 2,
          overflows: header.scrollWidth > header.clientWidth + 1,
          bodyOverflows:
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth + 1,
          height: header.getBoundingClientRect().height,
        };
      });

      expect(result.rows, "header groups").toBe(2);
      expect(result.stacked, `header stacked at ${width}px`).toBe(false);
      expect(result.overflows, `header overflows at ${width}px`).toBe(false);
      expect(result.bodyOverflows, `page scrolls sideways at ${width}px`).toBe(
        false,
      );
      expect(result.height, `header height at ${width}px`).toBeLessThanOrEqual(
        64,
      );
    });
  }
});

test.describe("the mobile map's legend", { tag: "@desktop" }, () => {
  const VIEWPORTS: Array<[number, number]> = [
    [320, 720],
    [375, 812],
    [1151, 700],
  ];

  for (const [width, height] of VIEWPORTS) {
    test(`the legend clears the zoom controls at ${width}x${height}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");

      const measured = await page.evaluate(() => {
        const mapEl = document.querySelector('[data-map="mobile"]');
        const legendEl = document.querySelector(
          '[data-map="mobile"] [data-legend]',
        );
        const zoomEl = document.querySelector(
          '[data-map="mobile"] [data-zoom-controls]',
        );
        if (!mapEl || !legendEl || !zoomEl) return null;

        const map = mapEl.getBoundingClientRect();
        const legend = legendEl.getBoundingClientRect();
        const toBox = ({ left, right, top, bottom }: DOMRect) => ({
          left,
          right,
          top,
          bottom,
        });

        return {
          legend: toBox(legend),
          zoom: toBox(zoomEl.getBoundingClientRect()),
          insideMap:
            legend.left >= map.left - 0.5 &&
            legend.right <= map.right + 0.5 &&
            legend.bottom <= map.bottom + 0.5 &&
            legend.top >= map.top - 0.5,
          fromLeft: legend.left - map.left,
          fromBottom: map.bottom - legend.bottom,
          height: legend.height,
        };
      });

      expect(
        measured,
        "legend and zoom controls inside the mobile map",
      ).not.toBeNull();
      expect(
        overlaps(measured!.legend, measured!.zoom),
        `legend overlaps the zoom controls at ${width}x${height}`,
      ).toBe(false);
      expect(measured!.insideMap, "legend inside the map box").toBe(true);
      expect(
        measured!.fromLeft,
        "legend inset from the map's left",
      ).toBeLessThan(24);
      expect(
        measured!.fromBottom,
        "legend inset from the map's bottom",
      ).toBeLessThan(24);
      expect(
        measured!.fromBottom + measured!.height,
        "legend's total footprint above the map's bottom edge",
      ).toBeLessThan(44);
    });
  }
});

test.describe("panel screenshots", { tag: "@desktop" }, () => {
  test("the screenshot renders and fits its panel on a phone", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 393, height: 812 });
    await page.goto("/deckos");

    const panel = page.locator('[data-panel="deckos"]');
    const box = (await panel.locator("img").boundingBox())!;
    expect(box.width).toBeGreaterThan(330);
    expect(box.width).toBeLessThanOrEqual((await panel.boundingBox())!.width);
  });
});
