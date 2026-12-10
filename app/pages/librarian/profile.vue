<script setup lang="ts">
import AppPageHeader from "~/components/shared/AppPageHeader.vue";
import MemberProfilePhoto from "~/components/shared/MemberProfilePhoto.vue";

definePageMeta({ layout: "librarian", title: "My Account" });
const auth = useAuth();
const account = useLibrarianAccount();
const monitoring = usePortalMonitoring();
const maintenance = useSystemMaintenance();
const toast = useToast();
const profile = account.profile;
const section = ref("profile");
const sections = [
  { label: "Profile", value: "profile", icon: "i-lucide-user-round" },
  { label: "Password", value: "password", icon: "i-lucide-key-round" },
  { label: "Current sign-in", value: "session", icon: "i-lucide-monitor-smartphone" },
];
const fields = computed(() => [
  { label: "Employee number", value: profile.value?.employeeNo },
  { label: "Position", value: profile.value?.position },
  { label: "Username", value: profile.value?.username },
  { label: "Sign-in email", value: profile.value?.accountEmail },
  { label: "Staff email", value: profile.value?.email },
  { label: "Contact number", value: profile.value?.contactNo },
]);
const form = reactive({ currentPassword: "", password: "", passwordConfirmation: "" });
const reveal = reactive({ currentPassword: false, password: false, passwordConfirmation: false });
const passwordFields = [
  { key: "currentPassword", label: "Current password", autocomplete: "current-password" },
  { key: "password", label: "New password", autocomplete: "new-password" },
  { key: "passwordConfirmation", label: "Confirm new password", autocomplete: "new-password" },
] as const;
const passwordValid = computed(() => form.password.length >= 12 && new TextEncoder().encode(form.password).length <= 72 && /[a-z]/.test(form.password) && /[A-Z]/.test(form.password) && /[0-9]/.test(form.password) && /[^A-Za-z0-9]/.test(form.password));
const busy = ref(false);
const passwordError = ref("");
const canSave = computed(() => !!profile.value && !!form.currentPassword && passwordValid.value && form.password !== form.currentPassword && form.password === form.passwordConfirmation && !maintenance.enabled.value && !busy.value);
function clearPassword() { form.currentPassword = ""; form.password = ""; form.passwordConfirmation = ""; }
watch(section, () => { if (!busy.value) { clearPassword(); passwordError.value = ""; } });
async function changePassword() {
  if (!canSave.value) return;
  busy.value = true;
  passwordError.value = "";
  try {
    await auth.authFetch("/api/librarian-account/change-password", { method: "POST", body: { ...form } });
    clearPassword();
    account.reset();
    auth.clearSession();
    toast.add({ title: "Password changed", description: "Sign in again with your new password.", color: "success" });
    await navigateTo("/", { replace: true });
  } catch (caught) { passwordError.value = auth.getErrorMessage(caught); }
  finally { busy.value = false; }
}
function formatDate(value?: string | null) {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not available" : new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }).format(date);
}
onMounted(() => { if (!profile.value && !account.loading.value && !account.error.value) void account.refresh(); });
</script>

<template>
  <div class="sncbt-page-shell space-y-5 sm:space-y-6">
    <AppPageHeader title="My Account" description="View your staff profile and manage your account password." />
    <div v-if="account.loading.value && !profile" class="space-y-4" role="status" aria-label="Loading account">
      <USkeleton class="h-32 w-full rounded-lg" /><USkeleton class="h-48 w-full rounded-lg" />
    </div>
    <UAlert v-else-if="!profile" color="neutral" variant="subtle" icon="i-lucide-info" title="Account information unavailable" :description="account.error.value || 'Your staff profile could not be loaded.'">
      <template #actions><UButton label="Try again" color="neutral" variant="outline" :loading="account.loading.value" @click="account.refresh" /></template>
    </UAlert>
    <template v-else>
      <UCard :ui="{ body: 'p-4 sm:p-6' }">
        <div class="flex min-w-0 flex-wrap items-center gap-4 sm:gap-5">
          <MemberProfilePhoto :photo-url="profile.photoUrl" :name="profile.fullName || profile.username" size="profile" />
          <div class="min-w-0 flex-1 basis-44">
            <h2 class="break-words text-xl font-semibold text-highlighted sm:text-2xl">{{ profile.fullName || profile.username }}</h2>
            <p class="mt-1 break-words text-sm text-muted">{{ profile.position || 'Librarian' }}<template v-if="profile.employeeNo"> · {{ profile.employeeNo }}</template></p>
            <UBadge class="mt-2" :label="profile.status" :color="profile.status === 'Active' ? 'success' : 'warning'" variant="soft" />
          </div>
        </div>
      </UCard>
      <div class="flex flex-wrap gap-2 border-b border-default pb-3" role="group" aria-label="Account sections">
        <UButton v-for="item in sections" :key="item.value" :label="item.label" :icon="item.icon" :color="section === item.value ? 'primary' : 'neutral'" :variant="section === item.value ? 'soft' : 'ghost'" :aria-pressed="section === item.value" :disabled="busy" @click="section = item.value" />
      </div>
      <UCard v-if="section === 'profile'" :ui="{ body: 'p-4 sm:p-6' }">
        <h2 class="text-base font-semibold text-highlighted">Staff information</h2>
        <dl class="mt-4 grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
          <div v-for="field in fields" :key="field.label" class="min-w-0"><dt class="text-xs text-muted">{{ field.label }}</dt><dd class="mt-1 break-words text-sm font-medium text-highlighted">{{ field.value || 'Not provided' }}</dd></div>
        </dl>
        <p class="mt-5 border-t border-default pt-4 text-sm text-muted">Contact the system administrator to update your official staff information or profile photo.</p>
      </UCard>
      <UCard v-else-if="section === 'password'" :ui="{ body: 'p-4 sm:p-6' }">
        <h2 class="text-base font-semibold text-highlighted">Change password</h2>
        <p class="mt-1 text-sm text-muted">Changing your password signs you out of your active authentication sessions.</p>
        <form class="mt-5 max-w-lg space-y-4" @submit.prevent="changePassword">
          <UFormField v-for="field in passwordFields" :key="field.key" :label="field.label" required>
            <UInput v-model="form[field.key]" :type="reveal[field.key] ? 'text' : 'password'" :autocomplete="field.autocomplete" :disabled="busy || maintenance.enabled.value" class="w-full">
              <template #trailing><UButton type="button" color="neutral" variant="ghost" size="xs" :icon="reveal[field.key] ? 'i-lucide-eye-off' : 'i-lucide-eye'" :aria-label="`${reveal[field.key] ? 'Hide' : 'Show'} ${field.label.toLowerCase()}`" :aria-pressed="reveal[field.key]" @click="reveal[field.key] = !reveal[field.key]" /></template>
            </UInput>
          </UFormField>
          <p class="text-xs leading-5 text-muted">Use at least 12 characters, with uppercase and lowercase letters, a number and a symbol. Maximum 72 UTF-8 bytes.</p>
          <UAlert v-if="passwordError" color="error" variant="soft" :description="passwordError" />
          <UAlert v-if="maintenance.enabled.value" color="warning" variant="soft" description="Password changes are unavailable during maintenance." />
          <UButton type="submit" label="Change password" :disabled="!canSave" :loading="busy" />
        </form>
      </UCard>
      <UCard v-else :ui="{ body: 'p-4 sm:p-6' }">
        <h2 class="text-base font-semibold text-highlighted">Current sign-in</h2>
        <dl v-if="monitoring.data.value" class="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div><dt class="text-xs text-muted">Device</dt><dd class="mt-1 break-words text-sm font-medium">{{ monitoring.device.value?.displayName || 'Not available' }}</dd></div>
          <div><dt class="text-xs text-muted">Browser</dt><dd class="mt-1 text-sm font-medium">{{ monitoring.device.value?.browser || 'Not available' }}</dd></div>
          <div><dt class="text-xs text-muted">Operating system</dt><dd class="mt-1 text-sm font-medium">{{ monitoring.device.value?.operatingSystem || 'Not available' }}</dd></div>
          <div><dt class="text-xs text-muted">Signed in</dt><dd class="mt-1 text-sm font-medium">{{ formatDate(monitoring.data.value?.loginAt) }}</dd></div>
        </dl>
        <p v-else class="mt-3 text-sm text-muted">{{ monitoring.starting.value ? 'Loading current sign-in…' : 'Current device information is unavailable.' }}</p>
      </UCard>
    </template>
  </div>
</template>
