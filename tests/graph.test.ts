import { describe, expect, it } from "vitest";
import {
  assertGraphIntegrity,
  buildEdges,
  CORE_ID,
  edgeKey,
  neighbourIds,
  pathFor,
  wiredToLabel,
  type GraphNode,
  type NodeKind,
} from "../src/lib/graph";

const node = (
  id: string,
  kind: NodeKind,
  order: number,
  wiredTo: string[] = [],
): GraphNode => ({ id, label: id, kind, order, wiredTo });

// Declared out of display order, so the labels have to sort.
const nodes = [
  node("thing", "project", 1, ["work", "skill-a"]),
  node("core", "core", 0, ["skill-b", "skill-a"]),
  node("skill-a", "capability", 1),
  node("skill-b", "capability", 2),
  node("work", "job", 1, ["skill-a"]),
];

describe("buildEdges", () => {
  it("makes one edge per wire", () => {
    expect(buildEdges(nodes).map(edgeKey)).toEqual([
      "thing work",
      "thing skill-a",
      "core skill-b",
      "core skill-a",
      "work skill-a",
    ]);
  });

  it("deduplicates an edge declared from both ends", () => {
    const both = [
      node("core", "core", 0, ["skill-a"]),
      node("skill-a", "capability", 1, ["core"]),
    ];
    expect(buildEdges(both)).toHaveLength(1);
  });
});

describe("pathFor", () => {
  it("gives the core node the root path", () => {
    expect(pathFor(CORE_ID)).toBe("/");
    expect(pathFor("thing")).toBe("/thing");
  });
});

describe("neighbourIds", () => {
  it("finds neighbours declared from either end", () => {
    expect(neighbourIds(nodes, "work").sort()).toEqual(["skill-a", "thing"]);
  });
});

describe("wiredToLabel", () => {
  it("sorts by kind and leaves out core", () => {
    expect(wiredToLabel(nodes, "skill-a")).toBe("work · thing");
    expect(wiredToLabel(nodes, "thing")).toBe("skill-a · work");
  });

  it("sorts by order within a kind", () => {
    expect(wiredToLabel(nodes, "core")).toBe("skill-a · skill-b");
  });

  it("falls back to core when core is the only neighbour", () => {
    expect(wiredToLabel(nodes, "skill-b")).toBe("core");
  });
});

describe("assertGraphIntegrity", () => {
  it("passes when every wire has another node at the end", () => {
    expect(() => assertGraphIntegrity(nodes)).not.toThrow();
  });

  it("throws naming the missing id and the node wired to it", () => {
    const broken = [node("core", "core", 0, ["ghost"])];
    expect(() => assertGraphIntegrity(broken)).toThrow(/"core".*"ghost"/);
  });

  it("throws on a node wired to itself", () => {
    const broken = [node("core", "core", 0, ["core"])];
    expect(() => assertGraphIntegrity(broken)).toThrow(/wired to itself/);
  });
});
