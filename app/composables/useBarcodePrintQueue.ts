export interface BarcodePrintItem {
  controlNumber: string;
  title?: string;
  author?: string;
  shelfLocation?: string;
}

interface StoredPrintJob {
  items: BarcodePrintItem[];
  sourceRoute: string;
  createdAt: string;
}

const STORAGE_KEY = "sncbt-library-barcode-print-job";
export function normalizePrintItems(input: unknown): BarcodePrintItem[] {
  if (!Array.isArray(input)) return [];
  const unique = new Map<string, BarcodePrintItem>();
  for (const raw of input) {
    if (!raw || typeof raw.controlNumber !== "string") continue;
    const code = raw.controlNumber.trim();
    if (!code || !/^[\x20-\x7e]{1,80}$/.test(code) || unique.has(code)) continue;
    const optional = (v: unknown) => typeof v === "string" ? v : undefined;
    unique.set(code, { controlNumber: code, title: optional(raw.title), author: optional(raw.author), shelfLocation: optional(raw.shelfLocation) });
  }
  return [...unique.values()];
}
function safeSource(value: unknown): string {
  return typeof value === "string" && /^\/librarian\/books(?:[/?#]|$)/.test(value) ? value : "/librarian/books";
}

export function useBarcodePrintQueue() {
  const items = useState<BarcodePrintItem[]>(
    "library-barcode-print-items",
    () => [],
  );

  const sourceRoute = useState<string>(
    "library-barcode-print-source",
    () => "/librarian/books",
  );

  function persist() {
    if (!import.meta.client) {
      return;
    }

    const payload: StoredPrintJob = {
      items: items.value,
      sourceRoute: sourceRoute.value,
      createdAt: new Date().toISOString(),
    };

    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload)); } catch { /* In-memory queue remains usable. */ }
  }

  function setPrintQueue(
    nextItems: BarcodePrintItem[],
    from = "/librarian/books",
  ) {
    items.value = normalizePrintItems(nextItems);
    sourceRoute.value = safeSource(from);
    persist();
  }

  function restorePrintQueue() {
    if (!import.meta.client || items.value.length > 0) {
      return;
    }

    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as StoredPrintJob;

      items.value = normalizePrintItems(parsed.items);
      sourceRoute.value = safeSource(parsed.sourceRoute);
    } catch {
      try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* Storage unavailable. */ }
    }
  }

  function clearPrintQueue() {
    items.value = [];
    sourceRoute.value = "/librarian/books";

    if (import.meta.client) {
      try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* Storage unavailable. */ }
    }
  }

  return {
    items,
    sourceRoute,
    setPrintQueue,
    restorePrintQueue,
    clearPrintQueue,
  };
}
