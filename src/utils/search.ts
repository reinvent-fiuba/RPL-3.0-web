const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Whether every word typed appears in some of the fields, without minding accents or capitals. */
export function matchesSearch(query: string, ...fields: (string | null | undefined)[]): boolean {
  const text = plain(fields.filter(Boolean).join(" "));
  return plain(query).split(/\s+/).every((word) => text.includes(word));
}
