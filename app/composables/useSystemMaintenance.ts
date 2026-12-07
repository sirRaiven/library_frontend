export interface SystemMaintenanceStatus {
  enabled: boolean;
  message: string;
  expectedEndAt: string | null;
  startedAt: string | null;
}

const DEFAULT_STATUS: SystemMaintenanceStatus = {
  enabled: false,
  message:
    "The system is under maintenance. Only viewing of information is currently available.",
  expectedEndAt: null,
  startedAt: null,
};

// A Nuxt application is request-local during SSR and shared in the browser.
const pendingRefreshes = new WeakMap<object, Promise<SystemMaintenanceStatus>>();

export function useSystemMaintenance() {
  const app = useNuxtApp();
  const config = useRuntimeConfig();
  const apiBase = String(config.public.strapiUrl || "").replace(/\/+$/, "");
  const status = useState<SystemMaintenanceStatus>(
    "system-maintenance-status",
    () => ({ ...DEFAULT_STATUS }),
  );
  const initialized = useState<boolean>("system-maintenance-initialized", () => false);
  const loading = useState<boolean>("system-maintenance-loading", () => false);
  const error = useState<string>("system-maintenance-error", () => "");

  const enabled = computed(() => Boolean(status.value.enabled));

  function refresh(): Promise<SystemMaintenanceStatus> {
    const existing = pendingRefreshes.get(app);
    if (existing) return existing;
    const previousStatus = status.value;
    loading.value = true;
    error.value = "";
    const request = Promise.resolve().then(async () => {
      try {
        const response = await $fetch<{ data: SystemMaintenanceStatus }>(
          `${apiBase}/api/system-status/maintenance`,
          { method: "GET", credentials: "include", cache: "no-store", retry: 0 },
        );
        // An administrator update or server denial can arrive during this read.
        if (status.value === previousStatus) {
          status.value = { ...DEFAULT_STATUS, ...(response.data ?? {}) };
        }
        initialized.value = true;
        return status.value;
      } catch (caught) {
        error.value = "Maintenance status is temporarily unavailable.";
        initialized.value = true;
        throw caught;
      } finally {
        pendingRefreshes.delete(app);
        loading.value = false;
      }
    });
    pendingRefreshes.set(app, request);
    return request;
  }

  function applyReadOnlyError(caught: unknown) {
    const candidate = caught as any;
    const code = String(
      candidate?.data?.error?.details?.code ??
        candidate?.response?._data?.error?.details?.code ??
        "",
    );
    if (code !== "SYSTEM_MAINTENANCE_READ_ONLY") return false;

    const message = String(
      candidate?.data?.error?.message ??
        candidate?.response?._data?.error?.message ??
        DEFAULT_STATUS.message,
    );
    const expectedEndAt =
      candidate?.data?.error?.details?.expectedEndAt ??
      candidate?.response?._data?.error?.details?.expectedEndAt ??
      null;

    status.value = {
      ...status.value,
      enabled: true,
      message,
      expectedEndAt,
    };
    return true;
  }

  return {
    status,
    enabled,
    initialized,
    loading,
    error,
    refresh,
    applyReadOnlyError,
  };
}
