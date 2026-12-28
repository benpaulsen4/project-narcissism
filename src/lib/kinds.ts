import type { NodeKind } from "./graph";

/**
 * `hex` repeats the colour token in global.css, which satori cannot read.
 * Key order is the legend's order.
 */
export const KIND_STYLE: Record<
  NodeKind,
  { dot: string; hex: string; legend?: string }
> = {
  core: { dot: "bg-accent", hex: "#a9d8c4" },
  capability: {
    dot: "border-2 border-cap",
    hex: "#9db8b6",
    legend: "Capability",
  },
  project: { dot: "bg-accent", hex: "#a9d8c4", legend: "Project" },
  job: { dot: "bg-job", hex: "#f4b45a", legend: "Job" },
  education: { dot: "bg-edu", hex: "#a48bff", legend: "Education" },
};
