<script setup lang="ts">
import { memberMessage } from "~/utils/member-friendly-copy";
import MemberProfilePhoto from "~/components/shared/MemberProfilePhoto.vue";
import FacultyLibraryBarcode from "~/components/faculty/FacultyLibraryBarcode.vue";
import AppFormSection from "~/components/shared/AppFormSection.vue";
import AppStickyFormActions from "~/components/shared/AppStickyFormActions.vue";
definePageMeta({
  layout: "faculty",
  middleware: ["faculty"],
  title: "My Account",
});

const portal = useFacultyPortal();
const toast = useToast();
const saving = ref(false);

const form = reactive({
  email: "",
  contactNo: "",
  address: "",
});

const faculty = computed(() => portal.dashboard.value.faculty);

function fillForm() {
  form.email = faculty.value?.email ?? "";
  form.contactNo = faculty.value?.contactNo ?? "";
  form.address = faculty.value?.address ?? "";
}

async function load() {
  try {
    await portal.loadDashboard();
    fillForm();
  } catch (error) {
    toast.add({
      title: "Faculty account details unavailable",
      description: memberMessage(portal.error.value || "Please refresh the page."),
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  }
}

async function save() {
  if (saving.value) return;
  saving.value = true;
  try {
    await portal.updateProfile(form);
    fillForm();
    toast.add({
      title: "Contact information updated",
      description: "Your Faculty contact information was saved.",
      color: "success",
      icon: "i-lucide-circle-check",
    });
  } catch (error) {
    toast.add({
      title: "Account details not updated",
      description: memberMessage(useAuth().getErrorMessage(error)),
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="sncbt-page-shell sncbt-member-page sncbt-page-shell-narrow space-y-5 sm:space-y-6">
    <FacultyPageHeader
      eyebrow="Account"
      title="My Account"
      description="View your library barcode and update your contact details."
      icon="i-lucide-user-round-cog"
    />

    <UAlert v-if="portal.error.value" color="error" variant="soft" title="Account details unavailable" :description="memberMessage(portal.error.value)" />
    <UButton v-if="portal.error.value && !faculty" label="Retry" icon="i-lucide-refresh-cw" :loading="portal.loading.value" @click="load" />
    <div v-if="portal.loading.value && !faculty" class="grid gap-5 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
      <USkeleton class="h-80 rounded-2xl" />
      <USkeleton class="h-80 rounded-2xl" />
    </div>

    <template v-else-if="faculty">
      <UCard class="sncbt-account-identity-card" :ui="{ body: 'p-5 sm:p-6' }">
        <div class="libis-account-overview">
          <div class="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
            <MemberProfilePhoto :photo-url="faculty.photoUrl" :name="faculty.fullName" size="profile" />
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="break-words text-xl font-bold text-highlighted sm:text-2xl">{{ faculty.fullName }}</h2>
                <UBadge :label="faculty.status" :color="faculty.status === 'Active' ? 'success' : 'warning'" variant="soft" />
              </div>
              <p class="mt-1 text-sm font-semibold text-primary">{{ faculty.employeeNo }}</p>
              <p class="mt-1 text-sm text-muted">{{ faculty.designation || 'Faculty member' }} · {{ faculty.department }}</p>
            </div>
          </div>


        </div>
      </UCard>

      <FacultyLibraryBarcode :barcode="faculty.barcode" :name="faculty.fullName" :status="faculty.status" />
      <div class="libis-member-two-column">
        <UCard :ui="{ body: 'p-5 sm:p-6' }">
          <div class="flex items-start justify-between gap-3">
            <div>
              <h2 class="text-lg font-semibold text-highlighted">Faculty information</h2>
              <p class="mt-1 text-sm text-muted">Library staff keep these details up to date.</p>
            </div>
            <UBadge label="Managed by the Library" color="info" variant="soft" icon="i-lucide-lock-keyhole" />
          </div>

          <dl class="mt-5 space-y-3">
            <div class="libis-profile-field">
              <dt class="text-xs text-muted">Employee number</dt>
              <dd class="mt-1 text-sm font-semibold text-highlighted">{{ faculty.employeeNo }}</dd>
            </div>
            <div class="libis-profile-field">
              <dt class="text-xs text-muted">Library barcode</dt>
              <dd class="mt-1 break-all font-mono text-sm font-semibold text-highlighted">{{ faculty.barcode }}</dd>
            </div>
            <div class="libis-profile-field">
              <dt class="text-xs text-muted">Designation</dt>
              <dd class="mt-1 text-sm font-semibold text-highlighted">{{ faculty.designation || 'Not recorded' }}</dd>
            </div>
            <div class="libis-profile-field">
              <dt class="text-xs text-muted">Department</dt>
              <dd class="mt-1 text-sm font-semibold text-highlighted">{{ faculty.department }}</dd>
            </div>
            <div class="libis-profile-field">
              <dt class="text-xs text-muted">Employment type</dt>
              <dd class="mt-1 text-sm font-semibold text-highlighted">{{ faculty.employmentType || 'Not recorded' }}</dd>
            </div>
          </dl>

          <UAlert
            class="mt-5"
            title="Need to correct an official detail?"
            description="Ask Library staff to correct your official staff details."
            icon="i-lucide-info"
            color="info"
            variant="soft"
          />
        </UCard>

        <AppFormSection
          title="Contact information"
          description="Update the email, contact number, and address that Library staff may use to reach you."
          icon="i-lucide-contact-round"
        >
          <div class="grid gap-5 sm:grid-cols-2">
            <UFormField label="Email address">
              <UInput v-model="form.email" type="email" icon="i-lucide-mail" autocomplete="email" class="w-full" />
            </UFormField>
            <UFormField label="Contact number">
              <UInput v-model="form.contactNo" icon="i-lucide-phone" autocomplete="tel" class="w-full" />
            </UFormField>
            <UFormField label="Current address" class="sm:col-span-2">
              <UTextarea v-model="form.address" :rows="5" autoresize class="w-full" />
            </UFormField>
          </div>

          <div class="mt-5 rounded-xl border border-primary/15 bg-primary/5 p-4">
            <div class="flex items-start gap-3">
              <div class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <UIcon name="i-lucide-mail-check" class="size-4.5" />
              </div>
              <div>
                <p class="text-sm font-semibold text-highlighted">Keep your contact details current</p>
                <p class="mt-1 text-xs leading-5 text-muted">Keep these details up to date so Library staff can contact you about your books.</p>
              </div>
            </div>
          </div>

          <AppStickyFormActions>
            <template #secondary>
              <UButton label="Reset" color="neutral" variant="outline" :disabled="saving" @click="fillForm" />
            </template>
            <UButton label="Save Changes" icon="i-lucide-save" :loading="saving" @click="save" />
          </AppStickyFormActions>
        </AppFormSection>
      </div>

      <div class="grid gap-3 sm:grid-cols-3">
        <NuxtLink to="/faculty/books" class="group rounded-xl border border-default bg-default p-4 transition hover:border-primary/35 hover:bg-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          <div class="flex items-center gap-3">
            <div class="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><UIcon name="i-lucide-book-open" class="size-4.5" /></div>
            <div class="min-w-0 flex-1"><p class="text-sm font-semibold text-highlighted">Book Collection</p><p class="mt-0.5 text-xs text-muted">Browse available titles</p></div>
            <UIcon name="i-lucide-chevron-right" class="size-4 text-dimmed group-hover:text-primary" />
          </div>
        </NuxtLink>
        <NuxtLink to="/faculty/borrowings" class="group rounded-xl border border-default bg-default p-4 transition hover:border-primary/35 hover:bg-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          <div class="flex items-center gap-3">
            <div class="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><UIcon name="i-lucide-library-big" class="size-4.5" /></div>
            <div class="min-w-0 flex-1"><p class="text-sm font-semibold text-highlighted">Borrowed Books</p><p class="mt-0.5 text-xs text-muted">See your borrowed books</p></div>
            <UIcon name="i-lucide-chevron-right" class="size-4 text-dimmed group-hover:text-primary" />
          </div>
        </NuxtLink>
        <NuxtLink to="/faculty/reports" class="group rounded-xl border border-default bg-default p-4 transition hover:border-primary/35 hover:bg-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          <div class="flex items-center gap-3">
            <div class="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><UIcon name="i-lucide-clipboard-check" class="size-4.5" /></div>
            <div class="min-w-0 flex-1"><p class="text-sm font-semibold text-highlighted">Book updates</p><p class="mt-0.5 text-xs text-muted">See your updates and Library replies</p></div>
            <UIcon name="i-lucide-chevron-right" class="size-4 text-dimmed group-hover:text-primary" />
          </div>
        </NuxtLink>
      </div>
    </template>
  </div>
</template>
