<script setup lang="ts">


import { displayProgram, displayText } from "~/utils/display-text";
import { userFacingErrorMessage } from "~/utils/user-facing-error";
import { appLogger } from "~/utils/app-logger";
import type {
  MembershipRecord,
  StudentMember,
} from "~/composables/useLibraryMembers";
import {
  normalizeLibraryCardDesign,
  type LibraryCardDesign,
} from "~/composables/useLibraryCardDesign";

type DownloadSide =
  | "front"
  | "back"
  | "both";

type DisplaySide =
  | "front"
  | "back"
  | "both";

const props = withDefaults(
  defineProps<{
    student: StudentMember;
    membership?: MembershipRecord | null;
    showActions?: boolean;
    allowExport?: boolean;
    design?: Partial<LibraryCardDesign>;
    previewMode?: boolean;
    displaySide?: DisplaySide;

    /**
     * Keeps the card at its full design size internally and scales the
     * completed card to the available preview width. This prevents text,
     * photos, and labels from being clipped in narrow page columns.
     */
    fitPreview?: boolean;
  }>(),
  {
    membership: null,
    showActions: true,
    allowExport: true,
    design: undefined,
    previewMode: false,
    displaySide: "both",
    fitPreview: false,
  },
);

const emit = defineEmits<{
  downloaded: [side: DownloadSide];
  printed: [side: DownloadSide];
}>();

const toast = useToast();
const designStore =
  useLibraryCardDesign();

const frontCard =
  ref<HTMLElement | null>(null);
const backCard =
  ref<HTMLElement | null>(null);
const bothCards =
  ref<HTMLElement | null>(null);
const previewViewport =
  ref<HTMLElement | null>(null);
const barcodeElement =
  ref<SVGSVGElement | null>(null);

const CARD_WIDTH = 560;
const CARD_HEIGHT =
  CARD_WIDTH / 1.586;
const CARD_GAP = 20;

const previewScale = ref(1);
let previewResizeObserver:
  ResizeObserver | null = null;

const downloading =
  ref<DownloadSide | null>(null);
const logoFailed = ref(false);
const backLogoFailed = ref(false);
const backgroundFailed = ref(false);
const barcodeError = ref("");
let renderedBarcodeValue = "";

const activeMembership = computed(
  () =>
    props.membership ??
    props.student.membership,
);

const showFront = computed(
  () =>
    props.displaySide === "front" ||
    props.displaySide === "both",
);

const showBack = computed(
  () =>
    props.displaySide === "back" ||
    props.displaySide === "both",
);

const cardDesign = computed(() =>
  normalizeLibraryCardDesign(
    props.design ??
      designStore.design.value,
  ),
);

const resolvedLogo = computed(() =>
  designStore.assetUrl(
    cardDesign.value.logoUrl,
  ),
);

const resolvedBackLogo = computed(
  () =>
    designStore.assetUrl(
      cardDesign.value.backLogoUrl,
    ),
);

const resolvedBackground = computed(
  () =>
    designStore.assetUrl(
      cardDesign.value.backgroundImage,
    ),
);

const barcodeValue = computed(
  () =>
    props.student.barcode?.trim() ||
    props.student.libraryCardNo?.trim() ||
    props.student.studentNo?.trim() ||
    "",
);

const initials = computed(() =>
  [
    props.student.firstName,
    props.student.lastName,
  ]
    .filter(Boolean)
    .map((value) =>
      value.charAt(0).toUpperCase(),
    )
    .join(""),
);

const middleInitials = computed(() =>
  props.student.middleName
    ?.trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(
      (part) =>
        `${part.charAt(0).toUpperCase()}.`,
    )
    .join(" ") ?? "",
);

const formattedName = computed(() =>
  [
    props.student.lastName
      ? `${props.student.lastName.toUpperCase()},`
      : "",
    props.student.firstName.toUpperCase(),
    middleInitials.value,
    props.student.suffix.toUpperCase(),
  ]
    .filter(Boolean)
    .join(" "),
);

const membershipStatus = computed(
  () =>
    activeMembership.value?.status ??
    "Expired",
);

const statusLabelClass = computed(() => {
  switch (membershipStatus.value) {
    case "Active":
      return "status-active";
    case "Suspended":
      return "status-suspended";
    default:
      return "status-expired";
  }
});

const frontClass = computed(() => [
  `layout-${cardDesign.value.frontLayout}`,
  `photo-${cardDesign.value.photoShape}`,
]);

const backClass = computed(() => [
  `back-${cardDesign.value.backStyle}`,
]);

const cssVariables = computed(
  () =>
    ({
      "--card-primary":
        cardDesign.value.primaryColor,
      "--card-secondary":
        cardDesign.value.secondaryColor,
      "--card-accent":
        cardDesign.value.accentColor,
      "--card-surface":
        cardDesign.value.surfaceColor,
      "--card-text":
        cardDesign.value.textColor,
      "--card-muted":
        cardDesign.value.mutedTextColor,
      "--card-photo-border":
        cardDesign.value.photoBorderColor,
      "--card-radius":
        `${cardDesign.value.cornerRadius}px`,
      "--card-overlay":
        String(
          cardDesign.value.overlayOpacity /
            100,
        ),
      "--card-base-font-size":
        `${16 * (cardDesign.value.fontScale / 100)}px`,
      "--card-background-position":
        cardDesign.value.backgroundPosition,
      "--card-back-logo-relative-size": `${cardDesign.value.backLogoSize / CARD_WIDTH * 100}cqw`,
      "--card-back-logo-size":
        `${cardDesign.value.backLogoSize}px`,
    }) as Record<string, string>,
);

const visibleSideCount = computed(
  () =>
    Number(showFront.value) +
    Number(showBack.value),
);

const previewNaturalHeight = computed(
  () =>
    CARD_HEIGHT *
      visibleSideCount.value +
    CARD_GAP *
      Math.max(
        visibleSideCount.value - 1,
        0,
      ),
);

const previewViewportStyle = computed(
  () => {
    if (!props.fitPreview) {
      return undefined;
    }

    return {
      height:
        `${previewNaturalHeight.value * previewScale.value}px`,
    };
  },
);

const cardPairStyle = computed(
  () => {
    if (!props.fitPreview) {
      return cssVariables.value;
    }

    return {
      ...cssVariables.value,
      width: `${CARD_WIDTH}px`,
      transform:
        `scale(${previewScale.value})`,
      transformOrigin: "top left",
    };
  },
);

function updatePreviewScale() {
  if (
    !props.fitPreview ||
    !previewViewport.value
  ) {
    previewScale.value = 1;
    return;
  }

  const availableWidth =
    previewViewport.value.clientWidth;

  previewScale.value = Math.min(
    Math.max(
      availableWidth / CARD_WIDTH,
      0.1,
    ),
    1,
  );
}

function connectPreviewObserver() {
  if (
    !import.meta.client ||
    !props.fitPreview ||
    !previewViewport.value
  ) {
    return;
  }

  previewResizeObserver?.disconnect();

  previewResizeObserver =
    new ResizeObserver(() => {
      updatePreviewScale();
    });

  previewResizeObserver.observe(
    previewViewport.value,
  );

  updatePreviewScale();
}

function cardBackgroundStyle() {
  const design = cardDesign.value;

  if (
    design.backgroundMode === "image" &&
    resolvedBackground.value &&
    !backgroundFailed.value
  ) {
    return {
      backgroundImage:
        `url("${resolvedBackground.value}")`,
      backgroundPosition:
        design.backgroundPosition,
    };
  }

  if (
    design.backgroundMode ===
    "gradient"
  ) {
    return {
      backgroundImage:
        `linear-gradient(135deg, ${design.primaryColor}, ${design.secondaryColor})`,
    };
  }

  return {
    backgroundColor:
      design.primaryColor,
  };
}

function studentPhotoUrl() {
  return designStore.assetUrl(
    props.student.photoUrl,
  );
}

async function renderBarcode() {
  if (
    !import.meta.client ||
    !barcodeElement.value ||
    !barcodeValue.value
  ) {
    return;
  }

  try {
    barcodeError.value = "";
    renderedBarcodeValue = "";
    const element = barcodeElement.value;
    const value = barcodeValue.value;

    const { default: JsBarcode } =
      await import("jsbarcode");

    if (element !== barcodeElement.value || value !== barcodeValue.value) return;
    JsBarcode(
      element,
      value,
      {
        format: "CODE128",
        width: 2.4,
        height: 78,
        margin: 8,
        marginLeft: 24,
        marginRight: 24,
        displayValue: true,
        fontSize: 16,
        fontOptions: "",
        background: "#FFFFFF",
        lineColor: "#000000",
      },
    );
    renderedBarcodeValue = value;
  } catch (error) {
    renderedBarcodeValue = "";
    appLogger.error(error);
    barcodeError.value =
      "Unable to render barcode.";
  }
}

async function renderBarcodeWhenReady() {
  if (
    !import.meta.client ||
    !showBack.value
  ) {
    return;
  }

  await nextTick();

  // The Back side is conditionally rendered. Waiting for one animation
  // frame guarantees that the SVG ref exists before JsBarcode runs.
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });

  await renderBarcode();
}

function hasRenderedBarcode(): boolean {
  return Boolean(barcodeValue.value && renderedBarcodeValue === barcodeValue.value &&
    !barcodeError.value && barcodeElement.value?.querySelector("rect"));
}

function downloadTarget(
  side: DownloadSide,
): HTMLElement | null {
  if (side === "front") {
    return frontCard.value;
  }

  if (side === "back") {
    return backCard.value;
  }

  return bothCards.value;
}

function assertExportAllowed() {
  if (props.allowExport) return;

  throw new Error(
    "Downloading and printing are disabled for the Student Portal Library Card.",
  );
}

async function captureCard(
  side: DownloadSide,
): Promise<string> {
  assertExportAllowed();
  const target = downloadTarget(side);

  if (
    !import.meta.client ||
    !target
  ) {
    throw new Error(
      "The Library Card preview is not ready.",
    );
  }

  await nextTick();
  await renderBarcodeWhenReady();
  if (side !== "front" && showBack.value && !hasRenderedBarcode()) {
    throw new Error("The library barcode could not be prepared. Check the card information before downloading.");
  }

  const { toPng } =
    await import("html-to-image");

  const captureOptions = {
    cacheBust: false,
    pixelRatio: 3,
    skipFonts: true,
    // Apply white only to the wrapper used by the combined export.
    // Setting it on the Back card itself overrides the configured
    // navy, light, or gradient background in html-to-image.
    ...(side === "both"
      ? { backgroundColor: "#FFFFFF" }
      : {}),
  };

  return await toPng(
    target,
    captureOptions,
  );
}

async function downloadCard(
  side: DownloadSide,
): Promise<boolean> {
  if (!props.allowExport) {
    toast.add({
      title: "View-only Library Card",
      description:
        "Student accounts cannot download the digital Library Card.",
      color: "warning",
      icon: "i-lucide-shield-alert",
    });
    return false;
  }

  if (downloading.value) {
    return false;
  }

  downloading.value = side;

  try {
    const dataUrl =
      await captureCard(side);

    const link =
      document.createElement("a");

    const suffix =
      side === "both"
        ? "front-and-back"
        : side;

    const cardNumber =
      props.student.libraryCardNo ||
      props.student.studentNo ||
      "student-library-card";

    link.href = dataUrl;
    link.download =
      `${cardNumber}-${suffix}.png`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    emit("downloaded", side);

    toast.add({
      title:
        "Library card downloaded",
      description:
        `${cardNumber}-${suffix}.png was created.`,
      color: "success",
      icon: "i-lucide-download",
    });

    return true;
  } catch (error) {
    toast.add({
      title: "Download failed",
      description: userFacingErrorMessage(
        error,
        "Unable to download the Library Card.",
      ),
      color: "error",
      icon: "i-lucide-circle-alert",
    });

    return false;
  } finally {
    downloading.value = null;
  }
}

async function printCard(
  side: DownloadSide = "both",
): Promise<boolean> {
  if (!props.allowExport) {
    toast.add({
      title: "View-only Library Card",
      description:
        "Student accounts cannot print the digital Library Card.",
      color: "warning",
      icon: "i-lucide-shield-alert",
    });
    return false;
  }

  if (
    !import.meta.client ||
    downloading.value
  ) {
    return false;
  }

  downloading.value = side;

  try {
    const dataUrl =
      await captureCard(side);

    const frame =
      document.createElement("iframe");

    frame.setAttribute(
      "title",
      "Library Card print preview",
    );
    frame.style.position = "fixed";
    frame.style.inset = "0";
    frame.style.width = "1px";
    frame.style.height = "1px";
    frame.style.border = "0";
    frame.style.opacity = "0";
    frame.style.pointerEvents = "none";

    document.body.appendChild(frame);

    const printDocument =
      frame.contentDocument;
    const printWindow =
      frame.contentWindow;

    if (
      !printDocument ||
      !printWindow
    ) {
      frame.remove();
      throw new Error(
        "The browser could not create the print preview.",
      );
    }

    printDocument.title =
      "Student Library Card";

    const style =
      printDocument.createElement("style");
    style.textContent = `
      @page {
        size: landscape;
        margin: 10mm;
      }

      html, body {
        margin: 0;
        min-height: 100%;
        background: #ffffff;
      }

      body {
        display: grid;
        place-items: center;
      }

      img {
        display: block;
        width: 100%;
        max-width: ${
          side === "both"
            ? "1120px"
            : "560px"
        };
        height: auto;
      }
    `;

    const image =
      printDocument.createElement("img");
    image.alt =
      "Student Library Card";
    image.src = dataUrl;

    printDocument.head.appendChild(style);
    printDocument.body.appendChild(image);

    await new Promise<void>((resolve, reject) => {
      image.addEventListener(
        "load",
        () => resolve(),
        { once: true },
      );
      image.addEventListener(
        "error",
        () => reject(
          new Error(
            "The Library Card print image could not be prepared.",
          ),
        ),
        { once: true },
      );
    });

    printWindow.focus();
    printWindow.print();

    window.setTimeout(
      () => frame.remove(),
      1500,
    );

    emit("printed", side);
    return true;
  } catch (error) {
    toast.add({
      title: "Print preparation failed",
      description: userFacingErrorMessage(
        error,
        "Unable to prepare the Library Card for printing.",
      ),
      color: "error",
      icon: "i-lucide-circle-alert",
    });

    return false;
  } finally {
    downloading.value = null;
  }
}

onMounted(async () => {
  if (!props.design) {
    await designStore.loadDesign();
  }

  await nextTick();
  connectPreviewObserver();
  await renderBarcodeWhenReady();
});

onBeforeUnmount(() => {
  previewResizeObserver?.disconnect();
  previewResizeObserver = null;
});

watch(
  resolvedBackground,
  () => {
    backgroundFailed.value = false;
  },
);

watch(
  resolvedBackLogo,
  () => {
    backLogoFailed.value = false;
  },
);

watch(
  [
    () => props.displaySide,
    () => props.fitPreview,
  ],
  async () => {
    await nextTick();
    connectPreviewObserver();
    updatePreviewScale();
    await renderBarcodeWhenReady();
  },
);

watch(
  [
    () => barcodeValue.value,
  ],
  async () => {
    await renderBarcodeWhenReady();
  },
);

defineExpose({
  captureCard,
  downloadCard,
  printCard,
  renderBarcode,
  hasRenderedBarcode,
});
</script>

<template>
  <div class="space-y-5">
    <div
      ref="previewViewport"
      class="card-preview-viewport"
      :class="{
        'fit-preview':
          fitPreview,
      }"
      :style="previewViewportStyle"
    >
      <div
        ref="bothCards"
        class="library-card-pair"
        :class="{
          'designer-preview':
            previewMode,
          'single-side-preview':
            displaySide !== 'both',
          'scaled-card-pair':
            fitPreview,
        }"
        :style="cardPairStyle"
      >
      <!-- FRONT -->
      <section
        v-if="showFront"
        ref="frontCard"
        class="library-card-shell library-card-front"
        :class="frontClass"
        aria-label="Front of student library card"
      >
        <div
          class="front-background"
          :style="cardBackgroundStyle()"
        >
          <img
            v-if="
              cardDesign.backgroundMode ===
                'image' &&
              resolvedBackground
            "
            :src="resolvedBackground"
            alt=""
            class="background-preloader"
            crossorigin="anonymous"
            @error="
              backgroundFailed = true
            "
          />
        </div>

        <div class="front-overlay" />
        <div class="front-pattern" />

        <div class="front-content">
          <header class="brand-row">
            <div class="brand-lockup">
              <div
                v-if="cardDesign.showLogo"
                class="institution-logo"
              >
                <img
                  v-if="
                    resolvedLogo &&
                    !logoFailed
                  "
                  :src="resolvedLogo"
                  alt=""
                  crossorigin="anonymous"
                  @error="
                    logoFailed = true
                  "
                />

                <span v-else>
                  SNCBT
                </span>
              </div>

              <div class="brand-copy">
                <p class="brand-name">
                  {{
                    cardDesign.institutionName
                  }}
                </p>
                <p class="brand-tagline">
                  {{
                    displayText(cardDesign.frontTagline)
                  }}
                </p>
              </div>
            </div>

            <div class="card-type">
              <span>LIBRARY</span>
              <strong>
                {{
                  cardDesign.cardTitle
                }}
              </strong>
            </div>
          </header>

          <div class="identity-area">
            <div
              v-if="cardDesign.showPhoto"
              class="student-photo"
            >
              <img
                v-if="studentPhotoUrl()"
                :src="studentPhotoUrl()"
                :alt="student.fullName"
                crossorigin="anonymous"
              />

              <span v-else>
                {{ initials }}
              </span>
            </div>

            <div class="identity-copy">
              <p class="identity-label">
                REGISTERED STUDENT
              </p>

              <h2 class="identity-name">
                {{ formattedName }}
              </h2>

              <p
                v-if="cardDesign.showCourse"
                class="identity-program"
              >
                {{ displayProgram(student.course) }}
              </p>

              <div class="identity-meta">
                <div
                  v-if="
                    cardDesign.showStudentNumber
                  "
                >
                  <span>
                    STUDENT NUMBER
                  </span>
                  <strong>
                    {{ student.studentNo }}
                  </strong>
                </div>

                <div
                  v-if="
                    cardDesign.showCardNumber
                  "
                >
                  <span>
                    LIBRARY CARD
                  </span>
                  <strong>
                    {{
                      student.libraryCardNo
                    }}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          <footer class="front-footer">
            <span>
              {{
                cardDesign.departmentLabel
              }}
            </span>

            <div
              v-if="
                cardDesign
                  .showMembershipStatus
              "
              class="front-status"
              :class="
                statusLabelClass
              "
            >
              {{ membershipStatus }}
            </div>
          </footer>
        </div>
      </section>

      <!-- BACK -->
      <section
        v-if="showBack"
        ref="backCard"
        class="library-card-shell library-card-back"
        :class="backClass"
        aria-label="Back of student library card"
      >
        <div class="back-content">
          <header class="back-header">
            <h2>SNCBT Library</h2>
            <div v-if="cardDesign.showBackLogo" class="back-logo">
              <img v-if="resolvedBackLogo && !backLogoFailed"
                :src="resolvedBackLogo" alt="Library logo"
                crossorigin="anonymous" @error="backLogoFailed = true" />
              <span v-else>LIBRARY</span>
            </div>
          </header>
          <div class="barcode-panel">
            <svg v-if="barcodeValue" ref="barcodeElement" class="barcode-svg"
              role="img" :aria-label="`Library barcode ${barcodeValue} for ${student.fullName}`"
              :class="{ 'barcode-invalid': barcodeError }" />
            <p v-if="!barcodeValue || barcodeError" class="barcode-error" role="status">
              Barcode unavailable
            </p>
          </div>
          <div v-if="cardDesign.librarianLabel.trim()" class="signature-block">
            <span class="signature-line" />
            <span>{{ cardDesign.librarianLabel }}</span>
          </div>
          <footer v-if="cardDesign.backFooterText.trim()" class="back-footer">
            {{ cardDesign.backFooterText === 'If found, please return this card to SNCBT Library. This card is non-transferable.'
              ? 'If found, please return to SNCBT Library. Non-transferable.' : cardDesign.backFooterText }}
          </footer>
        </div>
      </section>
      </div>
    </div>

    <div
      v-if="showActions && allowExport"
      class="grid gap-2 sm:grid-cols-3"
    >
      <UButton
        label="Download Front"
        icon="i-lucide-download"
        color="neutral"
        variant="outline"
        block
        :loading="
          downloading === 'front'
        "
        :disabled="
          downloading !== null
        "
        @click="async () => { await downloadCard('front'); }"
      />

      <UButton
        label="Download Back"
        icon="i-lucide-download"
        color="neutral"
        variant="outline"
        block
        :loading="
          downloading === 'back'
        "
        :disabled="
          downloading !== null
        "
        @click="async () => { await downloadCard('back'); }"
      />

      <UButton
        label="Download Both"
        icon="i-lucide-images"
        color="primary"
        block
        :loading="
          downloading === 'both'
        "
        :disabled="
          downloading !== null
        "
        @click="async () => { await downloadCard('both'); }"
      />
    </div>
  </div>
</template>

<style scoped>
.card-preview-viewport {
  width: 100%;
}

.card-preview-viewport.fit-preview {
  position: relative;
  width: 100%;
  max-width: 620px;
  margin-inline: auto;
  overflow: hidden;
}

.library-card-pair {
  display: grid;
  gap: 1.25rem;
  justify-items: center;
}

.fit-preview
  .scaled-card-pair {
  grid-template-columns:
    minmax(0, 1fr) !important;
  gap: 20px;
  justify-items: stretch;
  will-change: transform;
}

.fit-preview
  .library-card-shell {
  width: 560px;
  min-width: 560px;
  max-width: none;
}

.single-side-preview {
  grid-template-columns: minmax(0, 1fr);
}

.single-side-preview
  .library-card-shell {
  width: min(100%, 620px);
}

.library-card-shell {
  position: relative;
  width: min(100%, 560px);
  aspect-ratio: 1.586 / 1;
  overflow: hidden;
  border: 1px solid
    rgb(148 163 184 / 35%);
  border-radius: var(--card-radius);
  background: var(--card-surface);
  color: var(--card-text);
  box-shadow:
    0 24px 55px
      rgb(15 23 42 / 22%),
    0 5px 15px
      rgb(15 23 42 / 12%);
  font-family:
    Arial,
    Helvetica,
    sans-serif;
  font-size:
    var(--card-base-font-size);
  isolation: isolate;
}

.front-background,
.front-overlay,
.front-pattern,
.back-decoration {
  position: absolute;
  inset: 0;
}

.front-background {
  z-index: -4;
  background-color:
    var(--card-primary);
  background-position:
    var(--card-background-position);
  background-size: cover;
}

.background-preloader {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.front-overlay {
  z-index: -3;
  opacity: var(--card-overlay);
  background:
    linear-gradient(
      105deg,
      rgb(5 18 38 / 100%)
        0%,
      var(--card-primary)
        54%,
      rgb(5 18 38 / 26%)
        100%
    );
}

.front-pattern {
  z-index: -2;
  background:
    radial-gradient(
      circle at 82% 16%,
      rgb(56 189 248 / 18%),
      transparent 28%
    ),
    linear-gradient(
      120deg,
      transparent 62%,
      rgb(255 255 255 / 7%)
        62.2%,
      transparent 62.8%
    );
}

.front-content {
  display: flex;
  height: 100%;
  flex-direction: column;
  padding:
    clamp(1rem, 3.5vw, 1.45rem);
}

.brand-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.brand-lockup {
  display: flex;
  min-width: 0;
  max-width: 72%;
  align-items: center;
  gap: 0.7rem;
}

.institution-logo,
.back-logo {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 2px solid
    rgb(255 255 255 / 82%);
  border-radius: 9999px;
  background: rgb(255 255 255 / 94%);
  color: var(--card-primary);
  font-weight: 900;
}

.institution-logo {
  width: 3.15rem;
  height: 3.15rem;
  font-size: 0.58rem;
  box-shadow:
    0 8px 18px
      rgb(0 0 0 / 18%);
}

.back-logo {
  width:
    var(
      --card-back-logo-size,
      44px
    );
  height:
    var(
      --card-back-logo-size,
      44px
    );
  font-size: 0.46rem;
}

.institution-logo img,
.back-logo img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.brand-name {
  margin: 0;
  font-size: clamp(
    0.64rem,
    2.3vw,
    0.92rem
  );
  font-weight: 900;
  line-height: 1.08;
  letter-spacing: 0.045em;
}

.brand-tagline {
  margin: 0.22rem 0 0;
  color: var(--card-muted);
  font-size: clamp(
    0.42rem,
    1.45vw,
    0.58rem
  );
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.card-type {
  text-align: right;
}

.card-type span {
  display: block;
  color: var(--card-accent);
  font-size: clamp(
    0.42rem,
    1.5vw,
    0.58rem
  );
  font-weight: 900;
  letter-spacing: 0.22em;
}

.card-type strong {
  display: block;
  margin-top: 0.14rem;
  font-size: clamp(
    0.62rem,
    2.15vw,
    0.86rem
  );
  line-height: 1;
  letter-spacing: 0.06em;
}

.identity-area {
  display: grid;
  grid-template-columns:
    minmax(4.5rem, 24%)
    minmax(0, 1fr);
  flex: 1;
  gap: clamp(
    0.9rem,
    3vw,
    1.35rem
  );
  align-items: center;
  padding-top: 0.7rem;
}

.student-photo {
  display: flex;
  width: 100%;
  aspect-ratio: 3 / 4;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 3px solid
    var(--card-photo-border);
  background:
    linear-gradient(
      145deg,
      #E2E8F0,
      #FFFFFF
    );
  color: var(--card-primary);
  font-size: clamp(
    1.1rem,
    4vw,
    1.8rem
  );
  font-weight: 900;
  box-shadow:
    0 12px 28px
      rgb(0 0 0 / 28%);
}

.photo-rounded
  .student-photo {
  border-radius: 1rem;
}

.photo-square
  .student-photo {
  border-radius: 0.25rem;
}

.photo-circle
  .student-photo {
  aspect-ratio: 1;
  border-radius: 9999px;
}

.student-photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.identity-copy {
  min-width: 0;
  max-height: 100%;
}

.brand-name,
.identity-name,
.identity-program {
  overflow-wrap: anywhere;
}

.identity-label {
  margin: 0;
  color: var(--card-accent);
  font-size: clamp(
    0.44rem,
    1.5vw,
    0.6rem
  );
  font-weight: 900;
  letter-spacing: 0.17em;
}

.identity-name {
  margin: 0.32rem 0 0;
  font-size: clamp(
    0.96rem,
    3.25vw,
    1.45rem
  );
  font-weight: 900;
  line-height: 1.06;
  text-transform: uppercase;
}

.identity-program {
  margin: 0.48rem 0 0;
  color: var(--card-muted);
  font-size: clamp(
    0.58rem,
    2vw,
    0.8rem
  );
  font-weight: 800;
  line-height: 1.2;
  text-transform: uppercase;
}

.identity-meta {
  display: grid;
  grid-template-columns:
    repeat(2, minmax(0, 1fr));
  gap: 0.7rem;
  margin-top: 0.8rem;
}

.identity-meta span {
  display: block;
  color: var(--card-muted);
  font-size: clamp(
    0.4rem,
    1.3vw,
    0.52rem
  );
  font-weight: 800;
  letter-spacing: 0.11em;
}

.identity-meta strong {
  display: block;
  margin-top: 0.12rem;
  font-family:
    "Courier New",
    monospace;
  font-size: clamp(
    0.58rem,
    2vw,
    0.8rem
  );
  font-weight: 900;
  letter-spacing: 0.035em;
}

.front-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.7rem;
  padding-top: 0.55rem;
  border-top: 1px solid
    rgb(255 255 255 / 22%);
  color: var(--card-muted);
  font-size: clamp(
    0.45rem,
    1.6vw,
    0.62rem
  );
  font-weight: 900;
  letter-spacing: 0.12em;
}

.front-status {
  border-radius: 9999px;
  padding: 0.22rem 0.55rem;
  font-size: clamp(
    0.4rem,
    1.35vw,
    0.52rem
  );
  font-weight: 900;
  letter-spacing: 0.08em;
}

.status-active {
  background: #DCFCE7;
  color: #166534;
}

.status-suspended {
  background: #FEF3C7;
  color: #92400E;
}

.status-expired {
  background: #FEE2E2;
  color: #991B1B;
}

/* FRONT LAYOUT OPTIONS */
.layout-split
  .front-overlay {
  opacity: 1;
  background:
    linear-gradient(
      90deg,
      var(--card-primary)
        0%,
      var(--card-primary)
        59%,
      rgb(7 26 51 / 48%)
        59.5%,
      rgb(7 26 51 / 18%)
        100%
    );
}

.layout-split
  .identity-area {
  max-width: 72%;
}

.layout-minimal {
  color: var(--card-primary);
  background: var(--card-surface);
}

.layout-minimal
  .front-background {
  opacity: 0.1;
}

.layout-minimal
  .front-overlay {
  opacity: 1;
  background:
    linear-gradient(
      90deg,
      rgb(255 255 255 / 98%)
        0%,
      rgb(255 255 255 / 94%)
        66%,
      rgb(255 255 255 / 70%)
        100%
    );
}

.layout-minimal
  .brand-name,
.layout-minimal
  .identity-name,
.layout-minimal
  .identity-meta strong,
.layout-minimal
  .card-type strong {
  color: var(--card-primary);
}

.layout-minimal
  .brand-tagline,
.layout-minimal
  .identity-program,
.layout-minimal
  .identity-meta span,
.layout-minimal
  .front-footer {
  color: #475569;
}

.layout-minimal
  .front-footer {
  border-color: #CBD5E1;
}

.layout-glass
  .identity-area {
  align-items: stretch;
}

.layout-glass
  .identity-copy {
  align-self: center;
  border: 1px solid
    rgb(255 255 255 / 28%);
  border-radius: 1rem;
  background:
    rgb(7 26 51 / 72%);
  padding: 0.9rem;
  box-shadow:
    0 16px 30px
      rgb(0 0 0 / 18%);
}

.layout-diagonal
  .front-pattern {
  background:
    linear-gradient(
      118deg,
      transparent 0%,
      transparent 56%,
      rgb(255 255 255 / 10%)
        56.3%,
      rgb(255 255 255 / 4%)
        76%,
      transparent 76.3%
    ),
    radial-gradient(
      circle at 88% 18%,
      rgb(255 255 255 / 14%),
      transparent 24%
    );
}

.layout-diagonal
  .student-photo {
  transform: rotate(-2deg);
}

.layout-portrait
  .identity-area {
  grid-template-columns:
    minmax(0, 1fr)
    minmax(7rem, 30%);
}

.layout-portrait
  .student-photo {
  grid-column: 2;
  grid-row: 1;
}

.layout-portrait
  .identity-copy {
  grid-column: 1;
  grid-row: 1;
}

.layout-portrait
  .identity-name {
  font-size: clamp(
    1rem,
    3.5vw,
    1.55rem
  );
}

/* BACK — the original color treatments, with a single barcode-first layout. */
.library-card-back {
  container-type: inline-size;
  background: var(--card-primary);
  color: #fff;
}
.back-light { background: #fff; color: #13243a; }
.back-gradient { background: linear-gradient(135deg, var(--card-primary), var(--card-secondary)); }
.back-content {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 4% 5%;
  gap: 2cqw;
  min-height: 0;
}
.back-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 3cqw;
  min-height: 8cqw;
  flex: 0 0 auto;
  padding-bottom: 1.5cqw;
  border-bottom: 1px solid currentColor;
}
.back-header h2 {
  margin: 0;
  font-size: 3.5cqw;
  line-height: 1.15;
  font-weight: 700;
  letter-spacing: .01em;
}
.back-content .back-logo {
  width: var(--card-back-logo-relative-size);
  height: var(--card-back-logo-relative-size);
  max-width: 15cqw;
  max-height: 15cqw;
  font-size: 1.15cqw;
  border: 0;
  border-radius: 50%;
}
.barcode-panel {
  flex: 1 1 0;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: 1.4cqw 3cqw;
  border-radius: 1cqw;
  background: #fff;
  color: #000;
  overflow: hidden;
  border: 1px solid #d4dbe1;
}
.barcode-svg {
  display: block;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}
.barcode-invalid { display: none; }
.barcode-error { color: #991b1b; font-size: 2.6cqw; text-align: center; }
.signature-block {
  flex: 0 0 auto;
  align-self: center;
  width: 55%;
  padding-top: 3cqw;
  text-align: center;
  font-size: 2cqw;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.signature-line { display: block; margin-bottom: .8cqw; border-top: 1px solid currentColor; }
.signature-block span:last-child { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.back-footer {
  flex: 0 0 auto;
  text-align: center;
  font-size: 1.85cqw;
  line-height: 1.25;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}

@media (min-width: 1240px) {
  .library-card-pair {
    grid-template-columns:
      minmax(0, 1fr)
      minmax(0, 1fr);
    align-items: start;
  }

  .designer-preview,
  .single-side-preview {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 520px) {
  .brand-tagline {
    display: none;
  }

}
</style>
