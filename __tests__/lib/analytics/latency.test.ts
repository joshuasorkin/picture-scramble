import { describe, it, expect } from "vitest";
import { latencySummary } from "@/lib/analytics/latency";

describe("latencySummary", () => {
  it("returns null with no values", () => {
    expect(latencySummary([])).toBeNull();
  });

  it("gives the nearest-rank median and 90th percentile", () => {
    const values = [10, 1, 9, 2, 8, 3, 7, 4, 6, 5];
    expect(latencySummary(values)).toEqual({ count: 10, median: 5, p90: 9 });
  });

  it("leaves out impossible values", () => {
    expect(latencySummary([-1, 20, 120_000])).toEqual({ count: 1, median: 20, p90: 20 });
  });
});
