export function createTracer(
  nodes: HTMLElement[],
  edges: SVGLineElement[],
): (id: string | null) => void {
  const edgePairs = new Map(
    edges.map((edge) => [edge, (edge.dataset.edge ?? "").split(" ")]),
  );

  return (id) => {
    for (const edge of edges) {
      const pair = edgePairs.get(edge) ?? [];
      const on = id === null || pair.includes(id);
      edge.toggleAttribute("data-traced", id !== null && on);
      edge.toggleAttribute("data-dimmed", !on);
    }

    for (const node of nodes) {
      const nodeId = node.dataset.node ?? "";
      const related =
        id === null ||
        nodeId === id ||
        edges.some((edge) => {
          const pair = edgePairs.get(edge) ?? [];
          return pair.includes(id) && pair.includes(nodeId);
        });
      node.toggleAttribute("data-dimmed", !related);
    }
  };
}
