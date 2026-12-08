import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { retry } from "@/lib/retry";

describe("retry", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns the first result without waiting when the call succeeds", async () => {
    const fn = vi.fn().mockResolvedValue("ok");

    await expect(retry(fn, { delaysMs: [1000] })).resolves.toBe("ok");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("tries again after the delay and returns the later success", async () => {
    const fn = vi.fn().mockRejectedValueOnce(new Error("cold")).mockResolvedValue("ok");

    const result = retry(fn, { delaysMs: [1000] });
    await vi.advanceTimersByTimeAsync(999);
    expect(fn).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);

    await expect(result).resolves.toBe("ok");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("gives up with the last error once the delays run out", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error("first"))
      .mockRejectedValueOnce(new Error("second"))
      .mockRejectedValueOnce(new Error("last"));

    const result = retry(fn, { delaysMs: [10, 10] });
    const assertion = expect(result).rejects.toThrow("last");
    await vi.advanceTimersByTimeAsync(20);

    await assertion;
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("reports each retry so the page can say what is happening", async () => {
    const onRetry = vi.fn();
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error("a"))
      .mockRejectedValueOnce(new Error("b"))
      .mockResolvedValue("ok");

    const result = retry(fn, { delaysMs: [10, 10], onRetry });
    await vi.advanceTimersByTimeAsync(20);

    await expect(result).resolves.toBe("ok");
    expect(onRetry).toHaveBeenCalledTimes(2);
  });
});
