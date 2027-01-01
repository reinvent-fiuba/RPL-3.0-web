import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as submissionsService from "@/services/submissionsService";
import * as requestModule from "@/lib/request";

vi.mock("@/lib/request", () => ({
  request: vi.fn(),
}));

const mockRequest = vi.mocked(requestModule.request);

beforeEach(() => {
  mockRequest.mockReset();
});

describe("submit", () => {
  it("sends FormData (not JSON body)", async () => {
    mockRequest.mockResolvedValue({ id: 1 });

    await submissionsService.submit(1, 2, { "main.c": "#include <stdio.h>" });

    const call = mockRequest.mock.calls[0][0];
    expect(call.formData).toBeInstanceOf(FormData);
    expect(call.body).toBeUndefined();
  });

  it("appends each file as submission_files with the correct filename", async () => {
    mockRequest.mockResolvedValue({ id: 1 });

    await submissionsService.submit(1, 2, { "main.c": "int main(){}", "lib.c": "void foo(){}" });

    const fd = mockRequest.mock.calls[0][0].formData as FormData;
    const files = fd.getAll("submission_files") as File[];
    const names = files.map((f) => f.name).sort();
    expect(names).toEqual(["lib.c", "main.c"]);
  });

  it("refuses what is too big for the server, without sending it", async () => {
    await expect(submissionsService.submit(1, 2, { "main.c": "ñ".repeat(5_000_000) })).rejects.toMatchObject({ status: 413 });
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it("POSTs to the correct submissions URL", async () => {
    mockRequest.mockResolvedValue({ id: 1 });

    await submissionsService.submit(3, 7, { "sol.py": "print(1)" });

    const call = mockRequest.mock.calls[0][0];
    expect(call.method).toBe("POST");
    expect(call.url).toContain("/courses/3/activities/7/submissions");
  });
});

describe("get", () => {
  it("GETs from /courses/{courseId}/submissions/{submissionId}/result", async () => {
    mockRequest.mockResolvedValue({ id: 5, submission_status: "SUCCESS" });

    await submissionsService.get(3, 7, 5);

    const call = mockRequest.mock.calls[0][0];
    expect(call.method).toBe("GET");
    expect(call.url).toContain("/courses/3/submissions/5/result");
    expect(call.url).not.toContain("/activities/");
  });
});

describe("reprocessAll", () => {
  it("POSTs to /submissions/reprocessAll", async () => {
    mockRequest.mockResolvedValue([]);

    await submissionsService.reprocessAll();

    const call = mockRequest.mock.calls[0][0];
    expect(call.method).toBe("POST");
    expect(call.url).toContain("/submissions/reprocessAll");
  });

  it("returns the list of requeued submissions", async () => {
    const fakeList = [{ id: 1 }, { id: 2 }];
    mockRequest.mockResolvedValue(fakeList);

    const result = await submissionsService.reprocessAll();

    expect(result).toEqual(fakeList);
  });
});

describe("watchStatus", () => {
  const streamOf = (text: string) =>
    new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(text));
        controller.close();
      },
    }));

  const event = (name: string, data: object) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  const watch = () => {
    const on = { onStatus: vi.fn(), onResult: vi.fn(), onSlow: vi.fn(), onLost: vi.fn() };
    return { ...on, controller: submissionsService.watchStatus(1, 2, on) };
  };

  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it.each([
    ["the connection closes without a result", () => Promise.resolve(streamOf(event("status", { status: "ENQUEUED" })))],
    ["the API stops waiting", () => Promise.resolve(streamOf(event("timeout", { detail: "Timed out" })))],
    ["the API is restarting", () => Promise.resolve(new Response("", { status: 503 }))],
    ["there is no network", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("connects again when %s", async (_, first) => {
    const fetch = vi.fn().mockImplementationOnce(first)
      .mockImplementation(() => Promise.resolve(streamOf(event("result", { id: 2 }))));
    vi.stubGlobal("fetch", fetch);
    const { onResult, onLost } = watch();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(onResult).toHaveBeenCalledExactlyOnceWith({ id: 2 });
    expect(onLost).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("doesn't connect everybody again at the same moment", async () => {
    const fetch = vi.fn(() => Promise.resolve(new Response("", { status: 503 })));
    vi.stubGlobal("fetch", fetch);
    vi.spyOn(Math, "random").mockReturnValueOnce(0).mockReturnValue(0.9);
    const first = watch();
    const second = watch();
    await vi.advanceTimersByTimeAsync(2_500);
    expect(fetch).toHaveBeenCalledTimes(3); // both, and only the first one again
    first.controller.abort();
    second.controller.abort();
    vi.mocked(Math.random).mockRestore();
  });

  it("connects again when nothing arrives for a while", async () => {
    const silent = (_: string, { signal }: RequestInit) => new Promise((__, reject) => {
      signal!.addEventListener("abort", () => reject(new DOMException("", "AbortError")));
    });
    const fetch = vi.fn().mockImplementationOnce(silent)
      .mockImplementation(() => Promise.resolve(streamOf(event("result", { id: 2 }))));
    vi.stubGlobal("fetch", fetch);
    const { onResult } = watch();
    await vi.advanceTimersByTimeAsync(50_000);
    expect(onResult).toHaveBeenCalledOnce();
  });

  it("says when it takes long, once, and keeps waiting", async () => {
    let done = false;
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(
      streamOf(done ? event("result", { id: 2 }) : event("status", { status: "ENQUEUED" })),
    )));
    const { onSlow, onResult } = watch();
    await vi.advanceTimersByTimeAsync(200_000);
    expect(onSlow).toHaveBeenCalledOnce();
    expect(onResult).not.toHaveBeenCalled();
    done = true;
    await vi.advanceTimersByTimeAsync(5_000);
    expect(onResult).toHaveBeenCalledOnce();
  });

  it("stops when the API refuses", async () => {
    const fetch = vi.fn(() => Promise.resolve(new Response("", { status: 403 })));
    vi.stubGlobal("fetch", fetch);
    const { onLost, onSlow } = watch();
    await vi.advanceTimersByTimeAsync(200_000);
    expect(onLost).toHaveBeenCalledOnce();
    expect(onSlow).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("does nothing more once it is stopped", async () => {
    const fetch = vi.fn(() => Promise.resolve(streamOf(event("status", { status: "ENQUEUED" }))));
    vi.stubGlobal("fetch", fetch);
    const { controller, onSlow } = watch();
    await vi.advanceTimersByTimeAsync(0);
    controller.abort();
    await vi.advanceTimersByTimeAsync(200_000);
    expect(fetch).toHaveBeenCalledOnce();
    expect(onSlow).not.toHaveBeenCalled();
  });
});

describe("getFinalSolutions", () => {
  it("reads the files of every definitive solution, without the metadata file, the user's first", async () => {
    mockRequest.mockResolvedValueOnce({ submission_rplfile_ids: [4, 9], own_submission_rplfile_ids: [9] });
    mockRequest.mockResolvedValueOnce([{ "main.c": "a", files_metadata: "{}" }, { "main.c": "b" }]);

    expect(await submissionsService.getFinalSolutions(3, 7)).toEqual([
      { files: { "main.c": "b" }, mine: true }, { files: { "main.c": "a" }, mine: false },
    ]);
    expect(mockRequest.mock.calls[0][0].url).toContain("/courses/3/activities/7/allFinalSubmissions");
    expect(mockRequest.mock.calls[1][0].url).toContain("/courses/3/extractedRPLFilesForStudent/4,9");
  });

  it("asks for no files when nobody marked one", async () => {
    mockRequest.mockResolvedValueOnce({ submission_rplfile_ids: [] });
    expect(await submissionsService.getFinalSolutions(3, 7)).toEqual([]);
    expect(mockRequest).toHaveBeenCalledTimes(1);
  });
});
