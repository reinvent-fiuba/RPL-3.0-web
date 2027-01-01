import { describe, it, expect } from "vitest";
import { activityProgress, submissionStatus } from "@/utils/submissionStatus";

// SubmissionStatus in the API's shared/enums.py
const FROM_API = ["PENDING", "ENQUEUED", "PROCESSING", "BUILD_ERROR", "RUNTIME_ERROR", "FAILURE", "SUCCESS", "TIME_OUT"];

describe("submissionStatus", () => {
  it.each(FROM_API)("has its own text for %s", (status) => {
    expect(submissionStatus(status).label).not.toBe(status);
    expect(submissionStatus(status).label).not.toBe("Sin entregar");
  });

  it("only says 'Sin entregar' when there is no submission", () => {
    expect(submissionStatus("").label).toBe("Sin entregar");
    expect(submissionStatus(null).label).toBe("Sin entregar");
    expect(submissionStatus("SOMETHING_NEW").label).toBe("SOMETHING_NEW");
  });
});

describe("activityProgress", () => {
  it("counts any submission that did not pass as an attempt", () => {
    for (const status of FROM_API.filter((s) => s !== "SUCCESS")) expect(activityProgress(status)).toBe("Intentado");
    expect(activityProgress("SUCCESS")).toBe("Resuelto");
    expect(activityProgress("")).toBe("Sin comenzar");
  });
});
