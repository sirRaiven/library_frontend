<script setup lang="ts">


import { userFacingErrorMessage } from "~/utils/user-facing-error";
import { appLogger } from "~/utils/app-logger";
type CopyStatus =
  | "Available"
  | "Borrowed"
  | "Reserved"
  | "Damaged"
  | "Lost"
  | "Archived";

type StatusColor =
  | "success"
  | "warning"
  | "info"
  | "error"
  | "neutral";

interface Props {
  controlNumber: string;
  title?: string;
  author?: string;
  shelfLocation?: string;
  status?: CopyStatus;
  condition?: string;
  institutionName?: string;
  showDownload?: boolean;
  showDetails?: boolean;
  compact?: boolean;
  embedded?: boolean;
}

const props = withDefaults(
  defineProps<Props>(),
  {
    title: "",
    author: "",
    shelfLocation: "",
    status: "Available",
    condition: "Good",
    institutionName: "SNCBT LIBRARY",
    showDownload: true,
    showDetails: true,
    compact: false,
    embedded: false,
  },
);

const emit = defineEmits<{
  downloaded: [controlNumber: string];
  error: [message: string];
}>();

const toast = useToast();

const barcodeDataUrl = ref("");

const labelElement =
  ref<HTMLElement | null>(null);

const isRendering = ref(false);
const isDownloading = ref(false);
const barcodeError = ref("");

const normalizedControlNumber =
  computed(() =>
    props.controlNumber
      .trim()
      .toUpperCase(),
  );

const statusColor = computed<StatusColor>(
  () => {
    const colors: Record<
      CopyStatus,
      StatusColor
    > = {
      Available: "success",
      Borrowed: "warning",
      Reserved: "info",
      Damaged: "error",
      Lost: "error",
      Archived: "neutral",
    };

    return colors[props.status];
  },
);

const safeFilename = computed(() =>
  (
    normalizedControlNumber.value ||
    "book-barcode"
  )
    .replace(/[^a-zA-Z0-9-_]/g, "-")
    .replace(/-+/g, "-"),
);

async function renderBarcode() {
  if (!import.meta.client) {
    return;
  }

  barcodeError.value = "";
  barcodeDataUrl.value = "";

  if (!normalizedControlNumber.value) {
    barcodeError.value =
      "An accession number is required.";
    return;
  }

  isRendering.value = true;

  try {
    const barcodeModule =
      await import("jsbarcode");

    const JsBarcode =
      barcodeModule.default;

    // Render to a browser-created canvas instead of passing a Vue-held SVG
    // element into JsBarcode. JsBarcode identifies render targets with DOM
    // instanceof checks; using a fresh canvas from the active browser realm
    // avoids cross-browser/proxy mismatches seen during Firefox/WebKit release
    // validation while preserving the same CODE128 output.
    const canvas = document.createElement("canvas");

    JsBarcode(
      canvas,
      normalizedControlNumber.value,
      {
        format: "CODE128",
        width: props.compact ? 1.4 : 1.8,
        height: props.compact ? 45 : 58,
        displayValue: true,
        font: "Arial",
        fontSize: props.compact ? 12 : 14,
        fontOptions: "bold",
        textMargin: 5,
        margin: 6,
        background: "#ffffff",
        lineColor: "#111827",
        valid(valid: boolean) {
          if (!valid) {
            barcodeError.value =
              "The accession number cannot be encoded.";
          }
        },
      },
    );

    if (!barcodeError.value) {
      barcodeDataUrl.value =
        canvas.toDataURL("image/png");
      await nextTick();
    }
  } catch (error) {
    appLogger.error(
      "Unable to render barcode:",
      error,
    );

    barcodeDataUrl.value = "";
    barcodeError.value =
      "Unable to generate the barcode.";

    emit("error", barcodeError.value);
  } finally {
    isRendering.value = false;
  }
}

async function createPngDataUrl(): Promise<string> {
  if (!labelElement.value) {
    throw new Error(
      "The barcode label is not ready.",
    );
  }

  if (barcodeError.value) {
    throw new Error(
      barcodeError.value,
    );
  }

  const { toPng } =
    await import("html-to-image");

  return await toPng(
    labelElement.value,
    {
      backgroundColor: "#ffffff",
      cacheBust: true,
      pixelRatio: 3,
    },
  );
}

async function downloadPng() {
  if (
    !import.meta.client ||
    isDownloading.value
  ) {
    return;
  }

  isDownloading.value = true;

  try {
    const dataUrl =
      await createPngDataUrl();

    const link =
      document.createElement("a");

    link.href = dataUrl;
    link.download = `${safeFilename.value}.png`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    emit(
      "downloaded",
      normalizedControlNumber.value,
    );

    toast.add({
      title: "Barcode downloaded",
      description: `${normalizedControlNumber.value}.png was saved.`,
      color: "success",
      icon: "i-lucide-download",
    });
  } catch (error) {
    const message = userFacingErrorMessage(
      error,
      "Unable to download the barcode.",
    );

    emit("error", message);

    toast.add({
      title: "Download failed",
      description: message,
      color: "error",
      icon: "i-lucide-circle-x",
    });
  } finally {
    isDownloading.value = false;
  }
}

onMounted(async () => {
  await nextTick();
  await renderBarcode();
});

watch(
  [
    () => props.controlNumber,
    () => props.compact,
  ],
  async () => {
    await nextTick();
    await renderBarcode();
  },
  {
    flush: "post",
  },
);

defineExpose({
  createPngDataUrl,
  downloadPng,
  renderBarcode,
});
</script>

<template>
  <div
    class="overflow-hidden bg-default"
    :class="embedded ? 'border-t border-default' : 'rounded-2xl border border-default shadow-sm'"
  >
    <div
      ref="labelElement"
      class="bg-white text-black"
      :class="
        embedded ? 'px-3 py-2' : compact ? 'p-4' : 'p-5'
      "
    >
      <div class="text-center">

        <div
          class="flex items-center justify-center overflow-hidden rounded-lg bg-white"
          :class="embedded ? 'min-h-16' : 'mt-3 min-h-20'"
        >
          <div
            v-if="isRendering"
            class="flex items-center gap-2 text-sm text-slate-500"
          >
            <UIcon
              name="i-lucide-loader-circle"
              class="size-5 animate-spin"
            />
            Generating barcode
          </div>

          <img
            v-if="barcodeDataUrl && !isRendering && !barcodeError"
            :src="barcodeDataUrl"
            :alt="`Barcode for ${normalizedControlNumber}`"
            class="h-auto max-w-full"
            decoding="async"
          >

          <div
            v-if="barcodeError"
            class="flex items-center gap-2 text-sm text-red-600"
          >
            <UIcon
              name="i-lucide-triangle-alert"
              class="size-5"
            />
            {{ barcodeError }}
          </div>
        </div>

      </div>
    </div>

    <div
      v-if="showDetails || showDownload"
      class="flex flex-col gap-2 border-t border-default bg-elevated sm:flex-row sm:items-center"
      :class="[embedded ? 'p-3' : 'p-4', showDetails ? 'sm:justify-between' : 'sm:justify-end']"
    >
      <div v-if="showDetails" class="min-w-0">
        <p
          class="truncate font-mono text-sm font-bold text-highlighted"
        >
          {{
            normalizedControlNumber ||
            "No accession number"
          }}
        </p>

        <div
          class="mt-1 flex flex-wrap items-center gap-2"
        >
          <UBadge
            :color="statusColor"
            variant="soft"
            size="sm"
          >
            {{ status }}
          </UBadge>

          <span
            v-if="shelfLocation"
            class="break-words text-xs text-muted"
          >
            Shelf {{ shelfLocation }}
          </span>
        </div>
      </div>

      <UButton
        v-if="showDownload"
        label="Download PNG"
        :aria-label="`Download barcode ${normalizedControlNumber} as PNG`"
        icon="i-lucide-download"
        color="neutral"
        variant="soft"
        :loading="isDownloading"
        :disabled="
          !normalizedControlNumber ||
          Boolean(barcodeError) ||
          isRendering || !barcodeDataUrl
        "
        class="shrink-0 justify-center"
        @click="downloadPng"
      />
    </div>
  </div>
</template>
