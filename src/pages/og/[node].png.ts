import type { APIRoute, GetStaticPaths } from "astro";
import { readFile } from "node:fs/promises";
import satori from "satori";
import sharp from "sharp";
import { loadNodes } from "../../lib/nodes";

const WIDTH = 1200;
const HEIGHT = 630;

// Hex copies of the theme colours: resvg renders oklch() as black.
const KIND_COLOUR: Record<string, string> = {
  core: "#2bdda4",
  capability: "#8d97a8",
  project: "#2bdda4",
  job: "#f9b64f",
  education: "#bc98f9",
};

export const getStaticPaths = (async () => {
  const nodes = await loadNodes();
  return nodes.map((node) => ({
    params: { node: node.id },
    props: { label: node.label, eyebrow: node.eyebrow, kind: node.kind },
  }));
}) satisfies GetStaticPaths;

const EYEBROW_FONT_SIZE = 26;

// The font has no "→" glyph, so the arrow is drawn as SVG.
const ARROW_HEIGHT = Math.round(EYEBROW_FONT_SIZE * 0.5);
const ARROW_WIDTH = Math.round(ARROW_HEIGHT * (16 / 12));

const FONT_UNITS_PER_EM = 1000;
const FONT_CAP_HEIGHT_UNITS = 700;
const FONT_ASCENDER_UNITS = 984;

const CAP_HEIGHT_PX =
  (FONT_CAP_HEIGHT_UNITS / FONT_UNITS_PER_EM) * EYEBROW_FONT_SIZE;
const ASCENDER_PX =
  (FONT_ASCENDER_UNITS / FONT_UNITS_PER_EM) * EYEBROW_FONT_SIZE;
const ARROW_MARGIN_TOP = ASCENDER_PX - CAP_HEIGHT_PX / 2 - ARROW_HEIGHT / 2;

const arrowIcon = (color: string) => ({
  type: "svg",
  props: {
    viewBox: "0 0 16 12",
    width: ARROW_WIDTH,
    height: ARROW_HEIGHT,
    style: { flexShrink: 0, marginTop: ARROW_MARGIN_TOP },
    children: {
      type: "path",
      props: {
        d: "M0 6H11M7 0L13 6L7 12",
        stroke: color,
        strokeWidth: 2,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        fill: "none",
      },
    },
  },
});

const eyebrowChildren = (eyebrow: string, color: string) => {
  const parts = eyebrow.split("→").map((part) => part.trim());
  const children: unknown[] = [];
  parts.forEach((part, i) => {
    if (part) children.push(part);
    if (i < parts.length - 1) children.push(arrowIcon(color));
  });
  return children;
};

export const GET: APIRoute = async ({ props }) => {
  const { label, eyebrow, kind } = props as {
    label: string;
    eyebrow: string;
    kind: string;
  };

  const fontData = await readFile(
    "node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff",
  );

  const svg = await satori(
    {
      type: "div",
      props: {
        style: {
          width: WIDTH,
          height: HEIGHT,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          background: "#0b0d11",
          padding: 80,
        },
        children: [
          {
            type: "div",
            props: {
              style: {
                display: "flex",
                flexDirection: "row",
                alignItems: "flex-start",
                gap: 10,
                fontSize: EYEBROW_FONT_SIZE,
                letterSpacing: 4,
                color: KIND_COLOUR[kind],
              },
              children: eyebrowChildren(eyebrow, KIND_COLOUR[kind]),
            },
          },
          {
            type: "div",
            props: {
              style: { fontSize: 92, color: "#e6e9ee", marginTop: 24 },
              children: label,
            },
          },
          {
            type: "div",
            props: {
              style: {
                fontSize: 30,
                color: "rgba(230,233,238,0.45)",
                marginTop: 40,
              },
              children: "benpaulsen.tech",
            },
          },
        ],
      },
    },
    {
      width: WIDTH,
      height: HEIGHT,
      embedFont: true,
      fonts: [
        { name: "Space Grotesk", data: fontData, weight: 700, style: "normal" },
      ],
    },
  );

  const png = await sharp(Buffer.from(svg)).png().toBuffer();

  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png" },
  });
};
