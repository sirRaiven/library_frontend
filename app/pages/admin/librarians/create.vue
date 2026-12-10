<script setup lang="ts">
import { passwordChecks as policyChecks, meetsPasswordPolicy, PASSWORD_REQUIREMENTS } from "~/utils/password-policy";

import AppDataSkeleton from "~/components/shared/AppDataSkeleton.vue";
import type { FormError, FormSubmitEvent } from "@nuxt/ui";
import type { CreateAdminLibrarianInput } from "~/composables/useAdminLibrarians";

definePageMeta({
  layout: "admin",
  middleware: ["admin"],
  title: "Add Librarian",
});

const api = useAdminLibrarians();
const libraryOptions = useLibraryOptions();
const auth = useAuth();
const toast = useToast();
const saving = ref(false);
const showPassword = ref(false);
const initialOptionsPending = ref(true);

const form = reactive<CreateAdminLibrarianInput>({
  employeeNo: "",
  firstName: "",
  middleName: "",
  lastName: "",
  email: "",
  contactNo: "",
  positionCode: "",
  username: "",
  password: "",
});

const librarianPositionOptions = computed(() => libraryOptions.librarianPositions.value);

const passwordChecks = computed(() => [
  { label: "At least 6 characters", passed: policyChecks(form.password).length },
  { label: "No more than 72 UTF-8 bytes", passed: policyChecks(form.password).byteLimit },
  { label: "At least one uppercase letter (A–Z)", passed: policyChecks(form.password).uppercase },
  { label: "At least one special character (e.g. @#$%)", passed: policyChecks(form.password).special },
]);

function validate(state: Partial<CreateAdminLibrarianInput>): FormError[] {
  const errors: FormError[] = [];
  const required: Array<keyof CreateAdminLibrarianInput> = [
    "employeeNo",
    "firstName",
    "lastName",
    "email",
    "positionCode",
    "username",
    "password",
  ];

  for (const name of required) {
    if (!String(state[name] ?? "").trim()) {
      errors.push({ name, message: "This field is required." });
    }
  }

  if (state.email && !/^\S+@\S+\.\S+$/.test(state.email)) {
    errors.push({ name: "email", message: "Enter a valid email address." });
  }
  if (state.username && state.username.trim().length < 3) {
    errors.push({ name: "username", message: "Use at least 3 characters." });
  }
  if (state.password && !meetsPasswordPolicy(state.password)) {
    errors.push({ name: "password", message: PASSWORD_REQUIREMENTS });
  }

  return errors;
}

async function loadReferenceData() {
  initialOptionsPending.value = true;
  try {
    await libraryOptions.loadOperational();
    form.positionCode ||= librarianPositionOptions.value[0]?.value ?? "";
  } catch (error) {
    toast.add({
      title: "Unable to load Librarian positions",
      description: auth.getErrorMessage(error),
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    initialOptionsPending.value = false;
  }
}

onMounted(() => {
  void loadReferenceData();
});

async function submit(event: FormSubmitEvent<CreateAdminLibrarianInput>) {
  if (saving.value) return;
  saving.value = true;

  try {
    const record = await api.create(event.data);
    toast.add({
      title: "Librarian account created",
      description: `${record.fullName} can sign in using the new Librarian account.`,
      color: "success",
      icon: "i-lucide-user-check",
    });
    await navigateTo("/admin/librarians");
  } catch (error) {
    toast.add({
      title: "Unable to create Librarian",
      description: auth.getErrorMessage(error),
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="sncbt-page-shell sncbt-staff-page space-y-6">
    <AdminPageHeader
      eyebrow="Librarians"
      title="Add a Librarian"
      description="Add a staff profile and sign-in account for a new Librarian."
      icon="i-lucide-user-plus"
    >
      <template #actions>
        <UButton label="Back to Librarians" icon="i-lucide-arrow-left" color="neutral" variant="outline" to="/admin/librarians" />
      </template>
    </AdminPageHeader>

    <AppDataSkeleton v-if="initialOptionsPending" variant="form" :rows="6" label="Loading staff position choices" />
    <UAlert v-if="!initialOptionsPending && libraryOptions.error.value" color="warning" variant="soft"
      icon="i-lucide-triangle-alert" title="Staff positions are unavailable"
      :description="libraryOptions.error.value" />
    <UForm v-if="!initialOptionsPending" :state="form" :validate="validate" class="grid gap-6 xl:grid-cols-[1fr_22rem]" @submit="submit">
      <div class="space-y-6">
        <UCard>
          <template #header>
            <div>
              <h2 class="font-semibold text-highlighted">Library Staff Information</h2>
              <p class="mt-1 text-xs text-muted">Official details shown in the staff directory and transaction records.</p>
            </div>
          </template>
          <div class="grid gap-4 sm:grid-cols-2">
            <UFormField name="employeeNo" label="Employee Number" required>
              <UInput v-model="form.employeeNo" placeholder="e.g., EMP-2026-001" class="w-full" />
            </UFormField>
            <UFormField name="positionCode" label="Position" required>
              <USelect v-model="form.positionCode" :items="librarianPositionOptions" class="w-full" />
            </UFormField>
            <UFormField name="firstName" label="First Name" required>
              <UInput v-model="form.firstName" class="w-full" />
            </UFormField>
            <UFormField name="middleName" label="Middle Name">
              <UInput v-model="form.middleName" class="w-full" />
            </UFormField>
            <UFormField name="lastName" label="Last Name" required>
              <UInput v-model="form.lastName" class="w-full" />
            </UFormField>
            <UFormField name="contactNo" label="Contact Number">
              <UInput v-model="form.contactNo" autocomplete="tel" class="w-full" />
            </UFormField>
            <UFormField name="email" label="Official Email Address" required class="sm:col-span-2">
              <UInput v-model="form.email" type="email" autocomplete="email" class="w-full" />
            </UFormField>
          </div>
        </UCard>

        <UCard>
          <template #header>
            <div>
              <h2 class="font-semibold text-highlighted">Secured Sign-In Account</h2>
              <p class="mt-1 text-xs text-muted">The temporary password is shown only during account creation. Provide it securely to the Librarian.</p>
            </div>
          </template>
          <div class="grid gap-4 sm:grid-cols-2">
            <UFormField name="username" label="Username" required>
              <UInput v-model="form.username" autocomplete="off" class="w-full" />
            </UFormField>
            <UFormField name="password" label="Temporary Password" required>
              <UInput
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="new-password"
                class="w-full"
              >
                <template #trailing>
                  <UButton
                    type="button"
                    :icon="showPassword ? 'i-lucide-eye-off' : 'i-lucide-eye'"
                    color="neutral"
                    variant="ghost"
                    square
                    size="sm"
                    :aria-label="showPassword ? 'Hide password' : 'Show password'"
                    @click="() => { showPassword = !showPassword; }"
                  />
                </template>
              </UInput>
            </UFormField>
          </div>
          <div class="mt-4 grid gap-2 sm:grid-cols-2">
            <div v-for="check in passwordChecks" :key="check.label" class="flex items-center gap-2 text-xs" :class="check.passed ? 'text-success' : 'text-muted'">
              <UIcon :name="check.passed ? 'i-lucide-circle-check' : 'i-lucide-circle'" class="size-4" />
              <span>{{ check.label }}</span>
            </div>
          </div>
        </UCard>

        <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <UButton label="Cancel" color="neutral" variant="outline" to="/admin/librarians" :disabled="saving" />
          <UButton type="submit" label="Create Librarian Account" icon="i-lucide-user-plus" :loading="saving" />
        </div>
      </div>

      <aside class="space-y-4">
        <UCard>
          <template #header>
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-shield-check" class="size-5 text-primary" />
              <h2 class="font-semibold text-highlighted">Security Controls</h2>
            </div>
          </template>
          <ul class="space-y-3 text-sm leading-5 text-muted">
            <li class="flex gap-2"><UIcon name="i-lucide-check" class="mt-0.5 size-4 shrink-0 text-success" />Assigned only to the Librarian application role.</li>
            <li class="flex gap-2"><UIcon name="i-lucide-check" class="mt-0.5 size-4 shrink-0 text-success" />The password is stored securely and is not displayed again.</li>
            <li class="flex gap-2"><UIcon name="i-lucide-check" class="mt-0.5 size-4 shrink-0 text-success" />Profile and account are explicitly linked.</li>
            <li class="flex gap-2"><UIcon name="i-lucide-check" class="mt-0.5 size-4 shrink-0 text-success" />Creation is written to the audit log.</li>
          </ul>
        </UCard>

        <UAlert
          color="warning"
          variant="soft"
          icon="i-lucide-key-round"
          title="Share credentials securely"
          description="Do not send the temporary password in an open group chat or include it in printed reports."
        />
      </aside>
    </UForm>
  </div>
</template>
