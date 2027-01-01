/** By name, with "Guía 2" before "Guía 10". */
export const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, "es", { numeric: true, sensitivity: "base" });
