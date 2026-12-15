// This object belongs to one checkout form, not a shared/global account cache.
// No member details or keys are persisted in browser storage.
export function createCheckoutAttempt(randomBytes: () => Uint8Array = () => globalThis.crypto.getRandomValues(new Uint8Array(16))) {
  let pending: { fingerprint: string; key: string } | null = null;
  return {
    key(payload: object) {
      const fingerprint = JSON.stringify(payload);
      if (pending?.fingerprint !== fingerprint) {
        const bytes = randomBytes();
        if (bytes.length !== 16) throw new Error("Unable to prepare the checkout request.");
        pending = { fingerprint, key: Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("") };
      }
      return pending.key;
    },
    clear() { pending = null; },
  };
}
