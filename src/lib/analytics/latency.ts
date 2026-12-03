// Latencies above this are treated as bad data (e.g. a laptop that slept
// mid-check) and left out
const MAX_LATENCY_MS = 60_000;

// Median and 90th percentile of a list of latencies, or null when empty.
// Uses the nearest-rank method, so each figure is one of the values.
export function latencySummary(
  values: number[]
): { count: number; median: number; p90: number } | null {
  const sorted = values.filter((v) => v >= 0 && v <= MAX_LATENCY_MS).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const rank = (p: number) => sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)]!;
  return { count: sorted.length, median: rank(0.5), p90: rank(0.9) };
}
