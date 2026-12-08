import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import HomePage from "@/app/page";
import { getFeatures, listDocuments } from "@/lib/api";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/api", () => ({
  listDocuments: vi.fn(),
  getFeatures: vi.fn(),
  uploadDocument: vi.fn(),
}));

describe("HomePage", () => {
  beforeEach(() => {
    vi.mocked(listDocuments).mockResolvedValue([]);
  });

  it("offers uploads when the server allows them", async () => {
    vi.mocked(getFeatures).mockResolvedValue({ uploads_enabled: true });

    render(<HomePage />);

    expect(await screen.findByText(/upload a paper/i)).toBeInTheDocument();
  });

  it("explains the demo instead of offering uploads when they are turned off", async () => {
    vi.mocked(getFeatures).mockResolvedValue({ uploads_enabled: false });

    render(<HomePage />);

    expect(await screen.findByText(/this demo/i)).toBeInTheDocument();
    expect(screen.queryByText(/upload a paper/i)).not.toBeInTheDocument();
  });

  it("credits the demo papers only when uploads are turned off", async () => {
    vi.mocked(getFeatures).mockResolvedValue({ uploads_enabled: false });

    render(<HomePage />);

    expect(await screen.findByText(/paper credits/i)).toBeInTheDocument();
  });

  it("shows no demo credits when uploads are on", async () => {
    vi.mocked(getFeatures).mockResolvedValue({ uploads_enabled: true });

    render(<HomePage />);

    await screen.findByText(/upload a paper/i);
    expect(screen.queryByText(/paper credits/i)).not.toBeInTheDocument();
  });
});

// A cold Cloud Run instance can drop the first requests while it starts.
describe("HomePage while the server wakes up", () => {
  const paper = {
    doc_id: "d1",
    filename: "spuq.pdf",
    page_count: 12,
    chunk_count: 80,
    created_at: "2026-11-26T10:00:00Z",
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(getFeatures).mockResolvedValue({ uploads_enabled: false });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // Lets pending promises and timers run, as if `ms` of real time had passed.
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  it("says the server is waking up instead of showing an error", async () => {
    vi.mocked(listDocuments).mockRejectedValue(new TypeError("Failed to fetch"));

    render(<HomePage />);
    await wait(0);

    expect(screen.getByText(/waking up the server/i)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows the papers once a later try succeeds", async () => {
    vi.mocked(listDocuments)
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValue([paper]);

    render(<HomePage />);
    await wait(60_000);

    expect(screen.getByRole("link", { name: /spuq\.pdf/i })).toBeInTheDocument();
    expect(screen.queryByText(/waking up the server/i)).not.toBeInTheDocument();
  });

  it("shows the demo note even when the first features request fails", async () => {
    vi.mocked(listDocuments).mockResolvedValue([paper]);
    vi.mocked(getFeatures)
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValue({ uploads_enabled: false });

    render(<HomePage />);
    await wait(60_000);

    expect(screen.getByText(/paper credits/i)).toBeInTheDocument();
  });

  it("shows an error only after every try fails", async () => {
    vi.mocked(listDocuments).mockRejectedValue(new TypeError("Failed to fetch"));

    render(<HomePage />);
    await wait(120_000);

    expect(screen.getByRole("alert")).toHaveTextContent(/try again/i);
    expect(screen.queryByText(/waking up the server/i)).not.toBeInTheDocument();
  });
});
