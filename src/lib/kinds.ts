import type { NodeKind } from "./graph";

/**
 * `hex` repeats the colour token in global.css, which satori cannot read.
 * Key order is the legend's order.
 */
export const KIND_STYLE: Record<
  NodeKind,
  { dot: string; hex: string; legend?: string }
> = {
  core: { dot: "bg-accent", hex: "#2bdda4" },
  capability: { dot: "bg-cap", hex: "#8d97a8", legend: "Capability" },
  project: { dot: "bg-accent", hex: "#2bdda4", legend: "Project" },
  job: { dot: "bg-job", hex: "#f9b64f", legend: "Job" },
  education: { dot: "bg-edu", hex: "#bc98f9", legend: "Education" },
};
