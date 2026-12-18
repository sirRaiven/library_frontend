<script setup lang="ts">
import LibraryFooter from "~/components/shared/LibraryFooter.vue";
import { signInErrorMessage } from "~/utils/user-facing-error";
import type {
  FormError,
  FormSubmitEvent,
} from "@nuxt/ui";

interface LoginForm {
  identifier: string;
  password: string;
}

definePageMeta({
  layout: "default",
  title: "Sign In",
});

const route = useRoute();
const auth = useAuth();
const maintenance = useSystemMaintenance();

const form = reactive<LoginForm>({
  identifier: "",
  password: "",
});

const showPassword = ref(false);

function safeInternalRedirect(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("/")) {
    return null;
  }

  try {
    const baseOrigin = "https://sncbt.local";
    const target = new URL(value, baseOrigin);

    if (target.origin !== baseOrigin) {
      return null;
    }

    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return null;
  }
}

const isLoggingIn = ref(false);
const loginStatus = computed(() => isLoggingIn.value ? "Signing you in…" : "");
const loginError = ref("");

const blockedDeviceNotice = computed(() => {
  if (route.query.access !== "device-blocked") return "";

  return "This device cannot be used to sign in. Please try another device or ask Library staff for help.";
});

const membershipAccessNotice = computed(() => {
  if (
    route.query.access !== "membership-required" &&
    route.query.access !== "account-restricted" &&
    !auth.membershipAccessMessage.value
  ) {
    return "";
  }

  return auth.membershipAccessMessage.value || (route.query.access === "account-restricted"
    ? "Your account or Library profile needs attention. Contact the Library for assistance."
    : "Your library membership needs attention. Please visit the Library for assistance.");
});

function validate(
  state: Partial<LoginForm>,
): FormError[] {
  const errors: FormError[] = [];

  if (!state.identifier?.trim()) {
    errors.push({
      name: "identifier",
      message: "Email or username is required.",
    });
  }

  if (!state.password) {
    errors.push({
      name: "password",
      message: "Password is required.",
    });
  }

  return errors;
}

async function handleLogin(
  event: FormSubmitEvent<LoginForm>,
) {
  if (isLoggingIn.value) {
    return;
  }

  loginError.value = "";
  isLoggingIn.value = true;

  try {
    await auth.login(
      event.data.identifier,
      event.data.password,
    );

    if (
      auth.role.value !== "super-administrator" &&
      auth.role.value !== "administrator" &&
      auth.role.value !== "librarian" &&
      auth.role.value !== "student" &&
      auth.role.value !== "faculty"
    ) {
      auth.clearSession();
      loginError.value =
        "We could not open a Library page for this account. Please ask Library staff for help.";
      return;
    }

    const requestedRedirect = safeInternalRedirect(
      route.query.redirect,
    );
    const destination =
      requestedRedirect ?? auth.homeRoute.value;

    // Use a document navigation after authentication. Protected portal pages
    // are client-rendered and code-split; a fresh document avoids Firefox
    // racing a route-chunk import against the sign-in page's pending prefetches.
    await navigateTo(destination, { external: true });
  } catch (error) {
    loginError.value = signInErrorMessage(error);
  } finally {
    isLoggingIn.value = false;
  }
}

onMounted(() => {
  void maintenance.refresh().catch(() => undefined);
});
</script>

<template>
  <div class="sncbt-signin libis-login min-h-dvh text-default">
    <div class="libis-login__shell">
      <header class="libis-login__toolbar">
        <UColorModeButton color="neutral" variant="ghost" square size="lg" aria-label="Change color theme" />
      </header>

      <main id="main-content" tabindex="-1" class="libis-login__main">
        <div class="libis-login__content">
          <div class="libis-login__identity">
            <img src="/sncbt-library-logo.png" alt="" width="68" height="68" class="libis-login__logo" decoding="async" />
            <p class="libis-login__name">SNC-LIBIS</p>
            <p class="libis-login__expansion">Library Integrated Services and Information System</p>
          </div>

          <section class="libis-login__panel" aria-labelledby="signin-heading">
            <h1 id="signin-heading" class="text-xl font-semibold tracking-tight text-highlighted">Sign in</h1>

            <div v-if="maintenance.enabled.value || blockedDeviceNotice || membershipAccessNotice" class="mt-4 space-y-2">
              <UAlert v-if="maintenance.enabled.value" color="warning" variant="soft"
                icon="i-lucide-construction" title="Library maintenance"
                description="Some Library features are temporarily limited. You can still sign in and view available information." />
              <UAlert v-if="blockedDeviceNotice" color="error" variant="soft"
                icon="i-lucide-shield-ban" title="Sign-in unavailable on this device"
                :description="blockedDeviceNotice" />
              <UAlert v-if="membershipAccessNotice" color="warning" variant="soft"
                icon="i-lucide-calendar-x-2" title="Library access needs attention"
                :description="membershipAccessNotice" />
            </div>

            <UForm :validate="validate" :state="form" :aria-busy="isLoggingIn"
              class="mt-5 space-y-4" @submit="handleLogin">
              <UFormField name="identifier" label="Email or username">
                <UInput v-model="form.identifier" color="neutral" variant="outline"
                  autocomplete="username" autocapitalize="none" :spellcheck="false" size="xl"
                  :disabled="isLoggingIn" class="w-full"
                  :ui="{ base: 'h-12 rounded-lg' }" />
              </UFormField>

              <UFormField name="password" label="Password">
                <UInput v-model="form.password" :type="showPassword ? 'text' : 'password'"
                  color="neutral" variant="outline" autocomplete="current-password"
                  size="xl" :disabled="isLoggingIn" class="w-full" :ui="{ base: 'h-12 rounded-lg' }">
                  <template #trailing>
                    <button type="button" class="sncbt-password-toggle libis-login__password-toggle"
                      :disabled="isLoggingIn"
                      :aria-label="showPassword ? 'Hide password' : 'Show password'"
                      :aria-pressed="showPassword"
                      @click="showPassword = !showPassword">
                      <UIcon :name="showPassword ? 'i-lucide-eye-off' : 'i-lucide-eye'" class="size-5" aria-hidden="true" />
                    </button>
                  </template>
                </UInput>
              </UFormField>

              <UAlert v-if="loginError" role="alert" color="error" variant="soft"
                icon="i-lucide-circle-alert" title="Unable to sign in" :description="loginError" />
              <UButton type="submit" color="primary" size="xl" block
                :loading="isLoggingIn" :disabled="isLoggingIn"
                class="h-12 rounded-lg font-semibold">
                {{ isLoggingIn ? 'Signing in…' : 'Sign in' }}
              </UButton>
            </UForm>
            <div role="status" class="sr-only">{{ loginStatus }}</div>
          </section>
          <div class="mt-4 flex justify-center">
            <UButton to="/books" label="Browse library books" icon="i-lucide-book-open" color="neutral" variant="outline" />
          </div>
          <p class="libis-login__help">Need account help? Contact Library staff.</p>
        </div>
      </main>

      <LibraryFooter />
    </div>
  </div>
</template>

<style scoped>
.libis-login__shell {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  max-width: 96rem;
  margin-inline: auto;
  padding-inline: clamp(1rem, 3vw, 2.5rem);
}
.libis-login__toolbar {
  display: flex;
  justify-content: flex-end;
  padding-block: .75rem;
}
.libis-login__toolbar :deep(button) { min-width: 44px; min-height: 44px; }
.libis-login__main {
  flex: 1 0 auto;
  display: grid;
  place-items: center;
  padding-block: clamp(1rem, 4vh, 2.5rem);
  min-width: 0;
}
.libis-login__content { width: 100%; max-width: 27rem; min-width: 0; }
.libis-login__identity { text-align: center; margin-bottom: 1.5rem; }
.libis-login__logo {
  display: block;
  width: 4.25rem;
  height: 4.25rem;
  object-fit: contain;
  margin: 0 auto .75rem;
  padding: 3px;
  border-radius: .75rem;
  background: #fff;
}
.libis-login__name {
  font-size: 1.75rem;
  line-height: 1.2;
  font-weight: 700;
  letter-spacing: -.025em;
  color: var(--ui-text-highlighted);
}
.libis-login__expansion {
  color: var(--ui-text-muted);
  font-size: .875rem;
  line-height: 1.5;
  margin: .375rem auto 0;
  max-width: 23rem;
  text-wrap: balance;
}
.libis-login__panel {
  background: var(--ui-bg);
  border: 1px solid var(--ui-border);
  border-radius: .875rem;
  padding: clamp(1.125rem, 4vw, 2rem);
  box-shadow: 0 2px 10px rgb(15 23 42 / .035);
}
.libis-login__password-toggle { width: 2.75rem; height: 2.75rem; }
.libis-login__help {
  color: var(--ui-text-muted);
  text-align: center;
  font-size: .8125rem;
  line-height: 1.5;
  margin-top: 1rem;
}
@media (max-width: 639px) {
  .libis-login__identity { margin-bottom: 1.125rem; }
  .libis-login__logo { width: 3.75rem; height: 3.75rem; }
  .libis-login__name { font-size: 1.5rem; }
}
@media screen and (prefers-reduced-motion: no-preference) {
  .libis-login__identity { animation: libis-login-identity-in 220ms ease-out both; }
  @keyframes libis-login-identity-in {
    from { opacity: .7; transform: translateY(4px); }
    to { opacity: 1; transform: translateY(0); }
  }
}
@media (prefers-reduced-motion: reduce) {
  .libis-login__identity { animation: none; }
}
</style>
