/** Calls `fn`, waiting `delaysMs[i]` before retry i + 1; rejects with the last error. */
export async function retry<T>(
  fn: () => Promise<T>,
  { delaysMs, onRetry }: { delaysMs: readonly number[]; onRetry?: () => void },
): Promise<T> {
  for (const delay of delaysMs) {
    try {
      return await fn();
    } catch {
      onRetry?.();
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  return fn();
}
