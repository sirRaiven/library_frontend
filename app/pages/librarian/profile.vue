<script setup lang="ts">
import { meetsPasswordPolicy, PASSWORD_REQUIREMENTS } from "~/utils/password-policy";

import AppPageHeader from "~/components/shared/AppPageHeader.vue";
import MemberProfilePhoto from "~/components/shared/MemberProfilePhoto.vue";
import StudentPhotoEditor from "~/components/librarian/StudentPhotoEditor.vue";
import type { CroppedStudentPhoto } from "~/types/studentPhoto";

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
  { label: "Username", value: profile.value?.username },
  { label: "Sign-in email", value: profile.value?.accountEmail },
  ...(profile.value?.email && profile.value.email !== profile.value.accountEmail ? [{ label: "Staff email", value: profile.value.email }] : []),
  { label: "Contact number", value: profile.value?.contactNo },
]);
const form = reactive({ currentPassword: "", password: "", passwordConfirmation: "" });
const reveal = reactive({ currentPassword: false, password: false, passwordConfirmation: false });
const passwordFields = [
  { key: "currentPassword", label: "Current password", autocomplete: "current-password" },
  { key: "password", label: "New password", autocomplete: "new-password" },
  { key: "passwordConfirmation", label: "Confirm new password", autocomplete: "new-password" },
] as const;
const passwordValid = computed(() => meetsPasswordPolicy(form.password));
const busy = ref(false);
const photoBusy = ref(false);
const photoOpen = ref(false);
const photoError = ref("");
const passwordError = ref("");
const photoForm = ref<CroppedStudentPhoto | null>(null);
const removePhotoRequested = ref(false);
const canSave = computed(() => !!profile.value && !!form.currentPassword && passwordValid.value && form.password !== form.currentPassword && form.password === form.passwordConfirmation && !maintenance.enabled.value && !busy.value);
watch(photoForm, (next, previous) => {
  if (previous?.previewUrl && previous.previewUrl !== next?.previewUrl) URL.revokeObjectURL(previous.previewUrl);
});
onBeforeUnmount(() => { if (photoForm.value?.previewUrl) URL.revokeObjectURL(photoForm.value.previewUrl); });
const photoDirty = computed(() => Boolean(photoForm.value) || removePhotoRequested.value);

function clearPassword() {
  form.currentPassword = "";
  form.password = "";
  form.passwordConfirmation = "";
}

function resetPhotoEditor() {
  photoForm.value = null;
  removePhotoRequested.value = false;
  photoError.value = "";
  photoOpen.value = false;
}

watch(section, () => {
  if (section.value !== "profile" && !photoBusy.value) resetPhotoEditor();
  if (!busy.value) {
    clearPassword();
    passwordError.value = "";
  }
});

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
  } catch (caught) {
    passwordError.value = auth.getErrorMessage(caught);
  } finally {
    busy.value = false;
  }
}

async function savePhoto() {
  if (!profile.value || photoBusy.value || maintenance.enabled.value || !photoDirty.value) {
    return;
  }

  photoBusy.value = true;
  photoError.value = "";
  try {
    if (removePhotoRequested.value) {
      await account.removePhoto();
      toast.add({ title: "Profile photo removed", color: "success" });
    } else if (photoForm.value) {
      await account.uploadPhoto(photoForm.value.file);
      toast.add({ title: "Profile photo updated", color: "success" });
    }

    resetPhotoEditor();
  } catch (caught) {
    photoError.value = auth.getErrorMessage(caught);
  } finally {
    photoBusy.value = false;
  }
}

function formatDate(value?: string | null) {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not available" : new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }).format(date);
}

onMounted(() => {
  if (!profile.value && !account.loading.value && !account.error.value) {
    void account.refresh();
  }
});
</script>

<template>
  <div class="sncbt-page-shell space-y-5 sm:space-y-6">
    <AppPageHeader title="My Account">
      <template #actions><UButton label="Refresh" icon="i-lucide-refresh-cw" color="neutral" variant="outline" :loading="account.loading.value" :disabled="busy || photoBusy" @click="account.refresh" /></template>
    </AppPageHeader>

    <div v-if="account.loading.value && !profile" class="space-y-4" role="status" aria-label="Loading account">
      <USkeleton class="h-32 w-full rounded-lg" />
      <USkeleton class="h-48 w-full rounded-lg" />
    </div>

    <UAlert
      v-else-if="!profile"
      color="neutral"
      variant="subtle"
      icon="i-lucide-info"
      title="Account information unavailable"
      :description="account.error.value || 'Your staff profile could not be loaded.'"
    >
      <template #actions>
        <UButton label="Try again" color="neutral" variant="outline" :loading="account.loading.value" @click="account.refresh" />
      </template>
    </UAlert>

    <template v-else>
      <UCard class="sncbt-account-identity-card" :ui="{ body: 'p-5 sm:p-6' }">
        <div class="relative z-[1] libis-account-overview">
          <div class="flex min-w-0 flex-1 flex-wrap items-center gap-4 sm:gap-5">
          <MemberProfilePhoto :photo-url="profile.photoUrl" :name="profile.fullName || profile.username" size="profile" />

          <div class="min-w-0 flex-1 basis-44">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="break-words text-xl font-bold text-highlighted sm:text-2xl">{{ profile.fullName || profile.username }}</h2>
              <UBadge :label="profile.status" :color="profile.status === 'Active' ? 'success' : 'warning'" variant="soft" />
            </div>
            <p class="mt-1 break-words text-sm text-muted">{{ profile.position || 'Librarian' }}</p>
            <p v-if="profile.employeeNo" class="mt-1 text-sm font-semibold text-primary">{{ profile.employeeNo }}</p>
          </div>
          </div>
          <UButton :label="profile.photoUrl ? 'Change photo' : 'Add photo'" icon="i-lucide-camera" color="neutral" variant="outline" :disabled="busy || photoBusy || maintenance.enabled.value" :aria-expanded="photoOpen" @click="section = 'profile'; photoOpen = true" />
        </div>
      </UCard>

      <div class="libis-account-layout">
        <aside>
          <UCard class="sncbt-account-settings-nav" :ui="{ body: 'p-2.5 sm:p-3' }">
            <div class="libis-account-tabs" role="group" aria-label="Account settings sections">
        <UButton
          v-for="item in sections"
          :key="item.value"
          :label="item.label"
          :icon="item.icon"
          :color="section === item.value ? 'primary' : 'neutral'"
          :variant="section === item.value ? 'soft' : 'ghost'"
          class="justify-start"
          :aria-pressed="section === item.value"
          :disabled="busy || photoBusy"
          @click="section = item.value"
        />
            </div>
          </UCard>
        </aside>
        <div class="min-w-0 space-y-5">
      <template v-if="section === 'profile'">
      <UCard :ui="{ body: 'p-4 sm:p-6' }">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-lg font-semibold text-highlighted">Staff information</h2>
        </div>

        <dl class="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <div v-for="field in fields" :key="field.label" class="libis-profile-field">
            <dt class="text-xs text-muted">{{ field.label }}</dt>
            <dd class="mt-1 break-words text-sm font-medium text-highlighted">{{ field.value || 'Not provided' }}</dd>
          </div>
        </dl>
      </UCard>

      <UCard v-if="photoOpen" :ui="{ body: 'p-4 sm:p-6' }">
        <div class="space-y-4">
          <StudentPhotoEditor
            :model-value="photoForm"
            :existing-url="removePhotoRequested ? null : profile.photoUrl"
            purpose="profile"
            :allow-remove="Boolean(profile.photoUrl)"
            :disabled="photoBusy || maintenance.enabled.value"
            title="Profile photo"
            description="Choose a photo and adjust the crop."
            @remove="removePhotoRequested = true"
            @update:model-value="(value) => { photoForm = value; photoError = ''; if (value) removePhotoRequested = false; }"
          />

          <UAlert v-if="removePhotoRequested" color="warning" variant="soft" description="Your photo will be removed when you save." />
          <UAlert v-if="photoError" color="error" variant="soft" :description="photoError" />
          <div class="flex flex-wrap gap-2">
            <UButton
              label="Save photo"
              icon="i-lucide-save"
              :disabled="!photoDirty || maintenance.enabled.value"
              :loading="photoBusy"
              @click="savePhoto"
            />
            <UButton
              label="Cancel"
              color="neutral"
              variant="outline"
              :disabled="photoBusy"
              @click="resetPhotoEditor"
            />
          </div>

          <UAlert v-if="maintenance.enabled.value" color="warning" variant="soft" description="Photo updates are unavailable during maintenance." />
        </div>
      </UCard>

      </template>
      <UCard v-else-if="section === 'password'" :ui="{ body: 'p-4 sm:p-6' }">
        <div class="space-y-1">
          <h2 class="text-lg font-semibold text-highlighted">Change password</h2>
          <p class="text-sm text-muted">Changing your password signs you out.</p>
        </div>

        <form class="mt-5 max-w-lg space-y-4" @submit.prevent="changePassword">
          <UFormField v-for="field in passwordFields" :key="field.key" :label="field.label" required>
            <UInput v-model="form[field.key]" :type="reveal[field.key] ? 'text' : 'password'" :autocomplete="field.autocomplete" :disabled="busy || maintenance.enabled.value" class="w-full">
              <template #trailing>
                <UButton type="button" color="neutral" variant="ghost" size="xs" :icon="reveal[field.key] ? 'i-lucide-eye-off' : 'i-lucide-eye'" :aria-label="`${reveal[field.key] ? 'Hide' : 'Show'} ${field.label.toLowerCase()}`" :aria-pressed="reveal[field.key]" @click="reveal[field.key] = !reveal[field.key]" />
              </template>
            </UInput>
          </UFormField>

          <p class="text-xs leading-5 text-muted">{{ PASSWORD_REQUIREMENTS }}</p>
          <UAlert v-if="passwordError" color="error" variant="soft" :description="passwordError" />
          <UAlert v-if="maintenance.enabled.value" color="warning" variant="soft" description="Password changes are unavailable during maintenance." />
          <UButton type="submit" label="Change password" :disabled="!canSave" :loading="busy" />
        </form>
      </UCard>

      <UCard v-else :ui="{ body: 'p-4 sm:p-6' }">
        <h2 class="text-lg font-semibold text-highlighted">Current sign-in</h2>

        <dl v-if="monitoring.data.value" class="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div><dt class="text-xs text-muted">Device</dt><dd class="mt-1 break-words text-sm font-medium">{{ monitoring.device.value?.displayName || 'Not available' }}</dd></div>
          <div><dt class="text-xs text-muted">Browser</dt><dd class="mt-1 text-sm font-medium">{{ monitoring.device.value?.browser || 'Not available' }}</dd></div>
          <div><dt class="text-xs text-muted">Operating system</dt><dd class="mt-1 text-sm font-medium">{{ monitoring.device.value?.operatingSystem || 'Not available' }}</dd></div>
          <div><dt class="text-xs text-muted">Signed in</dt><dd class="mt-1 text-sm font-medium">{{ formatDate(monitoring.data.value?.loginAt) }}</dd></div>
        </dl>
        <p v-else class="mt-3 text-sm text-muted">{{ monitoring.starting.value ? 'Loading current sign-in…' : 'Current device information is unavailable.' }}</p>
      </UCard>
        </div>
      </div>
    </template>
  </div>
</template>
