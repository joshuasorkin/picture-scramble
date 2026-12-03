import { z } from "zod";

// A duration in milliseconds measured by the client. A missing or invalid
// value is dropped rather than rejected, so it never blocks its event.
export const reportedMs = z
  .number()
  .int()
  .min(0)
  .max(10 * 60 * 1000)
  .optional()
  .catch(undefined);
