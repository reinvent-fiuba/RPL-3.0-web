// The preview shows two lines. Without a limit, a strange statement could keep the browser busy.
const MAX_LENGTH = 2000;

/** A Markdown text without its marks, for a short preview. */
export function plainText(markdown: string | null | undefined): string {
  return (markdown ?? "")
    .slice(0, MAX_LENGTH)
    .split("\n")
    .map((line) => (line.includes("---") && /^[\s:|-]+$/.test(line) ? " " : line)) // lines and table borders
    .join("\n")
    .replace(/```[^\n]*\n?|~~~[^\n]*\n?/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<\/?[a-z][^>]*>/gi, " ")
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/(\*\*|__|\*|`+)(?=\S)(.+?)(?<=\S)\1/g, "$2")
    .replace(/\s*\|\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
