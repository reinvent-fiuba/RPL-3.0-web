import { describe, it, expect } from "vitest";
import { matchesSearch } from "@/utils/search";
import { plainText } from "@/utils/markdown";

describe("matchesSearch", () => {
  it("ignores accents, capitals and word order", () => {
    expect(matchesSearch("perez josé", "José", "Pérez", "jp@fi.uba.ar")).toBe(true);
    expect(matchesSearch("JP@FI", "José", null, "jp@fi.uba.ar")).toBe(true);
    expect(matchesSearch("ana", "José", "Pérez")).toBe(false);
  });
  it("matches everything when nothing was typed", () => {
    expect(matchesSearch("  ", "José")).toBe(true);
  });
});

describe("plainText", () => {
  it("drops the marks and keeps the words", () => {
    expect(plainText("# Título\n\nImprimí **hola** y `n * 2`, ver [esto](http://x).\n\n- uno\n- dos")).toBe(
      "Título Imprimí hola y n * 2, ver esto. uno dos",
    );
    expect(plainText("```c\nint a;\n```\n| a | b |\n|---|---|\n| 1 | 2 |")).toBe("int a; a b 1 2");
  });
  it("leaves names with underscores and arithmetic alone", () => {
    expect(plainText("usar mi_func_larga con 2 * 3 * 4")).toBe("usar mi_func_larga con 2 * 3 * 4");
  });
  it("drops the lines and is quick with very long ones", () => {
    expect(plainText("uno\n---\n| :--- | ---: |\ndos -- tres")).toBe("uno dos -- tres");
    const start = performance.now();
    for (const strange of ["-".repeat(50_000) + "x", "- ".repeat(25_000) + "x", "<a".repeat(25_000), "[".repeat(50_000), " ".repeat(50_000) + "x"]) plainText(strange);
    expect(performance.now() - start).toBeLessThan(500);
  });
  it("accepts an empty description", () => {
    expect(plainText(null)).toBe("");
  });
});
