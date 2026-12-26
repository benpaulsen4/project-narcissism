// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import sitemap from "@astrojs/sitemap";
import { satteri } from "@astrojs/markdown-satteri";

export default defineConfig({
  site: "https://benpaulsen.tech",
  output: "static",
  trailingSlash: "never",
  compressHTML: true,
  markdown: { processor: satteri({ features: { smartPunctuation: false } }) },
  integrations: [sitemap()],
  vite: { plugins: [tailwindcss()] },
});
