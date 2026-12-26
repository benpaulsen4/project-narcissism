import { getCollection } from "astro:content";
import { assertGraphIntegrity } from "./graph";

export async function loadNodes() {
  const entries = await getCollection("nodes");

  const nodes = entries.map((entry) => ({
    id: entry.id,
    ...entry.data,
    entry,
  }));

  const KIND_RANK = {
    core: 0,
    capability: 1,
    job: 2,
    project: 3,
    education: 4,
  };
  nodes.sort(
    (a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind] || a.order - b.order,
  );

  assertGraphIntegrity(nodes);
  return nodes;
}

export type SiteNode = Awaited<ReturnType<typeof loadNodes>>[number];

export type MapVariant = "desktop" | "mobile";

export function posFor(node: SiteNode, variant: MapVariant) {
  return variant === "mobile" ? (node.posMobile ?? node.pos) : node.pos;
}
