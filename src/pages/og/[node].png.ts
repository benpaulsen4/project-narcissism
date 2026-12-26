import type { APIRoute, GetStaticPaths } from "astro";
import { readFile } from "node:fs/promises";
import satori from "satori";
import sharp from "sharp";
import type { NodeKind } from "../../lib/graph";
import { KIND_STYLE } from "../../lib/kinds";
import { loadNodes } from "../../lib/nodes";

const WIDTH = 1200;
const HEIGHT = 630;

export const getStaticPaths = (async () => {
  const nodes = await loadNodes();
  return nodes.map((node) => ({
    params: { node: node.id },
    props: { label: node.label, eyebrow: node.eyebrow, kind: node.kind },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const { label, eyebrow, kind } = props as {
    label: string;
    eyebrow: string;
    kind: NodeKind;
  };
  const { hex } = KIND_STYLE[kind];

  const fontData = await readFile(
    "node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff",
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
          background: "#0f2a2f",
          padding: 80,
        },
        children: [
          {
            type: "div",
            props: {
              style: { fontSize: 32, color: hex },
              children: eyebrow,
            },
          },
          {
            type: "div",
            props: {
              style: { fontSize: 92, color: "#f1f5f2", marginTop: 24 },
              children: label,
            },
          },
          {
            type: "div",
            props: {
              style: {
                fontSize: 30,
                color: "#b9ccc7",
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
        { name: "IBM Plex Sans", data: fontData, weight: 600, style: "normal" },
      ],
    },
  );

  const png = await sharp(Buffer.from(svg)).png().toBuffer();

  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png" },
  });
};
