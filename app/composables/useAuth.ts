import { trackViewportRead } from "~/utils/viewport-loading";
import { appLogger } from "~/utils/app-logger";
import { errorCode, errorStatus, userFacingErrorMessage } from "~/utils/user-facing-error";

interface StrapiRole {
  id: number;
  documentId?: string;
  name: string;
  type: string;
}

interface StrapiRoleRelation {
  data?: StrapiRole | null;
}

type RawStrapiRole = StrapiRole | StrapiRoleRelation | null | undefined;

interface RawAuthUser {
  id: number;
  documentId?: string;
  username: string;
  email: string;
  confirmed: boolean;
  blocked: boolean;
  provider: string;
  role?: RawStrapiRole;
}

export interface AuthUser {
  id: number;
  documentId?: string;
  username: string;
  email: string;
  confirmed: boolean;
  blocked: boolean;
  provider: string;
  role: StrapiRole | null;
}

interface LoginResponse {
  jwt: string;
  user: RawAuthUser;
}

interface RefreshResponse {
  jwt: string;
}

export type ApplicationRole =
  | "super-administrator"
  | "administrator"
  | "librarian"
  | "student"
  | "faculty"
  | "authenticated"
  | null;

interface AuthFetchOptions {
  method?:
    | "GET"
    | "HEAD"
    | "PATCH"
    | "POST"
    | "PUT"
    | "DELETE"
    | "CONNECT"
    | "OPTIONS"
    | "TRACE";
  body?: BodyInit | Record<string, unknown> | null;
  query?: Record<string, unknown>;
  params?: Record<string, unknown>;
  headers?: HeadersInit;
  cache?: RequestCache;
}

type RequestState = {
  refresh: { generation: number; promise: Promise<boolean> } | null;
  reads: Map<string, Promise<unknown>>;
};
const requestStates = new WeakMap<object, RequestState>();
function requestState(app: object): RequestState {
  let state = requestStates.get(app);
  if (!state) { state = { refresh: null, reads: new Map() }; requestStates.set(app, state); }
  return state;
}

function stableRequestValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stableRequestValue);
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => key !== "timestamp" && key !== "_refresh")
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, entry]) => [key, stableRequestValue(entry)]),
    );
  }

  return value;
}

function requestDedupeKey(
  requestUrl: string,
  options: AuthFetchOptions,
): string {
  const headers = new Headers(options.headers);
  const normalizedHeaders = [...headers.entries()]
    .sort(([left], [right]) => left.localeCompare(right));

  return JSON.stringify({
    url: requestUrl,
    query: stableRequestValue(options.query ?? {}),
    params: stableRequestValue(options.params ?? {}),
    headers: normalizedHeaders,
  });
}

const DEVICE_BLOCKED_STATUS = 423;

function randomDeviceIdentifier(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();

  const random = Array.from({ length: 32 }, () =>
    Math.floor(Math.random() * 16).toString(16),
  ).join("");

  return `${Date.now().toString(36)}-${random}`;
}

function getHttpStatus(error: unknown): number | undefined {
  return errorStatus(error);
}

function getErrorCode(error: unknown): string {
  return errorCode(error);
}

function getErrorMessage(error: unknown): string {
  return userFacingErrorMessage(
    error,
    "The request could not be completed. Please try again.",
  );
}

function unwrapRole(role: RawStrapiRole): StrapiRole | null {
  if (!role) {
    return null;
  }

  if ("data" in role) {
    return role.data ?? null;
  }

  // At this point, role is not a relation wrapper, so treat it as StrapiRole
  return role as StrapiRole;
}

function normalizeUser(user: RawAuthUser): AuthUser {
  return {
    ...user,
    role: unwrapRole(user.role),
  };
}

function normalizeRole(role?: StrapiRole | null): ApplicationRole {
  const roleCandidates = [
    role?.type,
  ]
    .filter((value): value is string => Boolean(value?.trim()))
    .map(value =>
      value
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "-"),
    );

  if (
    roleCandidates.includes("super-administrator") ||
    roleCandidates.includes("super-admin")
  ) {
    return "super-administrator";
  }

  if (
    roleCandidates.includes("administrator") ||
    roleCandidates.includes("system-administrator") ||
    roleCandidates.includes("admin")
  ) {
    return "administrator";
  }

  for (const supportedRole of [
    "librarian",
    "student",
    "faculty",
  ] as const) {
    if (roleCandidates.includes(supportedRole)) {
      return supportedRole;
    }
  }

  return null;
}

export function useAuth() {
  const nuxtApp = useNuxtApp();
  const requests = requestState(nuxtApp);
  const config = useRuntimeConfig();

  const strapiUrl = String(config.public.strapiUrl).replace(/\/$/, "");

  const accessToken = useState<string | null>("auth-access-token", () => null);

  const user = useState<AuthUser | null>("auth-user", () => null);

  const initialized = useState<boolean>("auth-initialized", () => false);
  const sessionGeneration = useState<number>("auth-session-generation", () => 0);

  const sessionHint = useCookie<string | null>("auth-session-hint", {
    default: () => null,
    sameSite: "lax",
    secure: import.meta.env.PROD,
    maxAge: 60 * 60 * 24 * 30,
  });

  // This privacy-safe random identifier is account-scoped by the backend.
  // Keep it when a device is blocked so refreshing the page cannot silently
  // create a new identity and bypass the Administrator's block.
  const deviceIdentifier = useCookie<string | null>("sncbt-device-id", {
    default: () => null,
    sameSite: "lax",
    secure: import.meta.env.PROD,
    maxAge: 60 * 60 * 24 * 365,
  });

  const studentMonitoringSession = useCookie<string | null>(
    "sncbt-student-session",
    {
      default: () => null,
      sameSite: "lax",
      secure: import.meta.env.PROD,
    },
  );

  const sharedMonitoringSession = useCookie<string | null>(
    "sncbt-portal-monitoring-session",
    {
      default: () => null,
      sameSite: "lax",
      secure: import.meta.env.PROD,
    },
  );

  const deviceAccessMessage = useState<string>("device-access-message", () => "");
  const membershipAccessMessage = useState<string>(
    "student-membership-access-message",
    () => "",
  );

  const role = computed<ApplicationRole>(() => normalizeRole(user.value?.role));

  const isAuthenticated = computed(() =>
    Boolean(accessToken.value && user.value && role.value),
  );

  const isAdministrator = computed(() =>
    role.value === "administrator" ||
    role.value === "super-administrator",
  );

  const isSuperAdministrator = computed(() =>
    role.value === "super-administrator",
  );

  const isStudent = computed(() => role.value === "student");
  const isFaculty = computed(() => role.value === "faculty");
  const isLibrarian = computed(() => role.value === "librarian");

  const homeRoute = computed(() => {
    switch (role.value) {
      case "administrator":
      case "super-administrator":
        return "/admin/dashboard";

      case "librarian":
        return "/librarian/dashboard";

      case "student":
        return "/student/dashboard";

      case "faculty":
        return "/faculty/dashboard";

      default:
        return "/";
    }
  });

  function ensureDeviceIdentifier(): string {
    if (!deviceIdentifier.value) {
      deviceIdentifier.value = randomDeviceIdentifier();
    }

    return deviceIdentifier.value;
  }

  function clearSession() {
    sessionGeneration.value++;
    requests.reads.clear();
    accessToken.value = null;
    user.value = null;
    sessionHint.value = null;
    studentMonitoringSession.value = null;
    sharedMonitoringSession.value = null;

    // Clear in-memory monitoring state while preserving sncbt-device-id.
    useState("student-session-data", () => null).value = null;
    useState("portal-monitoring-session-data", () => null).value = null;
    // Personal account data must not survive a sign-out or account switch.
    useState("student-profile-security-data", () => null).value = null;
    useState("student-profile-security-loading", () => false).value = false;
    useState("student-profile-security-saving", () => false).value = false;
    useState("student-profile-security-action", () => "").value = "";
    useState("student-profile-security-error", () => "").value = "";
    useState("librarian-own-account", () => null).value = null;
    useState("librarian-own-account-loading", () => false).value = false;
    useState("librarian-own-account-error", () => "").value = "";
    useState("librarian-own-account-generation", () => 0).value++;
    useState("faculty-profile-owner", () => 0).value = 0;
    useState("faculty-portal-loading", () => false).value = false;
    useState("faculty-portal-error", () => "").value = "";
  }

  function createRequestHeaders(
    existingHeaders?: HeadersInit,
    token?: string | null,
  ): Headers {
    const headers = new Headers(existingHeaders);

    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    if (import.meta.client) {
      headers.set("X-Device-ID", ensureDeviceIdentifier());
    }

    return headers;
  }

  async function handleAccessRestriction(error: unknown): Promise<boolean> {
    if (getHttpStatus(error) !== DEVICE_BLOCKED_STATUS) return false;

    const code = getErrorCode(error);
    const message = getErrorMessage(error);
    let accessQuery = "";

    if (code === "DEVICE_BLOCKED") {
      deviceAccessMessage.value = message;
      membershipAccessMessage.value = "";
      accessQuery = "device-blocked";
    } else if (code.startsWith("STUDENT_") || code.startsWith("PORTAL_")) {
      membershipAccessMessage.value = message;
      deviceAccessMessage.value = "";
      accessQuery = code.startsWith("PORTAL_") ? "account-restricted" : "membership-required";
    } else {
      return false;
    }

    clearSession();
    initialized.value = true;

    // Hard navigation immediately removes protected Student Portal content.
    if (import.meta.client && window.location.pathname !== "/") {
      window.location.replace(`/?access=${accessQuery}`);
    }

    return true;
  }

  async function fetchCurrentUser(token: string): Promise<AuthUser> {
    const response = await $fetch<RawAuthUser>(`${strapiUrl}/api/users/me`, {
      method: "GET",
      query: {
        populate: "role",
      },
      credentials: "include",
      headers: createRequestHeaders(undefined, token),
    });

    const currentUser = normalizeUser(response);

    if (!normalizeRole(currentUser.role)) {
      throw createError({
        statusCode: 403,
        statusMessage:
          "This account is not ready for portal access. Please contact the system administrator.",
      });
    }

    return currentUser;
  }

  async function login(
    identifier: string,
    password: string,
  ): Promise<AuthUser> {
    sessionGeneration.value++;
    const generation = sessionGeneration.value;
    const assertCurrentLogin = () => {
      if (generation !== sessionGeneration.value) throw createError({ statusCode: 409, statusMessage: "Your sign-in changed. Please try again." });
    };
    let response: LoginResponse;

    try {
      response = await $fetch<LoginResponse>(
        `${strapiUrl}/api/auth/local`,
        {
          method: "POST",
          credentials: "include",
          headers: createRequestHeaders(),
          body: {
            identifier: identifier.trim(),
            password,
          },
        },
      );
    } catch (error) {
      assertCurrentLogin();
      await handleAccessRestriction(error);
      throw error;
    }

    assertCurrentLogin();
    accessToken.value = response.jwt;

    try {
      const currentUser = await fetchCurrentUser(response.jwt);
      assertCurrentLogin();

      user.value = currentUser;
      deviceAccessMessage.value = "";
      membershipAccessMessage.value = "";
      sessionHint.value = "1";
      initialized.value = true;

      return currentUser;
    } catch (error) {
      assertCurrentLogin();
      await handleAccessRestriction(error);
      clearSession();
      initialized.value = true;
      throw error;
    }
  }

  async function performRefresh(generation: number): Promise<boolean> {
    if (!sessionHint.value) {
      return false;
    }

    try {
      const response = await $fetch<RefreshResponse>(
        `${strapiUrl}/api/auth/refresh`,
        {
          method: "POST",
          credentials: "include",
          headers: createRequestHeaders(),
        },
      );

      if (generation !== sessionGeneration.value) return false;
      const currentUser = await fetchCurrentUser(response.jwt);
      if (generation !== sessionGeneration.value) return false;
      accessToken.value = response.jwt;
      user.value = currentUser;
      deviceAccessMessage.value = "";
      membershipAccessMessage.value = "";

      return true;
    } catch (error) {
      if (generation !== sessionGeneration.value) return false;
      await handleAccessRestriction(error);
      clearSession();
      return false;
    }
  }

  async function refreshSession(): Promise<boolean> {
    const generation = sessionGeneration.value;
    if (requests.refresh?.generation === generation) return await requests.refresh.promise;
    const promise = performRefresh(generation).finally(() => {
      if (requests.refresh?.promise === promise) requests.refresh = null;
    });
    requests.refresh = { generation, promise };
    return await promise;
  }

  async function initialize(): Promise<boolean> {
    if (initialized.value) {
      return isAuthenticated.value;
    }

    if (!sessionHint.value) {
      initialized.value = true;
      return false;
    }

    await refreshSession();

    initialized.value = true;

    return isAuthenticated.value;
  }

  async function executeAuthFetch<T>(
    path: string,
    options: AuthFetchOptions = {},
  ): Promise<T> {
    const generation = sessionGeneration.value;
    if (!accessToken.value) {
      const refreshed = await refreshSession();

      if (generation !== sessionGeneration.value || !refreshed || !accessToken.value) {
        throw createError({
          statusCode: 401,
          statusMessage: "Authentication required",
        });
      }
    }

    const ensureSameSession = () => {
      if (generation !== sessionGeneration.value) {
        throw createError({ statusCode: 409, statusMessage: "Your sign-in changed. Please try again." });
      }
    };
    const requestUrl = `${strapiUrl}${
      path.startsWith("/") ? path : `/${path}`
    }`;

    const executeRequest = async () => {
      ensureSameSession();
      const result = await $fetch<T>(requestUrl, {
        ...options,
        credentials: "include",
        headers: createRequestHeaders(
          options.headers,
          accessToken.value!,
        ),
      });
      ensureSameSession();
      return result;
    };

    const executeWithRefresh = async (): Promise<T> => {
      try {
        return await executeRequest();
      } catch (error) {
        ensureSameSession();
        if (await handleAccessRestriction(error)) {
          throw error;
        }

        if (getHttpStatus(error) !== 401) {
          throw error;
        }

        const refreshed = await refreshSession();
        ensureSameSession();

        if (!refreshed || !accessToken.value) {
          throw error;
        }

        try {
          return await executeRequest();
        } catch (retryError) {
          ensureSameSession();
          await handleAccessRestriction(retryError);
          throw retryError;
        }
      }
    };

    const method = String(options.method ?? "GET").toUpperCase();
    const maintenance = useSystemMaintenance();
    const maintenanceReadMethod = ["GET", "HEAD", "OPTIONS"].includes(method);
    const maintenanceInfrastructurePath =
      path === "/api/auth/local" ||
      path === "/api/auth/refresh" ||
      path === "/api/auth/logout" ||
      path.startsWith("/api/admin-") ||
      path.startsWith("/api/admin-management");

    if (
      maintenance.enabled.value &&
      !isAdministrator.value &&
      !maintenanceReadMethod &&
      !maintenanceInfrastructurePath
    ) {
      throw createError({
        statusCode: 503,
        statusMessage: maintenance.status.value.message,
        data: {
          error: {
            status: 503,
            name: "MaintenanceReadOnlyError",
            message: maintenance.status.value.message,
            details: { code: "SYSTEM_MAINTENANCE_READ_ONLY" },
          },
        },
      });
    }

    if (method !== "GET" || options.body) {
      requests.reads.clear();
      try {
        return await executeWithRefresh();
      } catch (caught) {
        maintenance.applyReadOnlyError(caught);
        throw caught;
      } finally {
        // A post-write refresh must never join a read started before the write.
        requests.reads.clear();
      }
    }

    // Coalesce only identical GETs that are currently in flight. This does not
    // cache completed responses, so later refreshes still reach Strapi.
    const dedupeKey = `${generation}:${requestDedupeKey(requestUrl, {
      ...options, headers: createRequestHeaders(options.headers, accessToken.value),
    })}`;
    const existing = requests.reads.get(dedupeKey);
    if (existing) {
      return await (existing as Promise<T>);
    }

    const pending = executeWithRefresh().finally(() => {
      if (requests.reads.get(dedupeKey) === pending) {
        requests.reads.delete(dedupeKey);
      }
    });
    requests.reads.set(dedupeKey, pending);

    return await pending;
  }

  async function authFetch<T>(path: string, options: AuthFetchOptions = {}): Promise<T> {
    const release = trackViewportRead(nuxtApp, path, options.method ?? "GET");
    try {
      return await executeAuthFetch<T>(path, options);
    } finally {
      release();
    }
  }

  async function logout(allDevices = false): Promise<void> {
    const generation = ++sessionGeneration.value;
    try {
      if (accessToken.value) {
        await $fetch(`${strapiUrl}/api/auth/logout`, {
          method: "POST",
          credentials: "include",
          headers: createRequestHeaders(undefined, accessToken.value),
          ...(allDevices
            ? {
                body: {
                  scope: "all",
                },
              }
            : {}),
        });
      }
    } catch (error) {
      appLogger.warn(
        "The remote logout request failed. The local session was still cleared.",
        error,
      );
    } finally {
      if (generation === sessionGeneration.value) {
        clearSession();
        initialized.value = true;
      }
    }
  }

  return {
    accessToken,
    user,
    role,
    initialized,
    isAuthenticated,
    isAdministrator,
    isSuperAdministrator,
    isStudent,
    isFaculty,
    isLibrarian,
    homeRoute,
    deviceIdentifier,
    deviceAccessMessage,
    membershipAccessMessage,
    ensureDeviceIdentifier,
    login,
    logout,
    initialize,
    refreshSession,
    fetchCurrentUser,
    authFetch,
    clearSession,
    getErrorMessage,
  };
}
