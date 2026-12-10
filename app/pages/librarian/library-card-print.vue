<script setup lang="ts">
import { localLibraryReport, type LibrarianExportChoice } from "~/utils/librarian-export-choices";
import AppSkipLink from "~/components/shared/AppSkipLink.vue";
import AppDataSkeleton from "~/components/shared/AppDataSkeleton.vue";
import type { ComponentPublicInstance } from "vue";
import type { StudentMember } from "~/composables/useLibraryMembers";
import StudentLibraryCard from "~/components/librarian/StudentLibraryCard.vue";
import { CARD_CANVAS_HEIGHT_PX, CARD_CANVAS_WIDTH_PX, getCardPrintLayout, MAX_CARD_PRINT_PERCENT, MIN_CARD_PRINT_PERCENT, mirrorCardPrintSlots, paginateCardPrintQueue, STANDARD_CARD_PRINT_PERCENT } from "~/utils/library-card-print-layout";

definePageMeta({
  layout: false,
  title: "Print Student Library Cards",
});

type PrintMode = "both" | "front" | "back";
type WorkflowStatus = "Printed" | "Released";

type CardComponentRef = ComponentPublicInstance & {
  renderBarcode?: () => Promise<void>;
  hasRenderedBarcode?: () => boolean;
};

const printQueue = useLibraryCardPrintQueue();
const designStore = useLibraryCardDesign();
const members = useLibraryMembers();
const auth = useAuth();
const toast = useToast();

const componentRefs = new Map<string, CardComponentRef>();

const printMode = ref<PrintMode>("both");
const mirrorBack = ref(true);
const cardPrintPercent = ref(STANDARD_CARD_PRINT_PERCENT);
const cardPrintLayout = computed(() => getCardPrintLayout(cardPrintPercent.value));
const cardPrintDimensions = computed(() => `${cardPrintLayout.value.widthMm.toFixed(2)} × ${cardPrintLayout.value.heightMm.toFixed(2)} mm`);
const cardPrintStyle = computed(() => ({
  "--card-print-width": `${cardPrintLayout.value.widthMm}mm`,
  "--card-print-height": `${cardPrintLayout.value.heightMm}mm`,
  "--card-print-columns": String(cardPrintLayout.value.columns),
  "--card-print-scale": String(cardPrintLayout.value.scale),
  "--card-canvas-width": `${CARD_CANVAS_WIDTH_PX}px`,
  "--card-canvas-height": `${CARD_CANVAS_HEIGHT_PX}px`,
}));
function resetCardPrintSize() {
  cardPrintPercent.value = STANDARD_CARD_PRINT_PERCENT;
}
const preparing = ref(true);
let preparationSequence = 0;
const preparationError = ref("");
const printDialogOpened = ref(false);
const selectedStudentKeys = ref<string[]>([]);
const statusDialogOpen = ref(false);
const statusTarget = ref<WorkflowStatus>("Printed");
const statusUpdating = ref(false);
const activeSheet = ref(0);
const previewViewport = ref<HTMLElement | null>(null);
const fitPreview = ref(true);
const previewWidth = ref(0);
const previewZoom = computed(() => fitPreview.value
  ? Math.min(1, Math.max(0.1, (previewWidth.value - 24) / (210 * 96 / 25.4)))
  : 1);
const initializedSelection = ref(false);

const modeItems = [
  { label: "Front and Back", value: "both" },
  { label: "Front Only", value: "front" },
  { label: "Back Only", value: "back" },
];

const students = computed(() => printQueue.students.value);
const activeDesign = computed(() => designStore.design.value);

function studentKey(student: StudentMember): string {
  return student.documentId || student.libraryCardNo || student.studentNo;
}

function cardStatusLabel(student: StudentMember): string {
  return student.libraryCardStatus || "Not started";
}

function cardStatusColor(status?: string | null) {
  if (status === "Released") return "success";
  if (status === "Printed") return "primary";
  if (status === "On Process") return "warning";
  return "neutral";
}

const onProcessCount = computed(
  () => students.value.filter((student) => student.libraryCardStatus === "On Process").length,
);
const printedCount = computed(
  () => students.value.filter((student) => student.libraryCardStatus === "Printed").length,
);
const releasedCount = computed(
  () => students.value.filter((student) => student.libraryCardStatus === "Released").length,
);

const selectedStudents = computed(() => {
  const selected = new Set(selectedStudentKeys.value);
  return students.value.filter((student) => selected.has(studentKey(student)));
});

const markPrintedCandidates = computed(() =>
  selectedStudents.value.filter((student) => student.libraryCardStatus === "On Process"),
);

const releaseCandidates = computed(() =>
  selectedStudents.value.filter((student) => student.libraryCardStatus === "Printed"),
);

const statusCandidates = computed(() =>
  statusTarget.value === "Printed" ? markPrintedCandidates.value : releaseCandidates.value,
);

const pages = computed(() => paginateCardPrintQueue(students.value, cardPrintLayout.value.capacity));
const printedSheetCount = computed(() => pages.value.length * (printMode.value === "both" ? 2 : 1));
const sheetOptions = computed(() => pages.value.flatMap((_, index) =>
  (printMode.value === "both" ? ["Front", "Back"] : [printMode.value === "front" ? "Front" : "Back"])
    .map(side => `${side} · Sheet ${index + 1}`),
));
function sheetIndex(pageIndex: number, side: "front" | "back") {
  return printMode.value === "both" ? pageIndex * 2 + (side === "back" ? 1 : 0) : pageIndex;
}
watch(printedSheetCount, count => { activeSheet.value = Math.max(0, Math.min(activeSheet.value, count - 1)); });
watch(printMode, () => { activeSheet.value = 0; });
watch(previewViewport, (element, _, onCleanup) => {
  if (!element || !import.meta.client) return;
  const measure = () => { previewWidth.value = element.clientWidth; };
  measure();
  if (typeof ResizeObserver === "undefined") return;
  const observer = new ResizeObserver(measure);
  observer.observe(element);
  onCleanup(() => observer.disconnect());
}, { flush: "post" });
function canUpdateStatus(student: StudentMember) {
  return student.libraryCardStatus === "On Process" || student.libraryCardStatus === "Printed";
}
const actionableCount = computed(() => students.value.filter(canUpdateStatus).length);
const printDisabled = computed(() => !students.value.length || preparing.value || !!preparationError.value || statusUpdating.value);
const markPrintedDisabled = computed(() => !markPrintedCandidates.value.length || !printDialogOpened.value || preparing.value || !!preparationError.value || statusUpdating.value);
const releaseDisabled = computed(() => !releaseCandidates.value.length || statusUpdating.value);

function backPageSlots(slots: Array<StudentMember | null>) {
  return mirrorBack.value ? mirrorCardPrintSlots(slots, cardPrintLayout.value.columns) : slots;
}

function setCardRef(
  element: Element | ComponentPublicInstance | null,
  key: string,
) {
  if (element && typeof element === "object") {
    componentRefs.set(key, element as CardComponentRef);
  } else {
    componentRefs.delete(key);
  }
}

async function waitForImages() {
  if (!import.meta.client) return;

  const images = [...document.querySelectorAll<HTMLImageElement>(".print-sheet img")];
  await Promise.all(
    images.map((image) => {
      if (image.complete) return Promise.resolve();
      return new Promise<void>((resolve, reject) => {
        const finish = () => { cleanup(); resolve(); };
        const timeout = window.setTimeout(() => { cleanup(); reject(new Error("Image loading timed out.")); }, 15000);
        function cleanup() {
          window.clearTimeout(timeout);
          image.removeEventListener("load", finish);
          image.removeEventListener("error", finish);
        }
        image.addEventListener("load", finish, { once: true });
        image.addEventListener("error", finish, { once: true });
        if (image.complete) finish();
      });
    }),
  );
}

async function prepareCards() {
  if (!import.meta.client) return;

  const sequence = ++preparationSequence;
  preparing.value = true;
  preparationError.value = "";

  try {
    await designStore.loadDesign();
    await nextTick();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    if (sequence !== preparationSequence) return;
    const backCards = [...componentRefs.entries()].filter(([key]) => key.startsWith("back-")).map(([, component]) => component);
    if (printMode.value !== "front") {
      if (backCards.length !== students.value.length) throw new Error("Card previews are incomplete.");
      await Promise.all(backCards.map(component => component.renderBarcode?.()));
      if (sequence !== preparationSequence) return;
      if (backCards.some(component => !component.hasRenderedBarcode?.())) throw new Error("A library barcode is missing or invalid.");
    }
    await waitForImages();
    if ("fonts" in document) await document.fonts.ready;
  } catch {
    if (sequence === preparationSequence) preparationError.value =
      "The cards could not be prepared. Check the library barcodes and try again.";
  } finally {
    if (sequence === preparationSequence) preparing.value = false;
  }
}

function syncSelection() {
  const actionableKeys = new Set(students.value.filter(canUpdateStatus).map(studentKey));
  if (!initializedSelection.value) {
    selectedStudentKeys.value = [...actionableKeys];
    initializedSelection.value = true;
    return;
  }
  selectedStudentKeys.value = selectedStudentKeys.value.filter(key => actionableKeys.has(key));
}

function isSelected(student: StudentMember): boolean {
  return selectedStudentKeys.value.includes(studentKey(student));
}

function setSelected(student: StudentMember, selected: boolean) {
  if (!canUpdateStatus(student) || statusUpdating.value) return;
  const key = studentKey(student);
  const current = new Set(selectedStudentKeys.value);
  if (selected) current.add(key);
  else current.delete(key);
  selectedStudentKeys.value = [...current];
}

function selectActionableCards() {
  selectedStudentKeys.value = students.value
    .filter((student) =>
      student.libraryCardStatus === "On Process" ||
      student.libraryCardStatus === "Printed",
    )
    .map(studentKey);
}

function clearSelection() {
  selectedStudentKeys.value = [];
}

async function goBack() {
  await navigateTo(printQueue.sourceRoute.value || "/librarian/students");
}

function triggerPrint() {
  if (
    !import.meta.client ||
    students.value.length === 0 ||
    preparing.value ||
    preparationError.value || statusUpdating.value
  ) {
    return;
  }

  printDialogOpened.value = true;
  window.print();
}

function openStatusDialog(target: WorkflowStatus) {
  if (statusUpdating.value) return;
  statusTarget.value = target;

  if (target === "Printed" && (preparing.value || preparationError.value)) return;

  if (target === "Printed" && !printDialogOpened.value) {
    toast.add({
      title: "Print the cards first",
      description:
        "Open the print dialog and complete the physical printing before marking cards as Printed.",
      color: "warning",
      icon: "i-lucide-printer",
    });
    return;
  }

  if (statusCandidates.value.length === 0) {
    toast.add({
      title: target === "Printed" ? "No cards awaiting printing" : "No printed cards selected",
      description:
        target === "Printed"
          ? "Select at least one card with the On Process status."
          : "Select at least one card with the Printed status.",
      color: "warning",
      icon: "i-lucide-circle-alert",
    });
    return;
  }

  statusDialogOpen.value = true;
}

async function confirmStatusUpdate() {
  if (statusUpdating.value || statusCandidates.value.length === 0 ||
      (statusTarget.value === "Printed" && markPrintedDisabled.value)) return;

  statusUpdating.value = true;
  const candidates = [...statusCandidates.value];
  const updatedStudents: StudentMember[] = [];
  const failures: Array<{ student: StudentMember; message: string }> = [];

  for (const student of candidates) {
    try {
      const response = await members.updateStudent(student.documentId, {
        libraryCardStatus: statusTarget.value,
        expectedLibraryCardStatus: student.libraryCardStatus,
        expectedLibraryCardReleaseDate: student.libraryCardReleaseDate ?? null,
      });
      updatedStudents.push(response.data);
    } catch (error) {
      failures.push({ student, message: auth.getErrorMessage(error) });
    }
  }

  if (updatedStudents.length > 0) {
    printQueue.replaceQueuedStudents(updatedStudents);
  }

  statusDialogOpen.value = false;
  statusUpdating.value = false;

  if (failures.length === 0) {
    toast.add({
      title:
        statusTarget.value === "Printed"
          ? "Library Cards marked as Printed"
          : "Library Cards released",
      description:
        statusTarget.value === "Printed"
          ? `${updatedStudents.length} card${updatedStudents.length === 1 ? " is" : "s are"} ready for final checking and release.`
          : `${updatedStudents.length} card${updatedStudents.length === 1 ? " release was" : " releases were"} recorded successfully.`,
      color: "success",
      icon:
        statusTarget.value === "Printed"
          ? "i-lucide-printer-check"
          : "i-lucide-handshake",
    });
    return;
  }

  toast.add({
    title: "Some card statuses were not updated",
    description: `${updatedStudents.length} updated and ${failures.length} need attention. ${failures[0]?.message ?? "Please try again."}`,
    color: "warning",
    icon: "i-lucide-triangle-alert",
  });
}

watch([printMode, mirrorBack, cardPrintPercent, () => students.value.map(studentKey).join("|")], () => { printDialogOpened.value = false; }, { flush: "sync" });

watch(
  [
    printMode,
    mirrorBack,
    () => cardPrintLayout.value.columns,
    () => cardPrintLayout.value.rows,
    () => students.value.map((student) => student.documentId).join("|"),
  ],
  async () => {
    await prepareCards();
  },
  { deep: true },
);

watch(
  () => students.value.map((student) => `${studentKey(student)}:${student.libraryCardStatus}`),
  syncSelection,
  { deep: true },
);

onMounted(async () => {
  printQueue.restorePrintQueue();
  syncSelection();
  await prepareCards();
});

const reportChoices: LibrarianExportChoice[] = [{
  label: "Library Card Print List",
  scope: "Includes the cards currently in the print queue.",
  load: () => localLibraryReport(
    "Library Card Print List",
    ["Student Number", "Student", "Library Card Number", "Card Status"],
    students.value.map(row => [row.studentNo, row.fullName, row.libraryCardNo, row.libraryCardStatus]),
  ),
}];
</script>

<template>
  <AppSkipLink class="no-print" />
  <div class="print-page sncbt-staff-page sncbt-specialist-page sncbt-staff-print-page min-h-dvh bg-slate-50 text-slate-950 dark:bg-slate-950 dark:text-slate-50">
    <header class="no-print sncbt-print-toolbar print-topbar border-b border-default bg-default px-4 py-3">
      <div class="print-topbar-inner mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-3">
        <div class="flex min-w-0 items-center gap-3">
          <UButton label="Back" icon="i-lucide-arrow-left" color="neutral" variant="outline" :disabled="statusUpdating" @click="goBack" />
          <div class="min-w-0">
            <h1 class="text-lg font-semibold text-highlighted">Library card printing</h1>
            <p class="text-sm text-muted">{{ students.length }} {{ students.length === 1 ? 'card' : 'cards' }} in queue</p>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <LibrarianReportExport :choices="reportChoices" :disabled="!students.length || statusUpdating" />
          <UButton label="Print cards" icon="i-lucide-printer" size="lg" :loading="preparing" :disabled="printDisabled" @click="triggerPrint" />
        </div>
      </div>
    </header>

    <main id="main-content" tabindex="-1" class="print-content mx-auto max-w-[1500px] p-3 sm:p-5">
      <div v-if="preparationError" class="no-print mb-3 flex flex-wrap items-center gap-3" role="alert">
        <UAlert class="min-w-0 flex-1" color="error" variant="soft" title="Unable to prepare the cards" :description="preparationError" />
        <UButton label="Retry" icon="i-lucide-refresh-cw" color="neutral" variant="outline" :disabled="preparing" @click="prepareCards" />
      </div>
      <AppDataSkeleton v-if="preparing && !students.length" class="no-print" variant="preview" :rows="4" label="Preparing library cards" />
      <section v-if="!preparing && !students.length" class="no-print print-panel p-6 text-center">
        <h2 class="font-semibold">No cards in the print queue</h2>
        <p class="mt-1 text-sm text-muted">Select students to print their library cards.</p>
        <UButton class="mt-4" label="Back to student selection" icon="i-lucide-arrow-left" color="neutral" variant="outline" @click="goBack" />
      </section>

      <div v-if="students.length" class="print-workspace">
        <section class="no-print print-panel settings-panel" aria-labelledby="print-settings-title">
          <h2 id="print-settings-title" class="panel-heading">Print settings</h2>
          <div class="space-y-4 p-4">
            <fieldset :disabled="statusUpdating" class="space-y-2">
              <legend class="text-sm font-medium">Print sides</legend>
              <div class="side-choices">
                <label v-for="mode in modeItems" :key="mode.value" class="side-choice" :class="{ 'side-chosen': printMode === mode.value }">
                  <input v-model="printMode" type="radio" name="print-side" :value="mode.value" />
                  <span>{{ mode.label }}</span>
                </label>
              </div>
            </fieldset>
            <fieldset :disabled="statusUpdating" class="space-y-2 border-t border-default pt-3">
              <legend class="sr-only">Card print size</legend>
              <div class="flex flex-wrap items-center justify-between gap-2">
                <label for="library-card-print-size" class="text-sm font-medium">Card size</label>
                <UButton label="Reset" aria-label="Reset to standard card size" color="neutral" variant="ghost" :disabled="statusUpdating || cardPrintPercent === STANDARD_CARD_PRINT_PERCENT" @click="resetCardPrintSize" />
              </div>
              <div class="flex items-baseline justify-between gap-2 text-sm">
                <output for="library-card-print-size" class="font-semibold tabular-nums">{{ cardPrintDimensions }}</output>
                <span class="tabular-nums text-muted">{{ cardPrintPercent }}%</span>
              </div>
              <input id="library-card-print-size" v-model.number="cardPrintPercent" type="range" :min="MIN_CARD_PRINT_PERCENT" :max="MAX_CARD_PRINT_PERCENT" step="1" :disabled="statusUpdating || preparing" :aria-valuetext="`${cardPrintPercent}% · ${cardPrintDimensions}`" aria-describedby="library-card-size-help" class="card-size-slider block w-full" />
              <div class="flex justify-between text-xs text-muted" aria-hidden="true"><span>90%</span><span>150%</span></div>
              <p id="library-card-size-help" class="text-xs text-muted">Standard: 85.60 × 53.98 mm. Print at 100% scale to keep the selected dimensions.</p>
              <p v-if="cardPrintPercent < STANDARD_CARD_PRINT_PERCENT" class="text-xs text-muted">Test a smaller card with the scanner before printing the batch.</p>
            </fieldset>
            <label v-if="printMode !== 'front'" class="flex min-h-11 items-center gap-3 text-sm">
              <input v-model="mirrorBack" type="checkbox" :disabled="statusUpdating" class="native-check" />
              <span>Mirror backs for long-edge duplex</span>
            </label>
            <div class="border-t border-default pt-3 text-sm" aria-live="polite">
              <div class="flex justify-between gap-2"><span class="text-muted">Cards per A4 side</span><span class="font-medium tabular-nums">{{ cardPrintLayout.capacity }}</span></div>
              <div class="mt-1 flex justify-between gap-2"><span class="text-muted">Pages to print</span><span class="font-medium tabular-nums">{{ printedSheetCount }}</span></div>
            </div>
            <details class="border-t border-default pt-2 text-sm">
              <summary class="cursor-pointer py-2 font-medium">Printer settings</summary>
              <p class="pb-2 text-xs leading-relaxed text-muted">A4 · Portrait · Actual size (100%). Turn off headers and footers, enable background graphics. For duplex, flip on the long edge.</p>
            </details>
          </div>
        </section>

        <section :style="cardPrintStyle" class="preview-area print-panel" aria-labelledby="preview-title">
          <div class="no-print preview-header">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 id="preview-title" class="font-semibold">A4 print preview</h2>
              <span v-if="preparing" role="status" class="text-sm text-muted">Preparing…</span>
              <span v-else class="text-xs text-muted">{{ cardPrintDimensions }}</span>
            </div>
            <div class="preview-tools">
              <div class="flex min-w-0 flex-wrap items-center gap-1">
                <UButton icon="i-lucide-chevron-left" aria-label="Previous preview page" color="neutral" variant="outline" :disabled="activeSheet === 0" @click="activeSheet--" />
                <label for="preview-sheet" class="sr-only">Preview page</label>
                <select id="preview-sheet" v-model.number="activeSheet" class="preview-select" :disabled="!printedSheetCount">
                  <option v-for="(label, index) in sheetOptions" :key="index" :value="index">{{ index + 1 }} / {{ printedSheetCount }} · {{ label }}</option>
                </select>
                <UButton icon="i-lucide-chevron-right" aria-label="Next preview page" color="neutral" variant="outline" :disabled="activeSheet >= printedSheetCount - 1" @click="activeSheet++" />
              </div>
              <div class="flex items-center gap-1" role="group" aria-label="Preview zoom">
                <UButton label="Fit" color="neutral" :variant="fitPreview ? 'soft' : 'ghost'" :aria-pressed="fitPreview" @click="fitPreview = true" />
                <UButton label="100%" color="neutral" :variant="!fitPreview ? 'soft' : 'ghost'" :aria-pressed="!fitPreview" @click="fitPreview = false" />
              </div>
            </div>
          </div>
          <div ref="previewViewport" class="sheet-stack" :style="{ '--sheet-preview-zoom': String(previewZoom) }" :aria-busy="preparing">
          <template v-for="(slots, pageIndex) in pages" :key="pageIndex">
            <section
              v-if="printMode === 'both' || printMode === 'front'"
              class="print-sheet"
              :class="{ 'sheet-inactive': activeSheet !== sheetIndex(pageIndex, 'front') }"
              :aria-label="`Front cards page ${pageIndex + 1}`"
            >
              <div class="sheet-label no-print">Front Sheet {{ pageIndex + 1 }}</div>
              <div class="cards-grid">
                <article
                  v-for="(student, slotIndex) in slots"
                  :key="`front-${pageIndex}-${slotIndex}`"
                  class="card-slot"
                >
                  <div v-if="student" class="card-scale">
                    <StudentLibraryCard
                      :ref="(element) => setCardRef(element, `front-${pageIndex}-${slotIndex}`)"
                      :student="student"
                      :membership="student.membership"
                      :design="activeDesign"
                      :show-actions="false"
                      display-side="front"
                    />
                  </div>
                </article>
              </div>
            </section>

            <section
              v-if="printMode === 'both' || printMode === 'back'"
              class="print-sheet"
              :class="{ 'sheet-inactive': activeSheet !== sheetIndex(pageIndex, 'back') }"
              :aria-label="`Back cards page ${pageIndex + 1}`"
            >
              <div class="sheet-label no-print">Back Sheet {{ pageIndex + 1 }}</div>
              <div class="cards-grid">
                <article
                  v-for="(student, slotIndex) in backPageSlots(slots)"
                  :key="`back-${pageIndex}-${slotIndex}`"
                  class="card-slot"
                >
                  <div v-if="student" class="card-scale">
                    <StudentLibraryCard
                      :ref="(element) => setCardRef(element, `back-${pageIndex}-${slotIndex}`)"
                      :student="student"
                      :membership="student.membership"
                      :design="activeDesign"
                      :show-actions="false"
                      display-side="back"
                    />
                  </div>
                </article>
              </div>
            </section>
          </template>
          </div>
        </section>

        <section class="no-print print-panel queue-panel" aria-labelledby="queue-title">
          <div class="panel-heading">
            <h2 id="queue-title" class="font-semibold">Card status</h2>
            <p class="mt-1 text-xs font-normal text-muted">Selection affects status updates only. All queued cards are printed.</p>
          </div>
          <div class="space-y-3 p-3">
            <p class="text-xs text-muted">{{ onProcessCount }} on process · {{ printedCount }} printed · {{ releasedCount }} released</p>
            <div class="flex flex-wrap items-center justify-between gap-1">
              <span class="text-sm font-medium" aria-live="polite">{{ selectedStudents.length }} selected</span>
              <div class="flex flex-wrap gap-1">
                <UButton label="Select eligible" color="neutral" variant="ghost" :disabled="!actionableCount || statusUpdating" @click="selectActionableCards" />
                <UButton label="Clear" aria-label="Clear status selection" color="neutral" variant="ghost" :disabled="!selectedStudents.length || statusUpdating" @click="clearSelection" />
              </div>
            </div>
            <div class="queue-list divide-y divide-default" role="group" aria-label="Queued students">
              <label v-for="student in students" :key="studentKey(student)" class="queue-row" :class="{ 'queue-selected': isSelected(student) }">
                <input type="checkbox" class="native-check" :checked="isSelected(student)" :disabled="!canUpdateStatus(student) || statusUpdating" :aria-label="`Select ${student.fullName} for status update`" @change="setSelected(student, ($event.target as HTMLInputElement).checked)" />
                <span class="min-w-0 flex-1">
                  <span class="block break-words text-sm font-medium">{{ student.fullName }}</span>
                  <span class="block break-all text-xs text-muted">{{ student.libraryCardNo }}</span>
                </span>
                <UBadge :label="cardStatusLabel(student)" :color="cardStatusColor(student.libraryCardStatus)" variant="soft" />
              </label>
            </div>
            <div class="grid gap-2">
              <UButton :label="`Mark printed (${markPrintedCandidates.length})`" icon="i-lucide-printer-check" variant="outline" block :disabled="markPrintedDisabled" @click="openStatusDialog('Printed')" />
              <UButton :label="`Release cards (${releaseCandidates.length})`" icon="i-lucide-handshake" color="neutral" variant="outline" block :disabled="releaseDisabled" @click="openStatusDialog('Released')" />
            </div>
            <p class="text-xs leading-relaxed text-muted">{{ !actionableCount ? 'No cards awaiting a status update. You can still print them.' : !selectedStudents.length ? 'Select an On Process or Printed card.' : markPrintedCandidates.length && !printDialogOpened ? 'Print and check the physical cards before marking them printed.' : 'Confirm release only after handing the card to the student.' }}</p>
          </div>
        </section>
      </div>
    </main>

    <UModal
      v-model:open="statusDialogOpen"
      :dismissible="!statusUpdating"
      :title="statusTarget === 'Released' ? 'Release library cards' : 'Mark cards as printed'"
      :description="statusTarget === 'Released' ? 'Confirm physical handover.' : 'Confirm successful physical printing.'"
      :ui="{ content: 'sm:max-w-xl' }"
    >
      <template #content>
        <div class="space-y-5 p-6">
          <div>
            <h2 class="text-lg font-semibold text-highlighted">{{ statusTarget === "Released" ? "Release library cards" : "Mark cards as printed" }}</h2>
            <p class="mt-1 text-sm text-muted">{{ statusTarget === "Released" ? "Confirm only cards already handed to students. The release date will be recorded." : "Confirm only cards that have been physically printed and checked." }}</p>
          </div>
          <div class="rounded-lg border border-default p-3">
            <div class="flex items-center justify-between gap-4">
              <div>
                <p class="text-sm text-muted">Selected cards</p>
                <p class="mt-1 text-xl font-semibold text-highlighted">{{ statusCandidates.length }}</p>
              </div>
              <UBadge
                :label="statusTarget"
                :color="statusTarget === 'Released' ? 'success' : 'primary'"
                variant="soft"
                size="lg"
              />
            </div>
            <div class="mt-4 max-h-48 space-y-2 overflow-y-auto pr-1">
              <div
                v-for="student in statusCandidates"
                :key="studentKey(student)"
                class="flex items-center justify-between gap-3 rounded-lg border border-default bg-default px-3 py-2"
              >
                <div class="min-w-0">
                  <p class="truncate text-sm font-semibold text-highlighted">{{ student.fullName }}</p>
                  <p class="font-mono text-xs text-muted">{{ student.libraryCardNo }}</p>
                </div>
                <UBadge :label="student.libraryCardStatus" :color="cardStatusColor(student.libraryCardStatus)" variant="soft" />
              </div>
            </div>
          </div>

          <div class="flex justify-end gap-2">
            <UButton
              label="Cancel"
              color="neutral"
              variant="outline"
              :disabled="statusUpdating"
              @click="() => { statusDialogOpen = false; }"
            />
            <UButton
              :label="statusTarget === 'Released' ? 'Confirm Release' : 'Confirm Printed'"
              :icon="statusTarget === 'Released' ? 'i-lucide-handshake' : 'i-lucide-printer-check'"
              :color="statusTarget === 'Released' ? 'success' : 'primary'"
              :loading="statusUpdating"
              @click="confirmStatusUpdate"
            />
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>

<style scoped>
.print-sheet {
  position: relative;
  width: 210mm;
  height: 297mm;
  box-sizing: border-box;
  margin-inline: auto;
  overflow: hidden;
  background: #ffffff;
  padding: 10mm;
  color: #0f172a;
  box-shadow: 0 18px 45px rgb(15 23 42 / 18%);
}

.sheet-label {
  position: absolute;
  top: 3mm;
  right: 10mm;
  border-radius: 9999px;
  background: #e2e8f0;
  padding: 1mm 3mm;
  color: #475569;
  font-size: 10px;
  font-weight: 700;
}

.cards-grid {
  display: grid;
  grid-template-columns: repeat(var(--card-print-columns), var(--card-print-width));
  grid-auto-rows: var(--card-print-height);
  justify-content: center;
  gap: 5mm;
}

.card-slot {
  position: relative;
  width: var(--card-print-width);
  height: var(--card-print-height);
  overflow: hidden;
}

.card-scale {
  width: var(--card-canvas-width);
  height: var(--card-canvas-height);
  transform: scale(var(--card-print-scale));
  transform-origin: top left;
}

.card-scale :deep(.library-card-pair) {
  display: block !important;
  width: var(--card-canvas-width) !important;
  gap: 0 !important;
}

.card-scale :deep(.library-card-shell) {
  width: var(--card-canvas-width) !important;
  min-width: var(--card-canvas-width) !important;
  max-width: var(--card-canvas-width) !important;
  height: var(--card-canvas-height) !important;
  aspect-ratio: auto !important;
  border-radius: 18px !important;
  box-shadow: none !important;
}

.card-scale :deep(.card-preview-viewport) {
  width: var(--card-canvas-width) !important;
  max-width: none !important;
  height: var(--card-canvas-height) !important;
  overflow: visible !important;
}

.card-scale :deep(.single-side-preview),
.card-scale :deep(.space-y-5) {
  width: var(--card-canvas-width) !important;
}

/* Screen workspace only: keep all sheets mounted for barcode preparation and printing. */
@media screen {
  .print-topbar { position: sticky; top: 0; z-index: 30; }
  .print-workspace { display: grid; gap: 16px; align-items: start; grid-template-columns: minmax(0, 1fr); }
  .print-panel { min-width: 0; border: 1px solid var(--ui-border); border-radius: 10px; background: var(--ui-bg); }
  .panel-heading, .preview-header { padding: 14px 16px; border-bottom: 1px solid var(--ui-border); font-weight: 600; }
  .preview-tools { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; justify-content: space-between; margin-top: 12px; font-weight: 400; }
  .preview-select { min-height: 38px; max-width: 100%; border: 1px solid var(--ui-border); border-radius: 6px; color: var(--ui-text); background: var(--ui-bg); padding: 4px 8px; font-size: 13px; }
  .sheet-stack { overflow: auto; padding: 12px; background: var(--ui-bg-elevated); min-width: 0; overscroll-behavior-inline: contain; }
  .sheet-stack .print-sheet { zoom: var(--sheet-preview-zoom, 1); margin-inline: auto; box-shadow: 0 1px 6px rgb(15 23 42 / 16%); }
  .sheet-stack .sheet-inactive { display: none; }
  .side-choices { display: grid; gap: 6px; }
  .side-choice { display: flex; align-items: center; gap: 8px; border: 1px solid var(--ui-border); border-radius: 6px; padding: 8px 10px; min-height: 40px; font-size: 14px; cursor: pointer; }
  .side-chosen { border-color: var(--ui-primary); }
  .native-check, .side-choice input { width: 18px; height: 18px; flex: none; accent-color: var(--ui-primary, #087b60); }
  .queue-list { max-height: 260px; overflow: auto; border: 1px solid var(--ui-border); border-radius: 6px; }
  .queue-row { display: flex; align-items: center; gap: 8px; padding: 10px 8px; min-height: 52px; }
  .queue-selected { background: var(--ui-bg-elevated); }
  .print-page :is(button, input, select, summary):focus-visible { outline: 2px solid var(--ui-primary, #087b60); outline-offset: 3px; }
  @media (min-width: 1000px) {
    .print-workspace { grid-template-columns: minmax(300px, 340px) minmax(0, 1fr); grid-template-rows: auto 1fr; }
    .settings-panel { grid-column: 1; grid-row: 1; }
    .preview-area { grid-column: 2; grid-row: 1 / span 2; }
    .queue-panel { grid-column: 1; grid-row: 2; }
  }
  @media (max-width: 767px) { .print-topbar { position: static; } }
}

/* Native keyboard-operable range with a generous touch target. */
.card-size-slider {
  min-height: 32px;
  accent-color: var(--ui-primary, #087b60);
}
.card-size-slider:focus-visible {
  outline: 2px solid var(--ui-primary, #087b60);
  outline-offset: 3px;
  border-radius: 4px;
}

@media screen and (max-width: 900px) {
  .print-sheet {
    margin-left: 0;
  }
}

@media print {
  @page {
    size: A4 portrait;
    margin: 0;
  }

  :global(html),
  :global(body) {
    margin: 0 !important;
    background: #ffffff !important;
  }

  :global(body) {
    print-color-adjust: exact !important;
    -webkit-print-color-adjust: exact !important;
  }

  .no-print {
    display: none !important;
  }

  .print-page,
  main,
  .print-workspace,
  .preview-area,
  .preview-area > .sheet-stack {
    min-height: 0 !important;
    display: block !important;
    width: auto !important;
    max-width: none !important;
    margin: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    background: #ffffff !important;
    box-shadow: none !important;
    overflow: visible !important;
  }

  .print-sheet {
    display: block !important;
    zoom: 1 !important;
    width: 210mm !important;
    height: 297mm !important;
    box-sizing: border-box !important;
    break-inside: avoid !important;
    margin: 0 !important;
    padding: 10mm !important;
    box-shadow: none !important;
    break-after: page !important;
    page-break-after: always !important;
  }

  .print-sheet:last-child {
    break-after: auto !important;
    page-break-after: auto !important;
  }

  .card-slot,
  .card-scale,
  .card-scale :deep(.library-card-shell) {
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }
}
</style>
