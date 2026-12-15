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

/** One scheduler per portal. No listeners are installed until start(). */
export function createPollingLifecycle() {
  let dispose: (() => void) | null = null;
  let generation = 0;
  let inFlight: Promise<unknown> | null = null;
  return {
    start(task: () => Promise<unknown>, allowed: () => boolean, interval = 120_000) {
      if (dispose || !allowed()) return;
      if (!Number.isSafeInteger(interval) || interval < 1000) throw new Error("Invalid polling interval");
      const owner = ++generation;
      const eligible = () => owner === generation && document.visibilityState === "visible" && allowed();
      const run = () => {
        if (!eligible()) return Promise.resolve();
        if (inFlight) return inFlight;
        const pending = Promise.resolve().then(() => eligible() ? task() : undefined).finally(() => {
          if (inFlight === pending) inFlight = null;
        });
        inFlight = pending;
        return pending;
      };
      const tick = createVisiblePoller(run, eligible);
      const refresh = () => { void tick(Math.min(30_000, interval)); };
      const timer = window.setInterval(refresh, interval);
      document.addEventListener("visibilitychange", refresh);
      dispose = () => {
        window.clearInterval(timer);
        document.removeEventListener("visibilitychange", refresh);
      };
      refresh();
    },
    stop() { generation++; dispose?.(); dispose = null; },
  };
}
