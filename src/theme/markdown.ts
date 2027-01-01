import type { lightTokens } from "./tokens";

/** Styles for rendered activity descriptions: GFM tables, readable in light and dark mode, and images
 * that fit in the panel. */
export function markdownSx(t: typeof lightTokens) {
  return {
    "& img": { maxWidth: "100%" },
    "& table": { borderCollapse: "collapse", width: "100%", my: "12px", fontSize: "13.5px" },
    "& th, & td": { border: `1px solid ${t.border}`, padding: "6px 10px", color: t.text, textAlign: "left" },
    "& th": { background: t.surface2, fontWeight: 700 },
    "& tbody tr": { background: t.surface },
    "& tbody tr:nth-of-type(2n)": { background: t.surface2 },
  } as const;
}
