<script setup lang="ts">
import RecordArchiveAction from "~/components/librarian/RecordArchiveAction.vue";
import AppFilterBar from "~/components/shared/AppFilterBar.vue";
import AppRecordCard from "~/components/shared/AppRecordCard.vue";
import AppResponsiveDataView from "~/components/shared/AppResponsiveDataView.vue";
import AppStatusBadge from "~/components/shared/AppStatusBadge.vue";

import { appLogger } from "~/utils/app-logger";
import type { MembershipListItem, StudentMember } from "~/composables/useLibraryMembers";
import type { TableColumn } from "@nuxt/ui";
import StudentLibraryCard from "~/components/librarian/StudentLibraryCard.vue";
import LiveBarcodeScanner from "~/components/librarian/visits/LiveBarcodeScanner.vue";
import type { BarcodeScanResult } from "~/composables/useBarcodeScanResult";
import { useScannerFocus } from "~/composables/useScannerFocus";

definePageMeta({ layout: "librarian", title: "Library Cards" });

const route = useRoute();
const workspace = useLibrarianWorkspace();
const members = useLibraryMembers();
const librarySettings = useLibrarySettings();
const termManager = useMembershipTerm();
const libraryOptions = useLibraryOptions();
const fines = useLibraryFines();
const auth = useAuth();
const toast = useToast();

const barcode = ref("");
const scannedStudent = ref<StudentMember | null>(null);
const canRenew = ref(false);
const lookupReason = ref<string | null>(null);
const lookupLoading = ref(false);
const renewing = ref(false);
const replacementOpen = ref(false);
const replacementSaving = ref(false);
const replacementReason = ref("");
const previewSide = ref<"front" | "back">("front");
const scannerFocus = useScannerFocus({
  target: () => "membership-scanner",
  active: () => workspace.value === "work",
  ready: () => !lookupLoading.value && !renewing.value && !replacementOpen.value && !replacementSaving.value,
  select: true,
});

const memberships = ref<MembershipListItem[]>([]);
const search = ref("");
const statusFilter = ref("All");
const ALL_SEMESTERS = "__all__";
const semesterFilter = ref(ALL_SEMESTERS);
const academicYearFilter = ref("");
const page = ref(1);
const pageSize = 10;
const loading = ref(false);
const recordsError = ref("");

const pagination = reactive({ page: 1, pageSize, pageCount: 1, total: 0 });
const summary = reactive({ totalMemberships: 0, active: 0, expired: 0, suspended: 0 });

function defaultExpiry() {
  const date = new Date();
  date.setMonth(date.getMonth() + 5);
  return date.toISOString().slice(0, 10);
}

const renewal = reactive({
  academicTermCode: "",
  academicYear: "",
  semester: "",
  issuedDate: new Date().toISOString().slice(0, 10),
  expiryDate: defaultExpiry(),
  enrollmentVerified: false,
  enrollmentReference: "",
  remarks: "",
});

const activeTerm = computed(() => termManager.term.value);
const termIsOpen = computed(() => activeTerm.value.status === "Open");
const needsEnrollment = computed(() => activeTerm.value.requireEnrollmentVerification);
const termReady = ref(false);
const termLoading = ref(false);
const operationBusy = computed(() => lookupLoading.value || renewing.value || replacementOpen.value || replacementSaving.value);
const alreadyCurrent = computed(() => {
  const membership = scannedStudent.value?.membership;
  return membership?.status === "Active" && membership.academicYear === activeTerm.value.academicYear && membership.semester === activeTerm.value.semester;
});
function resetRenewalFields() {
  renewal.enrollmentVerified = false;
  renewal.enrollmentReference = "";
  renewal.remarks = "";
}


function syncRenewalTerm() {
  const selectedTerm = activeTerm.value.academicTerm
    ?? librarySettings.settings.value.general.currentAcademicTerm
    ?? null;

  Object.assign(renewal, {
    academicTermCode: selectedTerm?.code ?? "",
    academicYear: selectedTerm?.academicYear ?? activeTerm.value.academicYear,
    semester: selectedTerm?.semesterName ?? activeTerm.value.semester,
    issuedDate: activeTerm.value.validFrom,
    expiryDate: activeTerm.value.validUntil,
  });
}

const needsCurrentVerification = computed(() => Boolean(alreadyCurrent.value && needsEnrollment.value && !scannedStudent.value?.membership?.enrollmentVerified));
const statusItems = ["All", "Active", "Pending Approval", "Not Yet Active", "Expired", "Suspended", "Cancelled"];
const semesterItems = computed(() => [
  { label: "All Semesters", value: ALL_SEMESTERS },
  ...libraryOptions.semesters.value,
]);

const columns: TableColumn<MembershipListItem>[] = [
  { id: "student", header: "Student" },
  { id: "term", header: "Academic Term" },
  { id: "validity", header: "Validity" },
  { accessorKey: "status", header: "Status" },
  { id: "verified", header: "Verified By" },
  { id: "actions", header: "Actions" },
];

const cards = computed(() => [
  { label: "Membership Records", value: summary.totalMemberships },
  { label: "Active", value: summary.active },
  { label: "Expired", value: summary.expired },
  { label: "Suspended", value: summary.suspended },
]);

function statusColor(value?: string | null) {
  if (value === "Active") return "success";
  if (value === "Suspended") return "warning";
  return "error";
}

async function lookupCard() {
  if (!barcode.value.trim() || lookupLoading.value || renewing.value || replacementOpen.value || replacementSaving.value) return;
  const focusTicket = scannerFocus.capture();
  lookupLoading.value = true;
  resetRenewalFields();
  scannedStudent.value = null;
  canRenew.value = false;
  lookupReason.value = null;
  try {
    const response = await members.lookupStudentCard(barcode.value);
    scannedStudent.value = response.data.student;
    previewSide.value = "front";
    canRenew.value = response.data.canRenew;
    lookupReason.value = response.data.reason;
  } catch (error) {
    scannedStudent.value = null;
    canRenew.value = false;
    toast.add({ title: "Card not found", description: auth.getErrorMessage(error), color: "error", icon: "i-lucide-circle-alert" });
  } finally {
    lookupLoading.value = false;
    scannerFocus.request(focusTicket);
  }
}

async function handleCameraBarcodeDetected(
  result: BarcodeScanResult,
) {
  const detectedBarcode = result.value.trim();

  if (
    !detectedBarcode ||
    lookupLoading.value ||
    renewing.value
  ) {
    return;
  }

  barcode.value = detectedBarcode;
  await lookupCard();
}

async function renewMembership() {
  if (!scannedStudent.value || operationBusy.value || !canRenew.value || (alreadyCurrent.value && !needsCurrentVerification.value)) return;
  if (!termReady.value || !termIsOpen.value) {
    toast.add({
      title: "Membership renewal is closed",
      description: "Open the academic term before renewing Student memberships.",
      color: "warning",
      icon: "i-lucide-calendar-x-2",
    });
    return;
  }
  syncRenewalTerm();
  if (
    needsEnrollment.value &&
    !renewal.enrollmentVerified
  ) {
    toast.add({
      title: "Enrollment verification required",
      description: "Confirm that the student submitted a current enrollment document.",
      color: "warning",
      icon: "i-lucide-file-check-2",
    });
    return;
  }

  const verifyOnly = needsCurrentVerification.value;
  const focusTicket = scannerFocus.capture();
  renewing.value = true;
  try {
    const response = await members.renewMembership({
      barcode: scannedStudent.value.barcode,
      ...renewal,
      ...(verifyOnly ? { verifyEnrollmentOnly: true, studentDocumentId: scannedStudent.value.documentId, membershipDocumentId: scannedStudent.value.membership?.documentId } : {}),
    });
    scannedStudent.value = response.data.student;
    toast.add({
      title: verifyOnly ? "Enrollment verified" : "Membership renewed",
      description: `${response.data.student.fullName} is active for ${response.data.membership.semester}, ${response.data.membership.academicYear}.`,
      color: "success",
      icon: "i-lucide-circle-check",
    });
    resetRenewalFields();
  } catch (error) {
    toast.add({ title: "Renewal failed", description: auth.getErrorMessage(error), color: "error", icon: "i-lucide-circle-alert" });
  } finally {
    renewing.value = false;
    scannerFocus.request(focusTicket);
  }
}

function openReplacementCharge() {
  if (!scannedStudent.value || operationBusy.value) return;
  replacementReason.value = "Lost Library Card replacement";
  replacementOpen.value = true;
}

async function createReplacementCharge() {
  if (!scannedStudent.value || replacementSaving.value || !replacementReason.value.trim()) return;
  replacementSaving.value = true;
  try {
    const response = await fines.createCardReplacement(
      scannedStudent.value.documentId,
      replacementReason.value.trim(),
    );
    scannedStudent.value.libraryCardStatus = "Replacement";
    replacementOpen.value = false;
    toast.add({
      title: "Replacement charge created",
      description: `${response.data.fineNo} — ${new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(response.data.amount)}. Verify the cashier OR under Fines & Payments before processing the replacement card.`,
      color: "success",
      icon: "i-lucide-receipt-text",
    });
  } catch (error) {
    toast.add({
      title: "Unable to create replacement charge",
      description: auth.getErrorMessage(error),
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    replacementSaving.value = false;
  }
}

function clearScanner() {
  if (operationBusy.value) return;
  resetRenewalFields();
  barcode.value = "";
  scannedStudent.value = null;
  previewSide.value = "front";
  canRenew.value = false;
  lookupReason.value = null;
  scannerFocus.request();
}

let membershipRequest = 0;

async function loadMemberships() {
  if (workspace.value !== "records") return;
  const request = ++membershipRequest;
  loading.value = true;
  recordsError.value = "";
  try {
    const response = await members.listMemberships({
      search: settledFilters.value.search.trim(),
      status: statusFilter.value,
      semester: semesterFilter.value === ALL_SEMESTERS ? "" : semesterFilter.value,
      academicYear: settledFilters.value.academicYear.trim(),
      page: page.value,
      pageSize,
    });
    if (request !== membershipRequest) return;
    memberships.value = response.data;
    Object.assign(pagination, response.meta.pagination);
    Object.assign(summary, response.meta.summary);
  } catch (error) {
    if (request !== membershipRequest) return;
    recordsError.value = auth.getErrorMessage(error);
  } finally {
    if (request === membershipRequest) loading.value = false;
  }
}

const settledFilters = ref({ search: "", academicYear: "" });
watch([search, academicYearFilter], ([searchText, academicYear], _, onCleanup) => {
  const timer = setTimeout(() => {
    settledFilters.value = { search: searchText, academicYear };
  }, 350);
  onCleanup(() => clearTimeout(timer));
});

watch([statusFilter, semesterFilter, settledFilters], () => {
  if (page.value === 1) void loadMemberships();
  else page.value = 1;
});
watch(page, () => void loadMemberships());
watch(workspace, (value) => {
  if (value === "records") void loadMemberships();
});

watch(
  () => route.query.barcode,
  async (value) => {
    if (
      typeof value !== "string" ||
      !value.trim() ||
      value === barcode.value
    ) {
      return;
    }

    barcode.value = value.trim();
    await lookupCard();
  },
);

async function loadRenewalContext() {
  if (termLoading.value) return;
  termLoading.value = true;
  termReady.value = false;
  const [settingsResult, termResult] = await Promise.allSettled([
    librarySettings.load(true),
    termManager.load(true),
    libraryOptions.loadOperational(),
  ]);

  if (settingsResult.status === "rejected" || termResult.status === "rejected") {
    appLogger.warn("Operational Library settings could not be loaded.", {
      settings: settingsResult.status === "rejected" ? settingsResult.reason : null,
      term: termResult.status === "rejected" ? termResult.reason : null,
    });
  }

  termReady.value = termResult.status === "fulfilled";
  termLoading.value = false;
  syncRenewalTerm();
  resetRenewalFields();
}

onMounted(async () => {
  if (workspace.value === "records") void loadMemberships();
  await loadRenewalContext();
  if (typeof route.query.barcode === "string") {
    barcode.value = route.query.barcode.trim();
    await lookupCard();
  }
});
</script>

<template>
  <UContainer class="sncbt-page-shell sncbt-staff-page sncbt-specialist-page">
    <div class="sncbt-staff-content w-full space-y-6 mb-12">
      <LibrarianPageHeader
        eyebrow="Membership & Cards"
        title="Membership Renewal"
        description="Scan a card to check or renew student membership."
        icon="i-lucide-id-card"
      >
        <template #actions>
          <UButton :to="{ path: '/librarian/archive', query: { domain: 'memberships', scope: 'archived' } }" label="View Archive" icon="i-lucide-archive" color="neutral" variant="outline" />
          <UButton to="/librarian/membership-term" label="Membership Term" icon="i-lucide-calendar-range" color="neutral" variant="outline" />
        </template>
      </LibrarianPageHeader>

      <UAlert
        v-if="libraryOptions.error.value"
        color="warning"
        variant="soft"
        icon="i-lucide-triangle-alert"
        title="Semester options could not be refreshed"
        :description="libraryOptions.error.value"
        :actions="[{ label: 'Retry', onClick: () => libraryOptions.loadOperational() }]"
      />

      <LibrarianWorkspaceTabs v-model="workspace" work-label="Renew Membership" records-label="Membership History">
        <template #work>
          <div class="space-y-4">
            <UCard class="sncbt-scanner-station">
              <form class="space-y-2" @submit.prevent="lookupCard">
                <label for="membership-scanner" class="block text-sm font-semibold text-highlighted">Scan library card</label>
                <div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                  <UInput
                    id="membership-scanner"
                    v-model="barcode"
                    data-library-scan-input
                    icon="i-lucide-scan-barcode"
                    placeholder="Barcode or student number"
                    autocomplete="off"
                    size="lg"
                    :disabled="operationBusy"
                    :loading="lookupLoading"
                    class="w-full sm:min-w-48 sm:flex-1"
                  >
                    <template #trailing><UKbd>Enter</UKbd></template>
                  </UInput>
                  <LiveBarcodeScanner
                    :disabled="operationBusy"
                    title="Scan Student Library Card"
                    button-label="Use Camera"
                    ready-description="Place the barcode inside the guide."
                    processing-label="Finding student"
                    processing-description="Checking membership."
                    storage-key="sncbt-membership-renewal-camera"
                    :duplicate-cooldown-ms="60000"
                    :detection-hold-ms="900"
                    @detected="handleCameraBarcodeDetected"
                  />
                  <UButton type="submit" label="Find student" icon="i-lucide-search" size="lg" :loading="lookupLoading" :disabled="!barcode.trim() || operationBusy" />
                </div>
              </form>
            </UCard>

            <div v-if="scannedStudent" class="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <UCard class="min-w-0">
                <template #header>
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <h2 class="font-semibold text-highlighted">Library card</h2>
                    <div class="inline-flex gap-1" role="group" aria-label="Library card side">
                      <UButton label="Front" size="sm" :color="previewSide === 'front' ? 'primary' : 'neutral'" :variant="previewSide === 'front' ? 'solid' : 'outline'" :aria-pressed="previewSide === 'front'" @click="previewSide = 'front'" />
                      <UButton label="Back" size="sm" :color="previewSide === 'back' ? 'primary' : 'neutral'" :variant="previewSide === 'back' ? 'solid' : 'outline'" :aria-pressed="previewSide === 'back'" @click="previewSide = 'back'" />
                    </div>
                  </div>
                </template>
                <div class="mx-auto w-full min-w-0 max-w-[34rem]">
                  <StudentLibraryCard :student="scannedStudent" :membership="scannedStudent.membership" :show-actions="false" :display-side="previewSide" fit-preview />
                </div>
                <template #footer>
                  <div class="flex flex-wrap gap-2">
                    <UButton label="Scan another" icon="i-lucide-scan-line" color="neutral" variant="outline" :disabled="operationBusy" @click="clearScanner" />
                    <UButton label="Replace lost card" icon="i-lucide-credit-card" color="neutral" variant="ghost" :disabled="operationBusy" @click="openReplacementCharge" />
                  </div>
                </template>
              </UCard>

              <UCard class="min-w-0">
                <template #header>
                  <div class="flex flex-wrap items-start justify-between gap-2">
                    <div class="min-w-0">
                      <h2 class="break-words font-semibold text-highlighted">{{ scannedStudent.fullName }}</h2>
                      <p class="mt-1 text-sm text-muted">{{ scannedStudent.studentNo }}</p>
                    </div>
                    <UBadge :color="scannedStudent.membership ? statusColor(scannedStudent.membership.status) : 'neutral'" variant="soft">{{ scannedStudent.membership?.status ?? 'No membership' }}</UBadge>
                  </div>
                </template>
                <div class="space-y-4">
                  <dl v-if="termReady" class="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
                    <div class="min-w-0"><dt class="text-muted">Academic term</dt><dd class="mt-1 font-medium text-highlighted">{{ activeTerm.semester }} · {{ activeTerm.academicYear }}</dd></div>
                    <div><dt class="text-muted">Renewal validity</dt><dd class="mt-1 font-medium text-highlighted">{{ activeTerm.validFrom }} to {{ activeTerm.validUntil }}</dd></div>
                    <div v-if="scannedStudent.membership"><dt class="text-muted">Current membership expires</dt><dd class="mt-1 font-medium text-highlighted">{{ scannedStudent.membership.expiryDate }}</dd></div>
                  </dl>
                  <UAlert v-if="!canRenew" color="error" variant="soft" icon="i-lucide-circle-alert" title="Renewal unavailable" :description="lookupReason ?? 'This student cannot be renewed.'" />
                  <div v-else-if="!termReady" class="flex flex-wrap items-center gap-2 text-sm text-muted" role="status">
                    <span>{{ termLoading ? "Loading academic term…" : "Academic term could not be loaded." }}</span>
                    <UButton v-if="!termLoading" label="Retry" size="sm" color="neutral" variant="outline" @click="loadRenewalContext" />
                  </div>
                  <UAlert v-else-if="!termIsOpen" color="warning" variant="soft" icon="i-lucide-calendar-x-2" title="Renewal is closed" description="Open the academic term to renew memberships." />
                  <div v-else-if="alreadyCurrent" class="space-y-2 border-t border-default pt-3" role="status">
                    <p class="flex items-center gap-2 text-sm font-medium text-success"><UIcon name="i-lucide-check-circle" class="size-4" /> Already active for this term</p>
                    <form v-if="needsCurrentVerification" class="space-y-3" @submit.prevent="renewMembership">
                      <UCheckbox v-model="renewal.enrollmentVerified" :disabled="operationBusy" label="I verified the student's current enrollment document." />
                      <UFormField label="Enrollment reference" hint="Optional"><UInput v-model="renewal.enrollmentReference" :disabled="operationBusy" class="w-full" /></UFormField>
                      <UButton type="submit" label="Verify enrollment" icon="i-lucide-check-circle" :loading="renewing" :disabled="operationBusy || !renewal.enrollmentVerified" />
                    </form>
                    <UButton :to="{ path: '/librarian/students', query: { studentNo: scannedStudent.studentNo } }" label="View student" color="neutral" variant="outline" size="sm" />
                  </div>
                  <form v-else class="space-y-3 border-t border-default pt-3" @submit.prevent="renewMembership">
                    <UCheckbox v-if="needsEnrollment" v-model="renewal.enrollmentVerified" :disabled="operationBusy" label="I verified the student's current enrollment document." />
                    <UFormField label="Enrollment reference" hint="Optional">
                      <UInput v-model="renewal.enrollmentReference" :disabled="operationBusy" class="w-full" />
                    </UFormField>
                    <UFormField label="Remarks" hint="Optional">
                      <UTextarea v-model="renewal.remarks" :disabled="operationBusy" :rows="2" class="w-full" />
                    </UFormField>
                    <div class="flex justify-end">
                      <UButton type="submit" label="Renew membership" icon="i-lucide-rotate-cw" :loading="renewing" :disabled="operationBusy || !termReady || !termIsOpen || !canRenew || (needsEnrollment && !renewal.enrollmentVerified)" />
                    </div>
                  </form>
                </div>
              </UCard>
            </div>
            <p v-else-if="lookupLoading" role="status" class="text-sm text-muted">Finding student…</p>
            <p v-else class="text-sm text-muted">Scan a library card to view the student's membership.</p>
          </div>
        </template>

        <template #records>
          <dl class="mb-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border border-default bg-default p-4 sm:grid-cols-4" aria-label="Membership summary" :aria-busy="loading">
            <div v-for="card in cards" :key="card.label" class="min-w-0">
              <dt class="text-xs font-medium text-muted">{{ card.label }}</dt>
              <dd class="mt-1 text-xl font-semibold tabular-nums text-highlighted">{{ loading || recordsError ? '—' : card.value }}</dd>
            </div>
          </dl>

          <UCard>
            <template #header>
              <AppFilterBar title="Membership History" description="One record is retained for every Student and academic term.">
                <template #search>
                  <UInput v-model="search" icon="i-lucide-search" placeholder="Search Student or membership number" aria-label="Search membership records" class="w-full" />
                </template>
                <template #filters>
                  <div class="grid gap-2 sm:grid-cols-3">
                    <UInput v-model="academicYearFilter" placeholder="Academic year" aria-label="Membership academic year" />
                    <USelect v-model="semesterFilter" :items="semesterItems" value-key="value" label-key="label" :disabled="libraryOptions.loading.value" aria-label="Membership semester" />
                    <USelect v-model="statusFilter" :items="statusItems" aria-label="Membership status" />
                  </div>
                </template>
              </AppFilterBar>
            </template>

            <div v-if="loading" class="space-y-3">
              <USkeleton v-for="index in 5" :key="index" class="h-12 w-full" />
            </div>
            <UAlert
              v-else-if="recordsError"
              color="error"
              variant="soft"
              title="Records could not be loaded"
              :description="recordsError"
              :actions="[{ label: 'Try again', onClick: loadMemberships }]"
            />

            <div v-else-if="memberships.length === 0" class="py-8 text-center">
              <UIcon name="i-lucide-id-card" class="mx-auto size-10 text-dimmed" />
              <h3 class="mt-3 font-semibold text-highlighted">No membership records found</h3>
            </div>

            <AppResponsiveDataView v-else mobile-label="Membership records" desktop-label="Membership records table">
              <template #mobile>
                <div class="sncbt-mobile-record-list">
                  <AppRecordCard
                    v-for="membership in memberships"
                    :key="membership.documentId"
                    :title="membership.student.fullName"
                    :subtitle="`${membership.student.studentNo} · ${membership.membershipNo}`"
                  >
                    <template #status>
                      <AppStatusBadge :label="membership.status ?? membership.storedStatus" :tone="(membership.status ?? membership.storedStatus) === 'Active' ? 'success' : (membership.status ?? membership.storedStatus) === 'Suspended' ? 'warning' : 'error'" />
                    </template>
                    <template #meta>
                      <span>{{ membership.semester }} · {{ membership.academicYear }}</span>
                      <span>{{ membership.issuedDate }} to {{ membership.expiryDate }}</span>
                      <span>{{ membership.enrollmentVerified ? 'Enrollment verified' : 'Enrollment not verified' }}</span>
                    </template>
                    <template #actions>
<RecordArchiveAction domain="memberships" :document-id="membership.documentId" :title="membership.membershipNo" :eligible="['Expired', 'Cancelled'].includes(membership.storedStatus)" @archived="page !== 1 ? page = 1 : loadMemberships()" />
                      <UButton
                        :to="`/librarian/students/${encodeURIComponent(membership.student.documentId)}/record`"
                        label="Student Record"
                        icon="i-lucide-notebook-tabs"
                        color="neutral"
                        variant="ghost"
                        size="sm"
                        :aria-label="`View Student Record for ${membership.student.fullName}`"
                      />
                    </template>
                  </AppRecordCard>
                </div>
              </template>
              <template #desktop>
                <UTable :data="memberships" :columns="columns">
                          <template #student-cell="{ row }">
                            <p class="font-semibold text-highlighted">{{ row.original.student.fullName }}</p>
                            <p class="text-xs text-muted">{{ row.original.student.studentNo }} • {{ row.original.membershipNo }}</p>
                          </template>
                          <template #term-cell="{ row }">
                            <p class="font-medium text-highlighted">{{ row.original.semester }}</p>
                            <p class="text-xs text-muted">{{ row.original.academicYear }} • {{ row.original.renewalType }}</p>
                          </template>
                          <template #validity-cell="{ row }">
                            <p class="text-sm">{{ row.original.issuedDate }}</p>
                            <p class="text-xs text-muted">to {{ row.original.expiryDate }}</p>
                          </template>
                          <template #status-cell="{ row }">
                            <UBadge :color="statusColor(row.original.status)" variant="soft">{{ row.original.status }}</UBadge>
                          </template>
                          <template #verified-cell="{ row }">
                            <p class="text-sm text-highlighted">{{ row.original.verifiedBy ?? "Librarian" }}</p>
                            <p class="text-xs text-muted">{{ row.original.enrollmentVerified ? "Enrollment verified" : "Not verified" }}</p>
                          </template>
                          <template #actions-cell="{ row }">
<RecordArchiveAction domain="memberships" :document-id="row.original.documentId" :title="row.original.membershipNo" :eligible="['Expired', 'Cancelled'].includes(row.original.storedStatus)" @archived="page !== 1 ? page = 1 : loadMemberships()" />
                            <UButton
                              :to="`/librarian/students/${encodeURIComponent(row.original.student.documentId)}/record`"
                              label="Student Record"
                              icon="i-lucide-notebook-tabs"
                              color="neutral"
                              variant="ghost"
                              size="sm"
                              :aria-label="`View Student Record for ${row.original.student.fullName}`"
                            />
                          </template>
                        </UTable>
              </template>
            </AppResponsiveDataView>

            <template v-if="!recordsError" #footer>
              <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p class="text-sm text-muted">{{ pagination.total }} membership records</p>
                <UPagination v-if="pagination.pageCount > 1" v-model:page="page" :total="pagination.total" :items-per-page="pageSize" :sibling-count="0" />
              </div>
            </template>
          </UCard>
        </template>
      </LibrarianWorkspaceTabs>
    </div>


    <UModal v-model:open="replacementOpen" :dismissible="!replacementSaving" :ui="{ content: 'sm:max-w-lg' }">
      <template #content>
        <div class="space-y-5 bg-default p-6">
          <div>
            <h2 class="text-xl font-bold text-highlighted">Library Card Replacement</h2>
            <p class="mt-1 text-sm text-muted">Create a replacement charge for {{ scannedStudent?.fullName }}. The replacement card can be processed only after the Cashier OR is verified.</p>
          </div>
          <UAlert
            color="warning"
            variant="soft"
            icon="i-lucide-philippine-peso"
            :title="`Replacement Fee: ${new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(librarySettings.settings.value.membership.libraryCardReplacementFee || 50)}`"
            description="The Student must pay at the Cashier and present the Official Receipt to the Librarian."
          />
          <UFormField label="Reason" required>
            <UTextarea v-model="replacementReason" :rows="3" placeholder="Example: Lost Library Card" />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton label="Cancel" color="neutral" variant="ghost" :disabled="replacementSaving" @click="() => { replacementOpen = false; }" />
            <UButton label="Create Replacement Charge" icon="i-lucide-receipt-text" color="warning" :loading="replacementSaving" :disabled="replacementSaving || !replacementReason.trim()" @click="createReplacementCharge" />
          </div>
        </div>
      </template>
    </UModal>
  </UContainer>
</template>
