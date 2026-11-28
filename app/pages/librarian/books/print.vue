<script setup lang="ts">
import { localLibraryReport, type LibrarianExportChoice } from "~/utils/librarian-export-choices";
import AppSkipLink from "~/components/shared/AppSkipLink.vue";
import AppDataSkeleton from "~/components/shared/AppDataSkeleton.vue";

import { appLogger } from "~/utils/app-logger";
import type {
  ComponentPublicInstance,
} from "vue";

definePageMeta({
  layout: false,
  title: "Print Barcode Labels",
});

const route = useRoute();
const printQueue =
  useBarcodePrintQueue();

const barcodeElements =
  new Map<number, SVGSVGElement>();

const isRendering = ref(false);
const renderError = ref("");

const printItems = computed(
  () => printQueue.items.value,
);

// A4, 8 mm margins: 194 x 281 mm usable area. Keep the bar module
// at its natural size (1.2 CSS px, ~0.318 mm at 100% print scale).
const labelWidthMm = ref(37);
const labelHeightMm = 18;
const labelGapMm = 2;
const printColumns = computed(() => Math.max(1,
  Math.floor((194 + labelGapMm) / (labelWidthMm.value + labelGapMm)),
));
const printGridStyle = computed(() => ({
  "--label-width": `${labelWidthMm.value}mm`,
  "--label-height": `${labelHeightMm}mm`,
  "--label-gap": `${labelGapMm}mm`,
  "--label-columns": String(printColumns.value),
}));
let renderVersion = 0;

function setBarcodeRef(
  element:
    | Element
    | ComponentPublicInstance
    | null,
  index: number,
) {
  if (element instanceof SVGSVGElement) {
    barcodeElements.set(index, element);
  } else {
    barcodeElements.delete(index);
  }
}

function loadLegacyQuery() {
  if (
    printQueue.items.value.length > 0 ||
    typeof route.query.barcodes !==
      "string"
  ) {
    return;
  }

  const values = route.query.barcodes
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  if (values.length === 0) {
    return;
  }

  printQueue.setPrintQueue(
    values.map((controlNumber) => ({
      controlNumber,
      title:
        typeof route.query.title ===
        "string"
          ? route.query.title
          : "Library Book",
      author:
        typeof route.query.author ===
        "string"
          ? route.query.author
          : "",
      shelfLocation:
        typeof route.query.shelf ===
        "string"
          ? route.query.shelf
          : "",
    })),
    "/librarian/books",
  );
}

async function renderBarcodes() {
  if (!import.meta.client) {
    return;
  }

  const version = ++renderVersion;
  renderError.value = "";
  isRendering.value = true;

  try {
    await nextTick();

    const barcodeModule =
      await import("jsbarcode");

    const JsBarcode =
      barcodeModule.default;

    if (version !== renderVersion) return;
    let widestMm = 37;
    printItems.value.forEach(
      (item, index) => {
        const element =
          barcodeElements.get(index);

        if (!element) {
          throw new Error("Missing barcode element");
        }

        JsBarcode(
          element,
          item.controlNumber,
          {
            format: "CODE128",
            width: 1.2,
            height: 34,
            displayValue: true,
            font: "Arial",
            fontSize: 12,
            fontOptions: "bold",
            textMargin: 3,
            margin: 0,
            marginLeft: 12,
            marginRight: 12,
            marginTop: 2,
            marginBottom: 2,
            background: "#ffffff",
            lineColor: "#000000",
          },
        );

        // JsBarcode sets an intrinsic SVG size. Preserve it; never stretch
        // the bars or remove their 10-module quiet zones to fill a cell.
        const widthPx = Number.parseFloat(element.getAttribute("width") || "");
        const heightPx = Number.parseFloat(element.getAttribute("height") || "");
        if (!Number.isFinite(widthPx) || !Number.isFinite(heightPx) ||
            widthPx <= 0 || heightPx <= 0) {
          throw new Error("Invalid barcode dimensions");
        }
        const widthMm = widthPx * 25.4 / 96;
        const heightMm = heightPx * 25.4 / 96;
        if (widthMm + 3 > 194 || heightMm + 2 > labelHeightMm) {
          throw new Error("Barcode exceeds printable dimensions");
        }
        widestMm = Math.max(widestMm, Math.ceil(widthMm + 3));
        element.style.width = `${widthMm}mm`;
        element.style.height = `${heightMm}mm`;
      },
    );
    labelWidthMm.value = widestMm;
  } catch (error) {
    if (version !== renderVersion) return;
    appLogger.error(
      "Unable to render print barcodes:",
      error,
    );

    renderError.value =
      "The barcode labels could not be generated. Return to the book record and try again.";
  } finally {
    if (version === renderVersion) isRendering.value = false;
  }
}

async function goBack() {
  await navigateTo(
    printQueue.sourceRoute.value ||
      "/librarian/books",
  );
}

function triggerPrint() {
  if (
    !import.meta.client ||
    printItems.value.length === 0 ||
    isRendering.value ||
    renderError.value
  ) {
    return;
  }

  window.print();
}

onMounted(async () => {
  printQueue.restorePrintQueue();
  loadLegacyQuery();
  await renderBarcodes();
});

watch(
  () =>
    printItems.value.map(
      (item) => item.controlNumber,
    ),
  async () => {
    await renderBarcodes();
  },
);

const reportChoices: LibrarianExportChoice[] = [{
  label: "Barcode Print List",
  scope: "Includes the labels currently in the print queue.",
  load: () => localLibraryReport(
    "Barcode Print List",
    ["Barcode", "Book", "Author", "Shelf Location"],
    printItems.value.map(row => [row.controlNumber, row.title, row.author, row.shelfLocation]),
  ),
}];
</script>

<template>
  <AppSkipLink class="no-print" />
  <div
    class="sncbt-staff-page sncbt-specialist-page sncbt-staff-print-page min-h-dvh bg-slate-100 text-slate-950"
  >
    <header
      class="no-print sncbt-print-toolbar sticky top-0 z-20 border-b border-slate-200 bg-white px-4 py-3"
    >
      <div
        class="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div class="flex items-center gap-3">
          <UButton
            label="Back"
            icon="i-lucide-arrow-left"
            color="neutral"
            variant="outline"
            @click="goBack"
          />

          <div>
            <h1
              class="font-semibold text-slate-950"
            >
              Barcode Label Preview
            </h1>
            <p
              class="text-sm text-slate-500"
            >
              {{ printItems.length }}
              {{
                printItems.length === 1
                  ? "label"
                  : "labels"
              }}
              ready
            </p>
          </div>
        </div>

        <div class="sncbt-print-actions flex flex-wrap gap-2">
          <LibrarianReportExport :choices="reportChoices" :disabled="!printItems.length" />
          <UButton
            label="Print Labels"
            icon="i-lucide-printer"
            color="primary"
            size="lg"
            :loading="isRendering"
            :disabled="
              printItems.length === 0 ||
              isRendering || Boolean(renderError)
            "
            @click="triggerPrint"
          />
        </div>
      </div>
    </header>

    <main id="main-content" tabindex="-1" class="mx-auto max-w-7xl p-4 sm:p-6">
      <UAlert
        v-if="renderError"
        class="no-print mb-5"
        color="error"
        variant="soft"
        icon="i-lucide-circle-alert"
        title="Unable to prepare the labels"
        :description="renderError"
      />

      <AppDataSkeleton v-if="isRendering" class="no-print" variant="preview" :rows="3" label="Preparing barcode labels" />

      <div
        v-if="
          !isRendering &&
          printItems.length === 0
        "
        class="no-print flex flex-col items-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center"
      >
        <div
          class="flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500"
        >
          <UIcon
            name="i-lucide-scan-barcode"
            class="size-7"
          />
        </div>

        <h2
          class="mt-4 font-semibold text-slate-950"
        >
          No barcode labels selected
        </h2>

        <p
          class="mt-1 max-w-md text-sm text-slate-500"
        >
          Return to a book record or the physical
          copies directory and select the labels you
          want to print.
        </p>

        <UButton
          label="Back to Library Collection"
          icon="i-lucide-arrow-left"
          color="neutral"
          variant="outline"
          class="mt-5"
          @click="goBack"
        />
      </div>

      <section
        v-show="
          !isRendering &&
          printItems.length > 0 && !renderError
        "
        class="labels-grid"
        :style="printGridStyle"
        aria-label="Barcode labels"
      >
        <article
          v-for="(item, index) in printItems"
          :key="`${item.controlNumber}-${index}`"
          class="barcode-label border border-default"
        >
          <div class="barcode-inner">
            <div class="barcode-area">
              <svg
                :ref="
                  (element) =>
                    setBarcodeRef(
                      element,
                      index,
                    )
                "
                class="barcode-svg"
                role="img"
                :aria-label="`Barcode for ${item.controlNumber}`"
              />
            </div>
          </div>
        </article>
      </section>
    </main>
  </div>
</template>

<style scoped>
.labels-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, var(--label-width));
  gap: var(--label-gap);
  justify-content: start;
  align-content: start;
  overflow-x: auto;
}

.barcode-label {
  box-sizing: border-box;
  display: flex;
  width: var(--label-width);
  height: var(--label-height);
  align-items: center;
  justify-content: center;
  border: 0.2mm solid #cbd5e1;
  border-radius: 1mm;
  background: #fff;
  padding: 0.8mm 1.2mm;
  color: #000;
  break-inside: avoid;
}

.barcode-inner, .barcode-area {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
}

.barcode-svg {
  display: block;
  flex: none;
  max-width: none;
}

@media print {
  @page {
    size: A4 portrait;
    margin: 8mm;
  }

  :global(html), :global(body), :global(#__nuxt), .sncbt-staff-print-page, main {
    margin: 0 !important;
    padding: 0 !important;
    min-height: 0 !important;
    height: auto !important;
    max-height: none !important;
    background: #fff !important;
    color: #000 !important;
    overflow: visible !important;
  }

  .no-print { display: none !important; }

  main {
    width: auto !important;
    max-width: none !important;
  }

  .labels-grid {
    grid-template-columns: repeat(var(--label-columns), var(--label-width)) !important;
    grid-auto-rows: var(--label-height);
    gap: var(--label-gap) !important;
    overflow: visible !important;
  }

  .barcode-label {
    border: 0.15mm dashed #b4b4b4 !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    page-break-inside: avoid !important;
    break-inside: avoid !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
}
</style>
