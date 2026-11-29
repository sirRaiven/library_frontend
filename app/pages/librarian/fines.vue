<script setup lang="ts">
import { localLibraryReport, type LibrarianExportChoice } from "~/utils/librarian-export-choices";
import { calendarCells, monthBounds, moveCalendarMonth, overlaps, periodTone } from "~/utils/no-fine-calendar";
import AppRecordCard from "~/components/shared/AppRecordCard.vue";
import AppResponsiveDataView from "~/components/shared/AppResponsiveDataView.vue";
import AppStatusBadge from "~/components/shared/AppStatusBadge.vue";
import type { TableColumn } from "@nuxt/ui";
import type { FineCalendarEntry, FineCalendarInput, LibraryFineRecord } from "~/composables/useLibraryFines";

definePageMeta({ layout: "librarian", title: "Fines and Payments" });

const finesApi = useLibraryFines();
const auth = useAuth();
const toast = useToast();

const activeView = ref<"payments" | "calendar">("payments");
const records = ref<LibraryFineRecord[]>([]);
const calendar = ref<FineCalendarEntry[]>([]);
const currentPhilippineYear = Number(getPhilippineDateKey().slice(0, 4));
const calendarYear = ref(String(currentPhilippineYear));
const calendarYearItems = Array.from({ length: 4 }, (_, index) => String(currentPhilippineYear - 1 + index));
const holidaySyncing = ref(false);
const loading = ref(false);
const calendarLoading = ref(false);
const calendarSearch = ref("");
const calendarSource = ref("All entries");
const calendarClassification = ref("All types");
const calendarDateView = ref("All dates");
const calendarStatus = ref("Active");
const search = ref("");
const status = ref("Unpaid");
const type = ref("All");
const page = ref(1);
const pageSize = 20;
const pagination = reactive({ page: 1, pageSize, pageCount: 1, total: 0 });
const summary = reactive({ unpaid: 0, paid: 0, cardReplacements: 0, outstandingAmount: 0 });

const paymentOpen = ref(false);
const waiverOpen = ref(false);
const selectedFine = ref<LibraryFineRecord | null>(null);
const payment = reactive({ orNumber: "", paymentDate: getPhilippineDateKey(), notes: "" });
const paymentOrChecking = ref(false);
const paymentOrAvailable = ref<boolean | null>(null);
const paymentOrMessage = ref("");
const waiverReason = ref("");
const saving = ref(false);
const cancelCalendarOpen = ref(false);
const calendarToCancel = ref<FineCalendarEntry | null>(null);
const cancelCalendarReason = ref("");
const removeCalendarOpen = ref(false);
const calendarToRemove = ref<FineCalendarEntry | null>(null);
const removeCalendarReason = ref("");

const calendarOpen = ref(false);
const editingCalendar = ref<FineCalendarEntry | null>(null);
const calendarForm = reactive({
  title: "",
  type: "School Event" as FineCalendarInput["type"],
  startDate: getPhilippineDateKey(),
  endDate: getPhilippineDateKey(),
  reason: "",
});

const fineColumns: TableColumn<LibraryFineRecord>[] = [
  { id: "fine", header: "Fine / Reference" },
  { id: "member", header: "Library Member" },
  { id: "amount", header: "Amount" },
  { id: "payment", header: "Payment" },
  { id: "actions", header: "Actions" },
];

const statusItems = ["All", "Unpaid", "Paid", "Waived", "Cancelled"];
const typeItems = ["All", "Overdue Book", "Damaged Book", "Lost Book", "Library Card Replacement", "Other"];
const calendarSourceItems = ["All entries", "Official holidays", "School-added dates"];
const calendarClassificationItems = [
  "All types",
  "Regular Holiday",
  "Special Non-Working Day",
  "Special Working Day",
  "School Event",
  "Class Suspension",
  "Natural Disaster",
  "Emergency Closure",
  "Other",
];
const calendarDateViewItems = ["All dates", "Upcoming & current", "Upcoming", "Currently active", "Past"];
const calendarStatusItems = ["All statuses", "Active", "Cancelled", "Removed"];
const calendarTypes: FineCalendarInput["type"][] = [
  "School Event",
  "Class Suspension",
  "Natural Disaster",
  "Emergency Closure",
  "Other",
];

const todayKey = ref(getPhilippineDateKey());

const sortedCalendar = computed(() => [...calendar.value].sort(compareCalendarEntries));

const filteredCalendar = computed(() => {
  const query = calendarSearch.value.trim().toLowerCase();

  return sortedCalendar.value.filter((entry) => {
    if (calendarSource.value === "Official holidays" && !entry.automatic) return false;
    if (calendarSource.value === "School-added dates" && entry.automatic) return false;
    if (calendarClassification.value !== "All types" && entry.type !== calendarClassification.value) return false;
    if (calendarStatus.value !== "All statuses" && entry.status !== calendarStatus.value) return false;

    const timing = calendarTiming(entry);
    if (calendarDateView.value === "Upcoming & current" && !["Upcoming", "Current"].includes(timing)) return false;
    if (calendarDateView.value === "Upcoming" && timing !== "Upcoming") return false;
    if (calendarDateView.value === "Currently active" && timing !== "Current") return false;
    if (calendarDateView.value === "Past" && timing !== "Past") return false;

    if (!query) return true;
    return [entry.title, entry.type, entry.reason, entry.exceptionNo]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(query));
  });
});

const calendarMode = ref<"month" | "list">("month");
const calendarMonth = ref(Number(todayKey.value.slice(5, 7)));
const selectedDay = ref("");
const monthItems = Array.from({ length: 12 }, (_, index) => ({ label: new Intl.DateTimeFormat("en-PH", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2026, index, 1))), value: index + 1 }));
const visibleMonth = computed(() => monthBounds(Number(calendarYear.value), calendarMonth.value));
const monthEntries = computed(() => filteredCalendar.value.filter(entry => overlaps(entry, visibleMonth.value.start, visibleMonth.value.end)).sort((a, b) => a.startDate.localeCompare(b.startDate) || a.title.localeCompare(b.title)));
const monthCells = computed(() => calendarCells(Number(calendarYear.value), calendarMonth.value).map(cell => ({ ...cell, entries: cell.key ? monthEntries.value.filter(entry => overlaps(entry, cell.key)) : [] })));
const visibleEntries = computed(() => calendarMode.value === "list" ? filteredCalendar.value : selectedDay.value ? monthEntries.value.filter(entry => overlaps(entry, selectedDay.value)) : monthEntries.value);
const monthLabel = computed(() => `${monthItems[calendarMonth.value - 1]?.label ?? ""} ${calendarYear.value}`);
const listHeading = computed(() => calendarMode.value === "list" ? `All dates in ${calendarYear.value}` : selectedDay.value ? dateLabel(selectedDay.value) : monthLabel.value);
const calendarError = ref("");
const fineError = ref("");
const calendarLoadedYear = ref("");
let calendarRequest = 0;
let finesRequest = 0;

function navigateMonth(delta: number) {
  const next = moveCalendarMonth(Number(calendarYear.value), calendarMonth.value, delta);
  if (!calendarYearItems.includes(String(next.year))) return;
  calendarYear.value = String(next.year);
  calendarMonth.value = next.month;
}
function goToToday() {
  todayKey.value = getPhilippineDateKey();
  calendarYear.value = todayKey.value.slice(0, 4);
  calendarMonth.value = Number(todayKey.value.slice(5, 7));
  selectedDay.value = todayKey.value;
}
function selectCalendarDay(day: string) {
  selectedDay.value = selectedDay.value === day ? "" : day;
}
function addCalendarDay() {
  const date = (calendarMode.value === "month" ? selectedDay.value : "") || (todayKey.value.startsWith(visibleMonth.value.start.slice(0, 7)) ? todayKey.value : visibleMonth.value.start);
  openCalendar();
  calendarForm.startDate = date;
  calendarForm.endDate = date;
}
function calendarActions(entry: FineCalendarEntry) {
  if (entry.status === "Removed") return [{ label: "Restore", icon: "i-lucide-rotate-ccw", disabled: saving.value, onSelect: () => restoreCalendar(entry) }];
  return [
    ...(!entry.automatic && entry.status === "Active" ? [{ label: "Edit", icon: "i-lucide-pencil", disabled: saving.value, onSelect: () => openCalendar(entry) }, { label: "Cancel period", icon: "i-lucide-calendar-x", disabled: saving.value, onSelect: () => openCancelCalendar(entry) }] : []),
    ...(!entry.automatic && entry.status === "Cancelled" ? [{ label: "Edit and reactivate", icon: "i-lucide-pencil", disabled: saving.value, onSelect: () => openCalendar(entry) }] : []),
    { label: "Remove", icon: "i-lucide-trash-2", color: "error" as const, disabled: saving.value, onSelect: () => openRemoveCalendar(entry) },
  ];
}

const hasCalendarFilters = computed(() =>
  Boolean(calendarSearch.value.trim())
  || calendarSource.value !== "All entries"
  || calendarClassification.value !== "All types"
  || calendarDateView.value !== "All dates"
  || calendarStatus.value !== "Active",
);

function getPhilippineDateKey() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  return `${year}-${month}-${day}`;
}

function dateNumber(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return Date.UTC(year || 0, (month || 1) - 1, day || 1) / 86_400_000;
}

function calendarTiming(entry: FineCalendarEntry) {
  if (entry.startDate <= todayKey.value && entry.endDate >= todayKey.value) return "Current";
  if (entry.startDate > todayKey.value) return "Upcoming";
  return "Past";
}

function compareCalendarEntries(a: FineCalendarEntry, b: FineCalendarEntry) {
  const rank = (entry: FineCalendarEntry) => {
    if (entry.status === "Cancelled") return 3;
    if (entry.status === "Removed") return 4;
    const timing = calendarTiming(entry);
    if (timing === "Current") return 0;
    if (timing === "Upcoming") return 1;
    return 2;
  };

  const rankDifference = rank(a) - rank(b);
  if (rankDifference !== 0) return rankDifference;

  const timing = calendarTiming(a);
  if (timing === "Past" || a.status === "Cancelled" || a.status === "Removed") {
    return dateNumber(b.endDate) - dateNumber(a.endDate);
  }

  return dateNumber(a.startDate) - dateNumber(b.startDate);
}

function clearCalendarFilters() {
  calendarSearch.value = "";
  calendarSource.value = "All entries";
  calendarClassification.value = "All types";
  calendarDateView.value = "All dates";
  calendarStatus.value = "Active";
}

function money(value: number) {
  return new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(value || 0);
}

function dateLabel(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("en-PH", { dateStyle: "medium" }).format(date);
}

function statusColor(value: string) {
  if (value === "Paid" || value === "Active") return "success";
  if (value === "Unpaid") return "warning";
  if (value === "Waived") return "info";
  if (value === "Removed") return "neutral";
  return "error";
}


async function loadFines() {
  const request = ++finesRequest;
  loading.value = true;
  fineError.value = "";
  try {
    const response = await finesApi.list({
      search: search.value.trim(),
      status: status.value,
      type: type.value,
      page: page.value,
      pageSize,
    });
    if (request !== finesRequest) return;
    records.value = response.data;
    Object.assign(pagination, response.meta.pagination);
    Object.assign(summary, response.meta.summary);
  } catch (error) {
    if (request === finesRequest) fineError.value = "Could not load fine records. Please try again.";
  } finally {
    if (request === finesRequest) loading.value = false;
  }
}

async function loadCalendar() {
  const request = ++calendarRequest;
  const year = calendarYear.value;
  calendarLoading.value = true;
  calendarError.value = "";
  try {
    const entries = await finesApi.listCalendar({ year });
    if (request !== calendarRequest || year !== calendarYear.value) return;
    calendar.value = entries;
    calendarLoadedYear.value = year;
  } catch {
    if (request === calendarRequest) calendarError.value = "Could not load the calendar. Please try again.";
  } finally {
    if (request === calendarRequest) calendarLoading.value = false;
  }
}

async function syncPhilippineHolidays() {
  holidaySyncing.value = true;
  try {
    const year = Number(calendarYear.value);
    const response = await finesApi.syncPhilippineHolidays([year]);
    const result = response.data.results.find((item) => item.year === year);

    if (!result?.syncSucceeded) {
      toast.add({
        title: "Unable to refresh holidays",
        description: result?.cachedOnly
          ? `The existing holiday dates for ${year} were kept. Please try again later.`
          : `No holiday dates were added for ${year}. Please try again later.`,
        color: result?.cachedOnly ? "warning" : "error",
        icon: "i-lucide-circle-alert",
      });
      await loadCalendar();
      return;
    }

    toast.add({ title: "Holidays refreshed", color: "success", icon: "i-lucide-calendar-check" });
    await loadCalendar();
  } catch (error) {
    toast.add({
      title: "Unable to refresh holidays",
      description: auth.getErrorMessage(error),
      color: "error",
      icon: "i-lucide-cloud-alert",
    });
  } finally {
    holidaySyncing.value = false;
  }
}

function resetPaymentOrValidation() {
  paymentOrAvailable.value = null;
  paymentOrMessage.value = "";
}

function openPayment(record: LibraryFineRecord) {
  selectedFine.value = record;
  payment.orNumber = "";
  payment.paymentDate = getPhilippineDateKey();
  payment.notes = "";
  resetPaymentOrValidation();
  paymentOpen.value = true;
}

async function checkPaymentOrNumber() {
  const candidate = payment.orNumber.trim();
  if (!candidate) {
    resetPaymentOrValidation();
    return null;
  }

  paymentOrChecking.value = true;
  try {
    const result = await finesApi.checkOrNumber(candidate);
    payment.orNumber = result.orNumber;
    paymentOrAvailable.value = result.available;
    paymentOrMessage.value = result.available
      ? "Receipt number available."
      : `This OR number is already recorded${result.existingFineNo ? ` under ${result.existingFineNo}` : ""}. Use the actual cashier receipt for this payment.`;
    return result;
  } catch (error) {
    paymentOrAvailable.value = null;
    paymentOrMessage.value = auth.getErrorMessage(error);
    return null;
  } finally {
    paymentOrChecking.value = false;
  }
}

async function verifyPayment() {
  if (!selectedFine.value || !payment.orNumber.trim() || paymentOrAvailable.value === false) return;
  saving.value = true;
  try {
    let orNumber = payment.orNumber.trim();
    if (paymentOrAvailable.value !== true) {
      const availability = await checkPaymentOrNumber();
      if (!availability?.available) return;
      orNumber = availability.orNumber;
    }

    await finesApi.verifyPayment(selectedFine.value.documentId, {
      orNumber,
      paymentDate: payment.paymentDate,
      notes: payment.notes.trim() || undefined,
    });
    paymentOpen.value = false;
    toast.add({ title: "Payment verified", description: `Official Receipt ${orNumber} was recorded and the fine is now marked Paid.`, color: "success", icon: "i-lucide-badge-check" });
    await loadFines();
  } catch (error) {
    paymentOrAvailable.value = false;
    paymentOrMessage.value = auth.getErrorMessage(error);
    toast.add({ title: "Payment verification failed", description: auth.getErrorMessage(error), color: "error", icon: "i-lucide-circle-alert" });
  } finally {
    saving.value = false;
  }
}

function openWaiver(record: LibraryFineRecord) {
  selectedFine.value = record;
  waiverReason.value = "";
  waiverOpen.value = true;
}

async function waiveFine() {
  if (!selectedFine.value || !waiverReason.value.trim()) return;
  saving.value = true;
  try {
    await finesApi.waive(selectedFine.value.documentId, waiverReason.value.trim());
    waiverOpen.value = false;
    toast.add({ title: "Fine waived", description: "The waiver and its reason were recorded.", color: "success", icon: "i-lucide-circle-check" });
    await loadFines();
  } catch (error) {
    toast.add({ title: "Unable to waive fine", description: auth.getErrorMessage(error), color: "error", icon: "i-lucide-circle-alert" });
  } finally {
    saving.value = false;
  }
}

function resetCalendarForm() {
  editingCalendar.value = null;
  const today = getPhilippineDateKey();
  Object.assign(calendarForm, { title: "", type: "School Event", startDate: today, endDate: today, reason: "" });
}

function openCalendar(record?: FineCalendarEntry) {
  if (record?.automatic) return;
  resetCalendarForm();
  if (record) {
    editingCalendar.value = record;
    Object.assign(calendarForm, {
      title: record.title,
      type: record.type,
      startDate: record.startDate,
      endDate: record.endDate,
      reason: record.reason,
    });
  }
  calendarOpen.value = true;
}

async function saveCalendar() {
  if (!calendarForm.title.trim() || !calendarForm.startDate || !calendarForm.endDate || calendarForm.endDate < calendarForm.startDate || saving.value) return;
  saving.value = true;
  try {
    const input = {
      title: calendarForm.title.trim(),
      type: calendarForm.type,
      startDate: calendarForm.startDate,
      endDate: calendarForm.endDate,
      reason: calendarForm.reason.trim(),
    };
    if (editingCalendar.value) {
      await finesApi.updateCalendar(editingCalendar.value.documentId, input);
    } else {
      await finesApi.createCalendar(input);
    }
    calendarOpen.value = false;
    if (calendarYearItems.includes(calendarForm.startDate.slice(0, 4))) {
      calendarYear.value = calendarForm.startDate.slice(0, 4);
      calendarMonth.value = Number(calendarForm.startDate.slice(5, 7));
      await nextTick();
      selectedDay.value = calendarForm.startDate;
    }
    toast.add({ title: editingCalendar.value ? "No-fine period updated" : "No-fine period added", description: "Overdue-fine counting will skip the configured dates.", color: "success", icon: "i-lucide-calendar-check" });
    await loadCalendar();
  } catch (error) {
    toast.add({ title: "Unable to save no-fine period", description: auth.getErrorMessage(error), color: "error", icon: "i-lucide-circle-alert" });
  } finally {
    saving.value = false;
  }
}

function openCancelCalendar(record: FineCalendarEntry) {
  if (record.automatic) return;
  calendarToCancel.value = record;
  cancelCalendarReason.value = record.reason || "Schedule changed";
  cancelCalendarOpen.value = true;
}

async function confirmCancelCalendar() {
  if (!calendarToCancel.value || !cancelCalendarReason.value.trim()) return;
  saving.value = true;
  try {
    await finesApi.cancelCalendar(calendarToCancel.value.documentId, cancelCalendarReason.value.trim());
    cancelCalendarOpen.value = false;
    toast.add({ title: "No-fine period cancelled", color: "success", icon: "i-lucide-circle-check" });
    await loadCalendar();
  } catch (error) {
    toast.add({ title: "Unable to cancel period", description: auth.getErrorMessage(error), color: "error", icon: "i-lucide-circle-alert" });
  } finally {
    saving.value = false;
  }
}

function openRemoveCalendar(record: FineCalendarEntry) {
  calendarToRemove.value = record;
  removeCalendarReason.value = record.automatic
    ? "Not applicable to the library calendar"
    : "No longer needed";
  removeCalendarOpen.value = true;
}

async function confirmRemoveCalendar() {
  if (!calendarToRemove.value || !removeCalendarReason.value.trim()) return;
  saving.value = true;
  try {
    await finesApi.removeCalendar(calendarToRemove.value.documentId, removeCalendarReason.value.trim());
    removeCalendarOpen.value = false;
    toast.add({
      title: "Calendar entry removed",
      description: "You can restore it from the Removed filter.",
      color: "success",
      icon: "i-lucide-trash-2",
    });
    await loadCalendar();
  } catch (error) {
    toast.add({ title: "Unable to remove entry", description: auth.getErrorMessage(error), color: "error", icon: "i-lucide-circle-alert" });
  } finally {
    saving.value = false;
  }
}

async function restoreCalendar(record: FineCalendarEntry) {
  saving.value = true;
  try {
    await finesApi.restoreCalendar(record.documentId);
    toast.add({ title: "Calendar entry restored", color: "success", icon: "i-lucide-rotate-ccw" });
    await loadCalendar();
  } catch (error) {
    toast.add({ title: "Unable to restore entry", description: auth.getErrorMessage(error), color: "error", icon: "i-lucide-circle-alert" });
  } finally {
    saving.value = false;
  }
}

let searchTimer: ReturnType<typeof setTimeout> | undefined;
watch(search, () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { if (page.value !== 1) page.value = 1; else void loadFines(); }, 350);
});
watch([status, type], () => { clearTimeout(searchTimer); if (page.value !== 1) page.value = 1; else void loadFines(); });
watch(page, () => void loadFines());

watch(activeView, (value) => { if (value === "calendar" && calendarLoadedYear.value !== calendarYear.value) void loadCalendar(); });
watch([calendarYear, calendarMonth], () => { selectedDay.value = ""; }, { flush: "sync" });
watch(calendarYear, () => { if (activeView.value === "calendar" && !saving.value) void loadCalendar(); });
onBeforeUnmount(() => { clearTimeout(searchTimer); ++calendarRequest; ++finesRequest; });
onMounted(() => { void loadFines(); });

const calendarReport: LibrarianExportChoice = {
  label: "No-Fine Calendar",
  scope: "Includes dates matching the current calendar view and filters.",
  load: () => localLibraryReport(
    "No-Fine Calendar",
    ["Event", "Type", { label: "From", format: "date" }, { label: "To", format: "date" }, "Status"],
    visibleEntries.value.map(row => [row.title, row.type, row.startDate, row.endDate, row.status]),
  ),
};
</script>

<template>
  <UContainer class="sncbt-page-shell sncbt-staff-page">
    <div class="sncbt-staff-content mx-auto max-w-[1500px] space-y-6 mb-12">
      <LibrarianPageHeader
        :report-choices="activeView === 'calendar' ? [calendarReport] : []"
        :report-disabled="activeView === 'calendar' && (calendarLoading || !!calendarError || calendarLoadedYear !== calendarYear)"
        :title="activeView === 'calendar' ? 'No-Fine Days' : 'Fines & Payments'"
        :icon="activeView === 'calendar' ? 'i-lucide-calendar-off' : 'i-lucide-receipt-text'"
      >
        <template #actions>
          <UButton v-if="activeView === 'payments'" :to="{ path: '/librarian/archive', query: { domain: 'fines', scope: 'active' } }" label="Archive" icon="i-lucide-archive" color="neutral" variant="outline" />
          <div class="inline-flex w-full rounded-xl border border-default bg-elevated p-1 sm:w-auto">
            <UButton class="flex-1 sm:flex-none" :aria-pressed="activeView === 'payments'" label="Fines & Payments" icon="i-lucide-philippine-peso" :variant="activeView === 'payments' ? 'solid' : 'ghost'" :color="activeView === 'payments' ? 'primary' : 'neutral'" @click="() => { activeView = 'payments'; }" />
            <UButton class="flex-1 sm:flex-none" :aria-pressed="activeView === 'calendar'" label="No-Fine Days" icon="i-lucide-calendar-off" :variant="activeView === 'calendar' ? 'solid' : 'ghost'" :color="activeView === 'calendar' ? 'primary' : 'neutral'" @click="() => { activeView = 'calendar'; }" />
          </div>
        </template>
      </LibrarianPageHeader>

      <template v-if="activeView === 'payments'">
        <UCard :ui="{ body: 'p-4 sm:p-5' }">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div><p class="text-xs text-muted">Outstanding amount</p><p class="text-2xl font-semibold tabular-nums text-highlighted">{{ loading || fineError ? '—' : money(summary.outstandingAmount) }}</p></div>
            <p class="text-sm text-muted">Payments are made at the Cashier. Verify the official receipt here.</p>
          </div>
        </UCard>
        <UCard>
          <template #header>
            <div class="space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h2 class="font-semibold text-highlighted">Fine records</h2>
                <div class="flex flex-wrap gap-1" role="group" aria-label="Payment status">
                  <UButton v-for="item in ['Unpaid', 'Paid', 'All']" :key="item" :label="item === 'All' ? 'All records' : loading || fineError ? item : item === 'Unpaid' ? `Unpaid (${summary.unpaid})` : `Paid (${summary.paid})`" :aria-pressed="status === item" :color="status === item ? 'primary' : 'neutral'" :variant="status === item ? 'soft' : 'ghost'" @click="status = item" />
                </div>
              </div>
              <div class="grid items-end gap-2 md:grid-cols-[minmax(0,1fr)_minmax(8rem,12rem)_minmax(10rem,14rem)_auto]">
                <UFormField label="Search"><UInput v-model="search" icon="i-lucide-search" placeholder="Member, book or receipt" class="w-full" /></UFormField>
                <UFormField label="Status"><USelect v-model="status" :items="statusItems" class="w-full" /></UFormField>
                <UFormField label="Fine type"><USelect v-model="type" :items="typeItems" class="w-full" /></UFormField>
                <UButton icon="i-lucide-refresh-cw" label="Refresh" color="neutral" variant="outline" :loading="loading" @click="loadFines" />
              </div>
            </div>
          </template>
          <div v-if="loading" class="space-y-3" aria-label="Loading fine records"><USkeleton v-for="i in 5" :key="i" class="h-12 w-full" /></div>
          <UAlert v-else-if="fineError" color="error" variant="soft" :title="fineError" :actions="[{ label: 'Try again', onClick: loadFines }]" />
          <div v-else-if="records.length === 0" class="py-9 text-center"><UIcon name="i-lucide-receipt" class="mx-auto size-7 text-dimmed" /><h3 class="mt-2 font-semibold">{{ status === 'Unpaid' && !search && type === 'All' ? 'No unpaid fines' : 'No matching records' }}</h3><UButton v-if="status !== 'All' || search || type !== 'All'" label="Show all records" variant="link" @click="() => { search = ''; status = 'All'; type = 'All'; }" /></div>
          <AppResponsiveDataView v-else mobile-label="Fine records" desktop-label="Fine records table">
          <template #mobile>
            <div class="sncbt-mobile-record-list">
              <AppRecordCard
                v-for="fine in records"
                :key="fine.documentId"
                :title="`${fine.fineNo} · ${money(fine.amount)}`"
                :subtitle="`${fine.member.fullName} · ${fine.member.identifier}`"
              >
                <template #status>
                  <AppStatusBadge :label="fine.status" :tone="fine.status === 'Paid' ? 'success' : fine.status === 'Unpaid' ? 'warning' : fine.status === 'Waived' ? 'info' : 'neutral'" />
                </template>
                <template #meta>
                  <span>{{ fine.type }} · {{ fine.referenceNo || 'No reference' }}</span>
                  <span v-if="fine.bookTitle">{{ fine.bookTitle }}</span>
                  <span v-if="fine.orNumber">OR {{ fine.orNumber }} · {{ dateLabel(fine.paymentDate) }}</span>
                  <span v-else>Assessed {{ dateLabel(fine.assessedAt) }}</span>
                </template>
                <template #actions>
                  <UButton
                    v-if="fine.member.type === 'Student' && fine.member.documentId"
                    :to="`/librarian/students/${encodeURIComponent(fine.member.documentId)}/record`"
                    icon="i-lucide-notebook-tabs"
                    color="neutral"
                    variant="ghost"
                    square
                    :aria-label="`View Student Record for ${fine.member.fullName}`"
                  />
                  <UButton v-if="fine.documentId && (['Paid', 'Waived', 'Cancelled'].includes(fine.status))" :to="{ path: '/librarian/archive', query: { domain: 'fines', scope: 'active', target: fine.documentId } }" icon="i-lucide-archive" color="neutral" variant="ghost" size="sm" square aria-label="Archive record" title="Archive record" />
                  <UButton v-if="fine.status === 'Unpaid'" icon="i-lucide-badge-check" color="primary" variant="ghost" square aria-label="Verify payment" @click="openPayment(fine)" />
                  <UButton v-if="fine.status === 'Unpaid'" icon="i-lucide-scale" color="neutral" variant="ghost" square aria-label="Waive fine" @click="openWaiver(fine)" />
                </template>
              </AppRecordCard>
            </div>
          </template>
          <template #desktop>
            <UTable :data="records" :columns="fineColumns">
                        <template #fine-cell="{ row }">
                          <p class="font-semibold text-highlighted">{{ row.original.fineNo }}</p>
                          <p class="text-xs text-muted">{{ row.original.type }} • {{ row.original.referenceNo || 'No reference' }}</p>
                          <p v-if="row.original.bookTitle" class="mt-1 text-xs text-muted">{{ row.original.bookTitle }}</p>
                        </template>
                        <template #member-cell="{ row }">
                          <p class="font-medium text-highlighted">{{ row.original.member.fullName }}</p>
                          <p class="text-xs text-muted">{{ row.original.member.type }} • {{ row.original.member.identifier }}</p>
                        </template>
                        <template #amount-cell="{ row }">
                          <p class="font-bold text-highlighted">{{ money(row.original.amount) }}</p>
                          <p v-if="row.original.chargeableDays" class="text-xs text-muted">{{ row.original.chargeableDays }} school day(s) × {{ money(row.original.ratePerDay) }}</p>
                        </template>
                        <template #payment-cell="{ row }">
                          <UBadge :color="statusColor(row.original.status)" variant="soft">{{ row.original.status }}</UBadge>
                          <p v-if="row.original.orNumber" class="mt-1 text-xs text-muted">OR {{ row.original.orNumber }} • {{ dateLabel(row.original.paymentDate) }}</p>
                          <p v-else class="mt-1 text-xs text-muted">Assessed {{ dateLabel(row.original.assessedAt) }}</p>
                        </template>
                        <template #actions-cell="{ row }">
                          <div class="flex flex-wrap gap-2">
                            <UButton
                              v-if="row.original.member.type === 'Student' && row.original.member.documentId"
                              :to="`/librarian/students/${encodeURIComponent(row.original.member.documentId)}/record`"
                              label="Student Record"
                              icon="i-lucide-notebook-tabs"
                              size="sm"
                              color="neutral"
                              variant="ghost"
                              :aria-label="`View Student Record for ${row.original.member.fullName}`"
                            />
                            <UButton v-if="row.original.documentId && (['Paid', 'Waived', 'Cancelled'].includes(row.original.status))" :to="{ path: '/librarian/archive', query: { domain: 'fines', scope: 'active', target: row.original.documentId } }" icon="i-lucide-archive" color="neutral" variant="ghost" size="sm" square aria-label="Archive record" title="Archive record" />
                            <UButton v-if="row.original.status === 'Unpaid'" label="Verify payment" icon="i-lucide-badge-check" size="sm" color="primary" @click="openPayment(row.original)" />
                            <UButton v-if="row.original.status === 'Unpaid'" label="Waive" icon="i-lucide-scale" size="sm" color="neutral" variant="outline" @click="openWaiver(row.original)" />
                          </div>
                        </template>
                      </UTable>
          </template>
        </AppResponsiveDataView>
          <template #footer><div class="flex items-center justify-between"><p class="text-sm text-muted">{{ pagination.total }} records</p><UPagination v-model:page="page" :total="pagination.total" :items-per-page="pageSize" /></div></template>
        </UCard>
      </template>

      <template v-else>
        <UCard>
          <template #header>
            <div class="space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                  <h2 class="font-semibold text-highlighted">Holiday calendar</h2>
                  <div class="flex gap-1" role="group" aria-label="Calendar view">
                    <UButton label="Calendar" icon="i-lucide-calendar-days" :aria-pressed="calendarMode === 'month'" :variant="calendarMode === 'month' ? 'soft' : 'ghost'" :color="calendarMode === 'month' ? 'primary' : 'neutral'" @click="calendarMode = 'month'" />
                    <UButton label="List" icon="i-lucide-list" :aria-pressed="calendarMode === 'list'" :variant="calendarMode === 'list' ? 'soft' : 'ghost'" :color="calendarMode === 'list' ? 'primary' : 'neutral'" @click="calendarMode = 'list'" />
                  </div>
                </div>
                <div class="flex flex-wrap gap-2">
                  <UButton label="Refresh holidays" icon="i-lucide-refresh-cw" color="neutral" variant="outline" :loading="holidaySyncing" :disabled="calendarLoading || saving" @click="syncPhilippineHolidays" />
                  <UButton label="Add no-fine day" icon="i-lucide-plus" :disabled="saving" @click="addCalendarDay" />
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <UButton v-if="calendarMode === 'month'" icon="i-lucide-chevron-left" aria-label="Previous month" color="neutral" variant="outline" :disabled="calendarMonth === 1 && calendarYear === calendarYearItems[0]" @click="navigateMonth(-1)" />
                <USelect v-if="calendarMode === 'month'" v-model="calendarMonth" :items="monthItems" aria-label="Month" class="w-32" />
                <USelect v-model="calendarYear" :items="calendarYearItems" aria-label="Year" class="w-24" />
                <UButton v-if="calendarMode === 'month'" icon="i-lucide-chevron-right" aria-label="Next month" color="neutral" variant="outline" :disabled="calendarMonth === 12 && calendarYear === calendarYearItems[calendarYearItems.length - 1]" @click="navigateMonth(1)" />
                <UButton label="Today" color="neutral" variant="outline" @click="goToToday" />
                <div class="min-w-40 flex-1"><UInput v-model="calendarSearch" icon="i-lucide-search" placeholder="Find holiday or event" aria-label="Find holiday or event" class="w-full" /></div>
                <USelect v-model="calendarStatus" :items="calendarStatusItems" aria-label="Entry status" />
              </div>
              <details class="text-sm">
                <summary class="cursor-pointer text-muted">More filters<span v-if="hasCalendarFilters"> · applied</span></summary>
                <div class="mt-2 grid gap-2 sm:grid-cols-3">
                  <UFormField label="Source"><USelect v-model="calendarSource" :items="calendarSourceItems" class="w-full" /></UFormField>
                  <UFormField label="Type"><USelect v-model="calendarClassification" :items="calendarClassificationItems" class="w-full" /></UFormField>
                  <UFormField label="Date range"><USelect v-model="calendarDateView" :items="calendarDateViewItems" class="w-full" /></UFormField>
                </div>
              </details>
              <div v-if="hasCalendarFilters" class="flex items-center gap-2 text-xs text-muted">Showing matching dates only. <UButton label="Reset filters" size="xs" variant="link" @click="clearCalendarFilters" /></div>
            </div>
          </template>
          <div v-if="calendarLoading" class="space-y-3" aria-label="Loading calendar"><USkeleton class="h-10 w-full" /><USkeleton class="h-64 w-full" /></div>
          <UAlert v-else-if="calendarError" color="error" variant="soft" :title="calendarError" :actions="[{ label: 'Try again', onClick: loadCalendar }]" />
          <div v-else-if="calendarLoadedYear === calendarYear" class="space-y-5">
            <div v-if="calendarMode === 'month'" class="space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h3 class="text-lg font-semibold text-highlighted" aria-live="polite">{{ monthLabel }}</h3>
                <div class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                  <span class="flex items-center gap-1.5"><span class="size-2 rounded-full bg-success" /> No fines</span>
                  <span class="flex items-center gap-1.5"><span class="size-2 rounded-full bg-warning" /> Fines continue</span>
                  <span v-if="calendarStatus !== 'Active'" class="flex items-center gap-1.5"><span class="size-2 rounded-full bg-neutral-400" /> Inactive</span>
                </div>
              </div>
              <div class="fine-month-grid rounded-lg border border-default overflow-hidden" role="group" :aria-label="`Calendar for ${monthLabel}`">
                <div v-for="day in ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']" :key="day" class="bg-elevated px-1 py-2 text-center text-xs font-medium text-muted">{{ day }}</div>
                <template v-for="cell in monthCells" :key="cell.index">
                  <div v-if="!cell.key" class="fine-day fine-day-empty bg-elevated/40" aria-hidden="true" />
                  <button v-else type="button" class="fine-day text-left hover:bg-elevated focus-visible:outline-2 focus-visible:outline-primary focus-visible:-outline-offset-2" :class="{ 'fine-selected': selectedDay === cell.key }" :aria-pressed="selectedDay === cell.key" :aria-current="cell.key === todayKey ? 'date' : undefined" :aria-label="`${dateLabel(cell.key)}${cell.entries.length ? ', ' + cell.entries.map(entry => entry.title + ' (' + (periodTone(entry) === 'paused' ? 'no fines' : periodTone(entry) === 'working' ? 'fines continue' : 'inactive') + ')').join(', ') : ', no listed events'}`" @click="selectCalendarDay(cell.key)">
                    <span class="fine-day-number" :class="{ 'fine-today': cell.key === todayKey }">{{ cell.day }}</span>
                    <span v-for="entry in cell.entries.slice(0, 2)" :key="entry.documentId" class="fine-event" :data-tone="periodTone(entry)"><span class="fine-event-dot" /><span class="fine-event-name">{{ entry.title }}</span></span>
                    <span v-if="cell.entries.length > 2" class="text-xs text-muted">+{{ cell.entries.length - 2 }}</span>
                  </button>
                </template>
              </div>
              <p class="text-xs text-muted">Select a date to see its details. Weekends follow the existing school-day fine rules.</p>
            </div>
            <div class="rounded-lg border border-default">
              <div class="flex flex-wrap items-center justify-between gap-2 border-b border-default px-4 py-3">
                <div><h3 class="font-semibold text-highlighted">{{ listHeading }}</h3><p class="text-xs text-muted">{{ visibleEntries.length }} {{ visibleEntries.length === 1 ? 'entry' : 'entries' }}</p></div>
                <UButton v-if="selectedDay && calendarMode === 'month'" label="Show month" size="sm" color="neutral" variant="outline" @click="selectedDay = ''" />
              </div>
              <div v-if="!visibleEntries.length" class="px-4 py-7 text-center text-sm text-muted">{{ hasCalendarFilters ? 'No matching dates.' : 'No events scheduled for this view.' }}</div>
              <div v-for="entry in visibleEntries" :key="entry.documentId" class="flex flex-wrap items-start justify-between gap-3 border-b border-default px-4 py-3 last:border-b-0 sm:items-center">
                <div class="min-w-0 flex-1 basis-40">
                  <p class="break-words font-medium text-highlighted">{{ entry.title }}</p>
                  <p class="mt-1 text-xs text-muted">{{ dateLabel(entry.startDate) }}<span v-if="entry.endDate !== entry.startDate"> – {{ dateLabel(entry.endDate) }}</span> · {{ entry.type }}</p>
                  <p v-if="entry.reason && (!entry.automatic || entry.status === 'Removed')" class="mt-1 break-words text-xs text-muted">{{ entry.reason }}</p>
                </div>
                <div class="min-w-28 text-sm">
                  <p :class="entry.status !== 'Active' ? 'text-muted' : entry.affectsFines ? 'text-success' : 'text-warning'">{{ entry.status !== 'Active' ? entry.status : entry.affectsFines ? 'No fines' : 'Fines continue' }}</p>
                  <p v-if="entry.status === 'Active' && entry.affectsFines" class="text-xs text-muted">Resumes {{ dateLabel(entry.resumeDate) }}</p>
                </div>
                <UDropdownMenu :items="calendarActions(entry)"><UButton icon="i-lucide-ellipsis" variant="ghost" color="neutral" :aria-label="`Actions for ${entry.title}`" :disabled="saving" /></UDropdownMenu>
              </div>
            </div>
          </div>
        </UCard>
      </template>
    </div>

    <UModal v-model:open="paymentOpen" :ui="{ content: 'sm:max-w-lg' }"><template #content><div class="space-y-5 bg-default p-6"><div><h2 class="text-xl font-bold">Verify payment</h2><p class="mt-1 text-sm text-muted">Check the receipt for {{ selectedFine?.fineNo }}.</p></div><UAlert color="warning" variant="soft" icon="i-lucide-receipt-text" :title="selectedFine ? money(selectedFine.amount) : ''" description="Compare the OR with the Student or Faculty record before confirming." /><UFormField label="Official Receipt (OR) Number" required><UInput v-model="payment.orNumber" maxlength="120" autocomplete="off" spellcheck="false" placeholder="Enter receipt number" @update:model-value="resetPaymentOrValidation" @blur="checkPaymentOrNumber" /><p v-if="paymentOrChecking" class="mt-1 text-xs text-muted">Checking OR number…</p><p v-else-if="paymentOrMessage" class="mt-1 text-xs" :class="paymentOrAvailable === false ? 'text-error' : paymentOrAvailable === true ? 'text-success' : 'text-muted'">{{ paymentOrMessage }}</p></UFormField><UFormField label="Payment Date" required><UInput v-model="payment.paymentDate" type="date" /></UFormField><UFormField label="Note" hint="Optional"><UTextarea v-model="payment.notes" :rows="3" /></UFormField><div class="flex justify-end gap-2"><UButton label="Cancel" color="neutral" variant="ghost" @click="() => { paymentOpen = false; }" /><UButton label="Verify Payment" icon="i-lucide-badge-check" color="primary" :loading="saving || paymentOrChecking" :disabled="!payment.orNumber.trim() || paymentOrAvailable === false" @click="verifyPayment" /></div></div></template></UModal>

    <UModal v-model:open="waiverOpen" :ui="{ content: 'sm:max-w-lg' }"><template #content><div class="space-y-5 bg-default p-6"><div><h2 class="text-xl font-bold">Waive Fine</h2><p class="mt-1 text-sm text-muted">Enter a reason for waiving this fine.</p></div><UFormField label="Waiver Reason" required><UTextarea v-model="waiverReason" :rows="4" /></UFormField><div class="flex justify-end gap-2"><UButton label="Cancel" color="neutral" variant="ghost" @click="() => { waiverOpen = false; }" /><UButton label="Confirm Waiver" icon="i-lucide-scale" color="warning" :loading="saving" :disabled="!waiverReason.trim()" @click="waiveFine" /></div></div></template></UModal>

    <UModal v-model:open="calendarOpen" :ui="{ content: 'sm:max-w-xl' }"><template #content><div class="space-y-5 bg-default p-6"><div><h2 class="text-xl font-bold">{{ editingCalendar ? 'Update No-Fine Period' : 'Add No-Fine Period' }}</h2><p class="mt-1 text-sm text-muted">Add school events, suspensions or closures.</p></div><div class="grid gap-4 sm:grid-cols-2"><UFormField label="Title" required class="sm:col-span-2"><UInput v-model="calendarForm.title" placeholder="Example: Typhoon class suspension" /></UFormField><UFormField label="Type" required><USelect v-model="calendarForm.type" :items="calendarTypes" /></UFormField><UFormField label="Start Date" required><UInput v-model="calendarForm.startDate" type="date" /></UFormField><UFormField label="End Date" required><UInput v-model="calendarForm.endDate" type="date" /></UFormField><p v-if="calendarForm.startDate && calendarForm.endDate && calendarForm.endDate < calendarForm.startDate" class="text-sm text-error sm:col-span-2" role="alert">End date must be on or after the start date.</p><UFormField label="Note" hint="Optional" class="sm:col-span-2"><UTextarea v-model="calendarForm.reason" :rows="3" /></UFormField></div><div class="flex justify-end gap-2"><UButton label="Cancel" color="neutral" variant="ghost" @click="() => { calendarOpen = false; }" /><UButton label="Save dates" icon="i-lucide-save" color="primary" :loading="saving" :disabled="!calendarForm.title.trim() || !calendarForm.startDate || !calendarForm.endDate || calendarForm.endDate < calendarForm.startDate" @click="saveCalendar" /></div></div></template></UModal>

    <UModal v-model:open="cancelCalendarOpen" :ui="{ content: 'sm:max-w-lg' }">
      <template #content>
        <div class="space-y-5 bg-default p-6">
          <div>
            <h2 class="text-xl font-bold text-highlighted">Cancel No-Fine Period</h2>
            <p class="mt-1 text-sm text-muted">This will keep the record for reference but stop it from affecting fine calculations.</p>
          </div>
          <UAlert
            v-if="calendarToCancel"
            color="warning"
            variant="soft"
            icon="i-lucide-calendar-x"
            :title="calendarToCancel.title"
            :description="`${dateLabel(calendarToCancel.startDate)} to ${dateLabel(calendarToCancel.endDate)}`"
          />
          <UFormField label="Reason for Cancellation" required>
            <UTextarea v-model="cancelCalendarReason" :rows="4" placeholder="Explain why this date is being cancelled" />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton label="Keep Period" color="neutral" variant="ghost" @click="() => { cancelCalendarOpen = false; }" />
            <UButton
              label="Cancel Period"
              icon="i-lucide-calendar-x"
              color="error"
              :loading="saving"
              :disabled="!cancelCalendarReason.trim()"
              @click="confirmCancelCalendar"
            />
          </div>
        </div>
      </template>
    </UModal>

    <UModal v-model:open="removeCalendarOpen" :ui="{ content: 'sm:max-w-lg' }">
      <template #content>
        <div class="space-y-5 bg-default p-6">
          <div>
            <h2 class="text-xl font-bold text-highlighted">Remove Calendar Entry</h2>
            <p class="mt-1 text-sm text-muted">Removed entries are hidden from the active calendar and do not affect fine calculations.</p>
          </div>
          <UAlert
            v-if="calendarToRemove"
            color="error"
            variant="soft"
            icon="i-lucide-trash-2"
            :title="calendarToRemove.title"
            :description="calendarToRemove.automatic
              ? 'This holiday stays removed until you restore it.'
              : `${dateLabel(calendarToRemove.startDate)} to ${dateLabel(calendarToRemove.endDate)}`"
          />
          <UFormField label="Reason for Removal" required>
            <UTextarea v-model="removeCalendarReason" :rows="4" placeholder="Explain why this entry should be removed" />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton label="Keep Entry" color="neutral" variant="ghost" @click="() => { removeCalendarOpen = false; }" />
            <UButton
              label="Remove Entry"
              icon="i-lucide-trash-2"
              color="error"
              :loading="saving"
              :disabled="!removeCalendarReason.trim()"
              @click="confirmRemoveCalendar"
            />
          </div>
        </div>
      </template>
    </UModal>
  </UContainer>
</template>

<style scoped>
.fine-month-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); }
.fine-day { min-width: 0; min-height: 96px; padding: 6px; border-top: 1px solid var(--ui-border); border-right: 1px solid var(--ui-border); display: flex; flex-direction: column; gap: 3px; align-items: stretch; }
.fine-day:nth-child(7n) { border-right: 0; }
.fine-selected { box-shadow: inset 0 0 0 2px var(--ui-primary); background: var(--ui-bg-elevated); }
.fine-day-number { width: 25px; height: 25px; display: grid; place-items: center; border-radius: 50%; font-size: 13px; font-weight: 500; }
.fine-today { background: var(--ui-primary); color: var(--ui-bg); font-weight: 700; }
.fine-event { display: flex; align-items: center; gap: 4px; min-width: 0; border-radius: 4px; padding: 2px 4px; font-size: 11px; line-height: 16px; background: var(--ui-bg-elevated); color: var(--ui-text-muted); }
.fine-event[data-tone="paused"] { color: var(--ui-success); }
.fine-event[data-tone="working"] { color: var(--ui-warning); }
.fine-event-dot { width: 6px; height: 6px; flex: 0 0 6px; background: currentColor; border-radius: 50%; }
.fine-event-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (max-width: 639px) {
  .fine-day { min-height: 54px; align-items: center; padding: 3px 1px; gap: 2px; }
  .fine-event { padding: 1px; background: transparent; }
  .fine-event-name { display: none; }
  .fine-day-number { width: 22px; height: 22px; font-size: 12px; }
}
</style>
