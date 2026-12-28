/** Display order, used for the map, the panels and "wired to" lists. */
export const KINDS = [
  "core",
  "capability",
  "job",
  "project",
  "education",
] as const;
export type NodeKind = (typeof KINDS)[number];

export const CORE_ID = "ben";
export const pathFor = (id: string) => (id === CORE_ID ? "/" : `/${id}`);

export type GraphNode = {
  id: string;
  label: string;
  kind: NodeKind;
  order: number;
  wiredTo: string[];
};

export type Edge = { a: string; b: string };

type Ordered = Pick<GraphNode, "kind" | "order">;
export const compareNodes = (a: Ordered, b: Ordered) =>
  KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.order - b.order;

export function edgeKey(e: Edge): string {
  return `${e.a} ${e.b}`;
}

export function buildEdges(nodes: GraphNode[]): Edge[] {
  const seen = new Set<string>();
  const edges: Edge[] = [];

  for (const node of nodes) {
    for (const target of node.wiredTo) {
      const [a, b] = [node.id, target].sort();
      const key = edgeKey({ a, b });
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ a: node.id, b: target });
    }
  }

  return edges;
}

export function neighbourIds(nodes: GraphNode[], id: string): string[] {
  const out = new Set<string>();
  for (const node of nodes) {
    if (node.id === id) {
      for (const t of node.wiredTo) out.add(t);
    } else if (node.wiredTo.includes(id)) {
      out.add(node.id);
    }
  }
  return [...out];
}

export function wiredToLabel(nodes: GraphNode[], id: string): string {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const neighbours = neighbourIds(nodes, id)
    .map((nid) => byId.get(nid))
    .filter((n): n is GraphNode => n !== undefined);

  const nonCore = neighbours.filter((n) => n.kind !== "core");
  const listed = nonCore.length > 0 ? nonCore : neighbours;

  return listed
    .slice()
    .sort(compareNodes)
    .map((n) => n.label)
    .join(" · ");
}

export function assertGraphIntegrity(nodes: GraphNode[]): void {
  const ids = new Set(nodes.map((n) => n.id));
  for (const node of nodes) {
    for (const target of node.wiredTo) {
      if (!ids.has(target)) {
        throw new Error(
          `Node "${node.id}" is wired to "${target}", which does not exist.`,
        );
      }
      if (target === node.id) {
        throw new Error(`Node "${node.id}" is wired to itself.`);
      }
    }
  }
}
