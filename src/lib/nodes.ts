import { getCollection } from "astro:content";
import { assertGraphIntegrity, compareNodes } from "./graph";

export async function loadNodes() {
  const entries = await getCollection("nodes");

  const nodes = entries.map((entry) => ({
    id: entry.id,
    ...entry.data,
    entry,
  }));

  nodes.sort(compareNodes);

  assertGraphIntegrity(nodes);
  return nodes;
}

export type SiteNode = Awaited<ReturnType<typeof loadNodes>>[number];

export type MapVariant = "desktop" | "mobile";

export function posFor(node: SiteNode, variant: MapVariant) {
  return variant === "mobile" ? (node.posMobile ?? node.pos) : node.pos;
}
