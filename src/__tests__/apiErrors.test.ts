import { describe, it, expect } from "vitest";
import { apiErrorText } from "@/utils/apiErrors";

describe("apiErrorText", () => {
  it.each([
    ["the API's message", { status: 413, err: { detail: "El nombre supera el largo máximo." } }, "El nombre supera el largo máximo."],
    ["a translated message", { status: 400, err: { detail: "Email already exists" } }, "Ya existe una cuenta con ese email."],
    ["the fallback for a list of validation errors", { status: 422, err: { detail: [{ msg: "Field required" }] } }, "Error"],
    ["the fallback for an unexpected error", { status: 500, err: { detail: "Internal Server Error" } }, "Error"],
    ["the fallback for an answer that is not JSON", { status: 502, err: "<html>Bad Gateway</html>" }, "Error"],
    ["the fallback when there is no connection", new TypeError("Failed to fetch"), "Error"],
  ])("gives %s", (_name, error, expected) => {
    expect(apiErrorText(error, "Error")).toBe(expected);
  });
});
