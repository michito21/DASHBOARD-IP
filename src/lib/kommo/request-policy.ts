// A process-local queue spaces all API attempts, including retries.
export function createRequestGate(intervalMs = 220) {
  let tail = Promise.resolve();
  let nextStart = 0;
  let blockedUntil = 0;

  return {
    async acquire() {
      const slot = tail.then(async () => {
        // Recheck after sleeping: another request may have received HTTP 429.
        while (true) {
          const delay = Math.max(nextStart, blockedUntil) - Date.now();
          if (delay <= 0) break;
          if (delay > 30_000) {
            throw new Error("Kommo solicitó una espera prolongada. Reintenta más tarde.");
          }
          await new Promise<void>(resolve => setTimeout(resolve, delay));
        }
        nextStart = Date.now() + intervalMs;
      });
      tail = slot.catch(() => {});
      await slot;
    },
    pause(ms: number) {
      blockedUntil = Math.max(blockedUntil, Date.now() + ms);
    },
  };
}

export function retryDelayMs(header: string | null, attempt: number, now = Date.now()) {
  const backoff = 1000 * 2 ** attempt;
  if (header === null || header.trim() === "") return backoff;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.max(backoff, seconds * 1000);
  }
  const date = Date.parse(header);
  return Number.isFinite(date) ? Math.max(backoff, date - now) : backoff;
}

export function isRetryableStatus(status: number) {
  return [429, 502, 503, 504].includes(status);
}
