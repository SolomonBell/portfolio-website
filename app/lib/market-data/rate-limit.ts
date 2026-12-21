// Sliding-window limiter: at most `limit` starts in any `windowMs`.
// Callers queue in order, so concurrent requests can't overshoot.

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createRateLimiter(limit: number, windowMs: number): () => Promise<void> {
  const starts: number[] = [];
  let queue: Promise<void> = Promise.resolve();

  return () => {
    queue = queue.then(async () => {
      if (starts.length >= limit) {
        const wait = starts[0] + windowMs - Date.now();
        if (wait > 0) await sleep(wait);
        starts.shift();
      }
      starts.push(Date.now());
    });
    return queue;
  };
}
