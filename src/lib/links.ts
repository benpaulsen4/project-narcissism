/** Attributes that open links to other sites in a new tab. */
export const newTab = (href: string) =>
  /^https?:/.test(href) ? { target: "_blank", rel: "noopener" } : {};
