/** A single bounded loading cycle per Nuxt application, never per API call. */
export function createViewportLoading(setVisible: (visible: boolean) => void, delay = 150, maxWait = 12000, onTimeout = () => {}) {
  let epoch = 0;
  let active = false;
  let collecting = false;
  let ready = false;
  let pending = 0;
  let visible = false;
  let showTimer: ReturnType<typeof setTimeout> | undefined;
  let safetyTimer: ReturnType<typeof setTimeout> | undefined;

  function publish(value: boolean) {
    if (visible === value) return;
    visible = value;
    setVisible(value);
  }
  function clearTimers() {
    if (showTimer !== undefined) clearTimeout(showTimer);
    if (safetyTimer !== undefined) clearTimeout(safetyTimer);
    showTimer = safetyTimer = undefined;
  }
  function stop() {
    epoch++;
    active = collecting = ready = false;
    pending = 0;
    clearTimers();
    publish(false);
  }
  function settle() {
    if (active && ready && pending === 0) stop();
  }
  function begin(initial = false) {
    clearTimers();
    const ticket = ++epoch;
    active = collecting = true;
    ready = false;
    pending = 0;
    if (initial || visible) publish(true);
    else showTimer = setTimeout(() => {
      if (active && epoch === ticket) publish(true);
    }, delay);
    safetyTimer = setTimeout(() => {
      if (epoch === ticket) { stop(); onTimeout(); }
    }, maxWait);
    return ticket;
  }
  function finish(ticket = epoch) {
    if (!active || epoch !== ticket) return;
    collecting = false;
    ready = true;
    settle();
  }
  function track() {
    if (!active || !collecting) return () => {};
    const ticket = epoch;
    pending++;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      if (!active || epoch !== ticket) return;
      pending--;
      settle();
    };
  }
  return { begin, finish, stop, track, ticket: () => epoch };
}

type ViewportLoading = ReturnType<typeof createViewportLoading>;
const controllers = new WeakMap<object, ViewportLoading>();
export function registerViewportLoading(app: object, controller: ViewportLoading) {
  controllers.set(app, controller);
}
export function trackViewportRead(app: object, path: string, method = "GET") {
  // Do not make notification polling, presence, maintenance or mutations block the UI.
  if (method.toUpperCase() !== "GET" || /\/(?:notification-center|notifications|system-monitoring|system-status|session)(?:\/|\?|$)/i.test(path)) return () => {};
  return controllers.get(app)?.track() ?? (() => {});
}
