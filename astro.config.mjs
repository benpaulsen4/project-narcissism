// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import sitemap from "@astrojs/sitemap";
import { satteri } from "@astrojs/markdown-satteri";
import { newTab } from "./src/lib/links.ts";

export default defineConfig({
  site: "https://benpaulsen.tech",
  output: "static",
  trailingSlash: "never",
  compressHTML: true,
  markdown: {
    processor: satteri({
      features: { smartPunctuation: false },
      hastPlugins: [
        {
          name: "external-links",
          element: {
            filter: ["a"],
            visit(node, ctx) {
              const attributes = newTab(String(node.properties?.href));
              for (const [key, value] of Object.entries(attributes))
                ctx.setProperty(node, key, value);
            },
          },
        },
      ],
    }),
  },
  integrations: [sitemap()],
  vite: { plugins: [tailwindcss()] },
});
