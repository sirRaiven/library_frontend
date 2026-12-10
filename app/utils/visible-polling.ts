// Automatic refresh only; manual refresh and mutation-driven reads stay immediate.
export function createVisiblePoller(task: () => Promise<unknown>, visible: () => boolean, now: () => number = Date.now) {
  let lastAttempt = -Infinity;
  let pending: Promise<void> | null = null;
  return function tick(minGap: number): Promise<void> {
    if (pending) return pending;
    const time = now();
    if (!visible() || time - lastAttempt < minGap) return Promise.resolve();
    lastAttempt = time;
    pending = Promise.resolve().then(task).then(() => undefined, () => undefined).finally(() => { pending = null; });
    return pending;
  };
}
