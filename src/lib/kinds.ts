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
  capability: { dot: "bg-cap", hex: "#9db8b6", legend: "Capability" },
  project: { dot: "bg-accent", hex: "#a9d8c4", legend: "Project" },
  job: { dot: "bg-job", hex: "#f4c27a", legend: "Job" },
  education: { dot: "bg-edu", hex: "#cfb8f5", legend: "Education" },
};
