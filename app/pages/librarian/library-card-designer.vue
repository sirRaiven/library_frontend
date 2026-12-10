<script setup lang="ts">
import { localLibraryReport, type LibrarianExportChoice } from "~/utils/librarian-export-choices";

import { userFacingErrorMessage } from "~/utils/user-facing-error";
import {
  DEFAULT_LIBRARY_CARD_DESIGN,
  LIBRARY_CARD_PRESET_CATEGORIES,
  LIBRARY_CARD_PRESETS,
  cloneLibraryCardDesign,
  normalizeLibraryCardDesign,
  type LibraryCardDesign,
  type LibraryCardPreset,
  type LibraryCardPresetCategory,
} from "~/composables/useLibraryCardDesign";
import type {
  MembershipRecord,
  StudentMember,
} from "~/composables/useLibraryMembers";
import StudentLibraryCard from "~/components/librarian/StudentLibraryCard.vue";

definePageMeta({
  layout: "librarian",
  title: "Library Card Designer",
});

const cardDesign =
  useLibraryCardDesign();
const auth = useAuth();
const toast = useToast();

const backgroundInput =
  ref<HTMLInputElement | null>(null);
const logoInput =
  ref<HTMLInputElement | null>(null);
const backLogoInput =
  ref<HTMLInputElement | null>(null);
const importInput =
  ref<HTMLInputElement | null>(null);

const draft = reactive<LibraryCardDesign>(
  cloneLibraryCardDesign(
    DEFAULT_LIBRARY_CARD_DESIGN,
  ),
);

const loading = ref(true);
const uploadingBackground =
  ref(false);
const uploadingLogo = ref(false);
const uploadingBackLogo =
  ref(false);
const importing = ref(false);
const presetCategory =
  ref<"All" | LibraryCardPresetCategory>(
    "All",
  );

const saveState = ref<
  "idle" | "saving" | "saved" | "error"
>("idle");
const savedAt = ref<Date | null>(null);

const previewStudent =
  {
    documentId: "preview-student",
    studentNo: "23-00123",
    libraryCardNo: "LC2026-0123",
    barcode: "LC2026-0123",
    firstName: "John",
    middleName: "B",
    lastName: "Doe",
    suffix: "",
    fullName:
      "Doe, John B.",
    sex: "Male",
    educationalLevel:
      "College",
    course:
      "BS - INFORMATION TECHNOLOGY",
    yearLevel: 2,
    section: "A",
    email:
      "john.doe@student.sncbt.edu.ph",
    contactNo: "0912 345 6789",
    address:
      "City of San Fernando, Pampanga",
    photoUrl: null,
    libraryCardStatus:
      "Released",
    libraryCardReleaseDate:
      "2026-06-15",
    status: "Active",
    membership: null,
  } as StudentMember & {
    address: string;
  };

const previewMembership:
  MembershipRecord = {
    documentId:
      "preview-membership",
    membershipNo:
      "MEM-2026-000001",
    academicYear: "2026-2027",
    semester: "First Semester",
    issuedDate: "2026-06-15",
    expiryDate: "2026-10-31",
    status: "Active",
    storedStatus: "Active",
    renewalType: "Renewal",
    enrollmentVerified: true,
    enrollmentReference:
      "Enrollment Copy",
    verifiedBy: "Librarian",
    verifiedAt:
      "2026-06-15T08:00:00.000Z",
    remarks: null,
  };

const layoutItems = [
  {
    label:
      "Cinematic Building",
    value: "cinematic",
  },
  {
    label: "Split Layout",
    value: "split",
  },
  {
    label: "Minimal Academic",
    value: "minimal",
  },
  {
    label: "Glass Panel",
    value: "glass",
  },
  {
    label: "Diagonal Modern",
    value: "diagonal",
  },
  {
    label: "Portrait Focus",
    value: "portrait",
  },
];

const backStyleItems = [
  {
    label: "Navy",
    value: "navy",
  },
  {
    label: "Light",
    value: "light",
  },
  {
    label: "Gradient",
    value: "gradient",
  },
];

const backgroundModeItems = [
  {
    label: "Institution Image",
    value: "image",
  },
  {
    label: "Color Gradient",
    value: "gradient",
  },
  {
    label: "Solid Color",
    value: "solid",
  },
];

const photoShapeItems = [
  {
    label: "Rounded",
    value: "rounded",
  },
  {
    label: "Square",
    value: "square",
  },
  {
    label: "Circle",
    value: "circle",
  },
];


const imagePositionItems = [
  {
    label: "Center",
    value: "50% 50%",
  },
  {
    label: "Upper Center",
    value: "50% 35%",
  },
  {
    label: "Lower Center",
    value: "50% 65%",
  },
  {
    label: "Top",
    value: "50% 0%",
  },
  {
    label: "Bottom",
    value: "50% 100%",
  },
  {
    label: "Left",
    value: "0% 50%",
  },
  {
    label: "Right",
    value: "100% 50%",
  },
  {
    label: "Top Left",
    value: "0% 0%",
  },
  {
    label: "Top Right",
    value: "100% 0%",
  },
  {
    label: "Bottom Left",
    value: "0% 100%",
  },
  {
    label: "Bottom Right",
    value: "100% 100%",
  },
  {
    label: "Custom Position",
    value: "custom",
    disabled: true,
  },
];

function positionTokenToPercent(
  token: string | undefined,
  axis: "x" | "y",
): number {
  const normalized =
    token?.trim().toLowerCase() ??
    "";

  if (
    normalized.endsWith("%")
  ) {
    const numberValue =
      Number.parseFloat(
        normalized,
      );

    if (
      Number.isFinite(
        numberValue,
      )
    ) {
      return Math.min(
        Math.max(
          numberValue,
          0,
        ),
        100,
      );
    }
  }

  if (
    normalized === "left" ||
    normalized === "top"
  ) {
    return 0;
  }

  if (
    normalized === "right" ||
    normalized === "bottom"
  ) {
    return 100;
  }

  if (
    normalized === "center"
  ) {
    return 50;
  }

  return axis === "x"
    ? 50
    : 45;
}

function parseImagePosition(
  value: string,
): {
  x: number;
  y: number;
} {
  const tokens =
    value
      .trim()
      .split(/\s+/)
      .filter(Boolean);

  if (tokens.length === 0) {
    return {
      x: 50,
      y: 45,
    };
  }

  if (tokens.length === 1) {
    const token =
      tokens[0];

    if (
      token === "top" ||
      token === "bottom"
    ) {
      return {
        x: 50,
        y:
          positionTokenToPercent(
            token,
            "y",
          ),
      };
    }

    return {
      x:
        positionTokenToPercent(
          token,
          "x",
        ),
      y: 50,
    };
  }

  return {
    x:
      positionTokenToPercent(
        tokens[0],
        "x",
      ),
    y:
      positionTokenToPercent(
        tokens[1],
        "y",
      ),
  };
}

const imagePositionPreset =
  computed({
    get() {
      const exactMatch =
        imagePositionItems.find(
          (item) =>
            item.value !==
              "custom" &&
            item.value ===
              draft.backgroundPosition,
        );

      return exactMatch?.value ??
        "custom";
    },
    set(value: string) {
      if (
        value !== "custom"
      ) {
        draft.backgroundPosition =
          value;
      }
    },
  });

const imagePositionX =
  computed({
    get() {
      return parseImagePosition(
        draft.backgroundPosition,
      ).x;
    },
    set(value: number) {
      const position =
        parseImagePosition(
          draft.backgroundPosition,
        );

      draft.backgroundPosition =
        `${Math.round(value)}% ${Math.round(position.y)}%`;
    },
  });

const imagePositionY =
  computed({
    get() {
      return parseImagePosition(
        draft.backgroundPosition,
      ).y;
    },
    set(value: number) {
      const position =
        parseImagePosition(
          draft.backgroundPosition,
        );

      draft.backgroundPosition =
        `${Math.round(position.x)}% ${Math.round(value)}%`;
    },
  });

type ColorFieldKey =
  | "primaryColor"
  | "secondaryColor"
  | "accentColor"
  | "surfaceColor"
  | "textColor"
  | "mutedTextColor"
  | "photoBorderColor";

type VisibilityFieldKey =
  | "showPhoto"
  | "showStudentNumber"
  | "showCourse"
  | "showCardNumber"
  | "showMembershipStatus";

const colorFields: Array<{
  key: ColorFieldKey;
  label: string;
}> = [
  {
    key: "primaryColor",
    label: "Primary Navy",
  },
  {
    key: "secondaryColor",
    label: "Secondary",
  },
  {
    key: "accentColor",
    label: "Accent",
  },
  {
    key: "surfaceColor",
    label: "Surface",
  },
  {
    key: "textColor",
    label: "Main Text",
  },
  {
    key: "mutedTextColor",
    label: "Muted Text",
  },
  {
    key: "photoBorderColor",
    label: "Photo Border",
  },
];

const visibilityFields: Array<{
  key: VisibilityFieldKey;
  label: string;
  description: string;
}> = [
  {
    key: "showPhoto",
    label: "Student Photo",
    description:
      "Show the student photo on the front.",
  },
  {
    key: "showStudentNumber",
    label: "Student Number",
    description:
      "Display the student number on the front.",
  },
  {
    key: "showCourse",
    label: "Course / Program",
    description:
      "Display the registered academic program.",
  },
  {
    key: "showCardNumber",
    label: "Library Card Number",
    description:
      "Display the permanent library-card number.",
  },
  {
    key: "showMembershipStatus",
    label: "Membership Status",
    description:
      "Optional visual status on the front. Disabled by default because renewal is checked electronically.",
  },

];

const saving = cardDesign.saving;
const sections = [
  { key: "presets", label: "Presets" },
  { key: "identity", label: "Content" },
  { key: "layout", label: "Layout" },
  { key: "colors", label: "Colors" },
  { key: "back", label: "Back" },
] as const;
type EditorSection = typeof sections[number]["key"];
const editorSection = ref<EditorSection>("presets");
const returnNotice = computed({
  get: () => draft.backFooterText === "If found, please return this card to SNCBT Library. This card is non-transferable."
    ? "If found, please return to SNCBT Library. Non-transferable." : draft.backFooterText,
  set: (value: string) => { draft.backFooterText = value; },
});
const previewSides = ["front", "back", "both"] as const;
const previewSide = ref<typeof previewSides[number]>("front");
const previewPercent = ref(100);
const previewMaxWidth = computed(() => `${560 * previewPercent.value / 100}px`);
const loadError = ref("");
const presetSearch = ref("");
const busy = computed(() => loading.value || saving.value || importing.value || uploadingBackground.value || uploadingLogo.value || uploadingBackLogo.value);
const canEdit = computed(() => !busy.value && !loadError.value);
const selectedPresetKey = computed(() => LIBRARY_CARD_PRESETS.find(preset =>
  JSON.stringify(normalizeLibraryCardDesign(preset.design)) === JSON.stringify(normalizeLibraryCardDesign(draft)))?.key);
const colorErrors = computed(() => colorFields.filter(field => !/^#[0-9a-f]{6}$/i.test(draft[field.key])).map(field => field.label));
const validDesign = computed(() => draft.designName.trim().length > 0 && draft.institutionName.trim().length > 0 && draft.cardTitle.trim().length > 0 && !colorErrors.value.length && draft.librarianLabel.length <= 48 && draft.backFooterText.length <= 120);
function goToRegion(id: string) {
  const region = document.getElementById(id);
  region?.focus({ preventScroll: true });
  region?.scrollIntoView({ block: "start" });
}
function selectSection(section: EditorSection) {
  editorSection.value = section;
  if (section === "back") previewSide.value = "back";
  else if (section !== "colors") previewSide.value = "front";
}
function confirmReplace(): boolean {
  return !hasUnsavedChanges.value || window.confirm("Replace your unsaved design changes?");
}
function validateImage(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024 || file.size === 0) {
    throw new Error("Choose a JPG, PNG or WebP image up to 10 MB.");
  }
}
function restoreSaved() {
  if (!canEdit.value || !confirmReplace()) return;
  replaceDraft(cardDesign.design.value);
  saveState.value = "idle";
}


const filteredPresets = computed(() =>
  LIBRARY_CARD_PRESETS.filter(item =>
    (presetCategory.value === "All" || item.category === presetCategory.value) &&
    `${item.name} ${item.category}`.toLowerCase().includes(presetSearch.value.trim().toLowerCase())),
);

const hasUnsavedChanges = computed(
  () =>
    JSON.stringify(
      normalizeLibraryCardDesign(
        draft,
      ),
    ) !==
    JSON.stringify(
      cardDesign.design.value,
    ),
);

const saveButtonLabel = computed(() => {
  return saving.value ? "Saving…" : "Save & activate";
});

const saveStatusText = computed(() => {
  if (loading.value) return "Loading saved design…";
  if (loadError.value) return "Saved design could not be loaded.";
  if (saveState.value === "saving") {
    return "Saving the active card design…";
  }

  if (saveState.value === "error") {
    return "The design could not be saved. Review the error message and try again.";
  }

  if (
    !hasUnsavedChanges.value && saveState.value === "saved" &&
    savedAt.value
  ) {
    return `Saved at ${new Intl.DateTimeFormat(
      "en-PH",
      {
        hour: "numeric",
        minute: "2-digit",
      },
    ).format(savedAt.value)}.`;
  }

  return hasUnsavedChanges.value
    ? "You have unsaved design changes."
    : "The preview matches the active saved design.";
});

function chooseBackgroundImage() {
  backgroundInput.value?.click();
}

function chooseLogoImage() {
  logoInput.value?.click();
}

function chooseBackLogoImage() {
  backLogoInput.value?.click();
}

function useFrontLogoOnBack() {
  draft.backLogoUrl =
    draft.logoUrl;
  draft.showBackLogo = true;
  saveState.value = "idle";

  toast.add({
    title:
      "Front logo copied",
    description:
      "The institution logo is now also used on the back of the card.",
    color: "info",
    icon: "i-lucide-copy",
  });
}

function chooseImportFile() {
  importInput.value?.click();
}

function colorValue(
  key: ColorFieldKey,
): string {
  return draft[key];
}

function setColorValue(
  key: ColorFieldKey,
  value: unknown,
) {
  draft[key] = String(value ?? "");
}

function onNativeColorInput(
  key: ColorFieldKey,
  event: Event,
) {
  const input =
    event.target as HTMLInputElement;

  setColorValue(
    key,
    input.value,
  );
}

function visibilityValue(
  key: VisibilityFieldKey,
): boolean {
  return draft[key];
}

function setVisibilityValue(
  key: VisibilityFieldKey,
  value: unknown,
) {
  draft[key] = Boolean(value);
}

function replaceDraft(
  value: LibraryCardDesign,
) {
  Object.assign(
    draft,
    cloneLibraryCardDesign(value),
  );
}

function applyPreset(
  selectedPreset:
    LibraryCardPreset,
) {
  if (!canEdit.value || selectedPresetKey.value === selectedPreset.key || !confirmReplace()) return;
  replaceDraft(
    cloneLibraryCardDesign(
      selectedPreset.design,
    ),
  );

  saveState.value = "idle";

  toast.add({
    title:
      `${selectedPreset.name} applied`,
    description:
      "Review the live preview, then save and activate the design.",
    color: "info",
    icon: "i-lucide-palette",
  });
}

function presetPreviewStyle(
  selectedPreset:
    LibraryCardPreset,
) {
  const design =
    selectedPreset.design;

  if (
    design.backgroundMode === "image"
  ) {
    return {
      backgroundImage:
        `linear-gradient(110deg, ${design.primaryColor}E8, ${design.secondaryColor}55), url("${design.backgroundImage}")`,
      backgroundPosition:
        design.backgroundPosition,
      backgroundSize: "cover",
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

async function saveDesign() {
  if (
    !canEdit.value || !validDesign.value ||
    !hasUnsavedChanges.value
  ) {
    return;
  }

  saveState.value = "saving";

  try {
    const saved =
      await cardDesign.saveDesign(
        draft,
      );

    replaceDraft(saved);
    savedAt.value = new Date();
    saveState.value = "saved";

    toast.add({
      title:
        "Design saved and activated",
      description:
        "The design is now used by Student Library Card previews and downloads.",
      color: "success",
      icon: "i-lucide-circle-check",
    });
  } catch (error) {
    saveState.value = "error";

    toast.add({
      title:
        "Unable to save design",
      description:
        auth.getErrorMessage(error),
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  }
}

function resetToDefault() {
  if (!canEdit.value || !confirmReplace()) return;
  replaceDraft(
    cloneLibraryCardDesign(
      DEFAULT_LIBRARY_CARD_DESIGN,
    ),
  );

  saveState.value = "idle";

  toast.add({
    title:
      "Default design restored",
    description:
      "Save and activate it to apply the default design to all Student cards.",
    color: "info",
    icon: "i-lucide-rotate-ccw",
  });
}

function exportDesign() {
  if (!canEdit.value || !validDesign.value) return;
  const content = JSON.stringify(
    normalizeLibraryCardDesign(
      draft,
    ),
    null,
    2,
  );

  const blob = new Blob(
    [content],
    {
      type: "application/json",
    },
  );

  const url =
    URL.createObjectURL(blob);
  const link =
    document.createElement("a");

  link.href = url;
  link.download =
    "sncbt-library-card-design.json";

  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(url);
  }, 1000);
}

async function importDesign(
  event: Event,
) {
  const input =
    event.target as HTMLInputElement;
  const file = input.files?.[0];

  if (!file) {
    return;
  }

  if (!canEdit.value || !confirmReplace()) { input.value = ""; return; }
  importing.value = true;

  try {
    if (file.size > 1024 * 1024 || file.size === 0) throw new Error("Choose a design file smaller than 1 MB.");
    const fileText =
      await file.text();
    const parsed: unknown = JSON.parse(fileText);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Choose a valid library card design file.");
    const data = parsed as Record<string, unknown>;
    const knownKeys = Object.keys(DEFAULT_LIBRARY_CARD_DESIGN) as (keyof LibraryCardDesign)[];
    if (!knownKeys.some(key => Object.prototype.hasOwnProperty.call(data, key))) throw new Error("This file does not contain a library card design.");
    const safe = Object.fromEntries(knownKeys.filter(key => Object.prototype.hasOwnProperty.call(data, key)).map(key => [key, data[key]])) as Partial<LibraryCardDesign>;

    replaceDraft(
      normalizeLibraryCardDesign(
        safe,
      ),
    );

    saveState.value = "idle";

    toast.add({
      title: "Design imported",
      description:
        "The imported design is shown in the preview. Save and activate it when ready.",
      color: "success",
      icon: "i-lucide-file-check-2",
    });
  } catch (error) {
    toast.add({
      title: "Invalid design file",
      description: userFacingErrorMessage(
        error,
        "The design file could not be imported.",
      ),
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    importing.value = false;
    input.value = "";
  }
}

async function uploadBackground(
  event: Event,
) {
  const input =
    event.target as HTMLInputElement;
  const file = input.files?.[0];

  if (!file) {
    return;
  }

  if (!canEdit.value) { input.value = ""; return; }
  uploadingBackground.value = true;

  try {
    validateImage(file);
    const url =
      await cardDesign.uploadAsset(
        file,
      );

    draft.backgroundImage = url;
    draft.backgroundMode = "image";
    saveState.value = "idle";

    toast.add({
      title:
        "Background uploaded",
      description:
        "The uploaded image is displayed in the live preview.",
      color: "success",
      icon: "i-lucide-image",
    });
  } catch (error) {
    toast.add({
      title:
        "Background upload failed",
      description:
        auth.getErrorMessage(error),
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    uploadingBackground.value = false;
    input.value = "";
  }
}

async function uploadLogo(
  event: Event,
) {
  const input =
    event.target as HTMLInputElement;
  const file = input.files?.[0];

  if (!file) {
    return;
  }

  if (!canEdit.value) { input.value = ""; return; }
  uploadingLogo.value = true;

  try {
    validateImage(file);
    const url =
      await cardDesign.uploadAsset(
        file,
      );

    draft.logoUrl = url;
    draft.showLogo = true;
    saveState.value = "idle";

    toast.add({
      title: "Logo uploaded",
      description:
        "The uploaded logo is displayed in the live preview.",
      color: "success",
      icon: "i-lucide-badge-check",
    });
  } catch (error) {
    toast.add({
      title:
        "Logo upload failed",
      description:
        auth.getErrorMessage(error),
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    uploadingLogo.value = false;
    input.value = "";
  }
}


async function uploadBackLogo(
  event: Event,
) {
  const input =
    event.target as HTMLInputElement;
  const file = input.files?.[0];

  if (!file) {
    return;
  }

  if (!canEdit.value) { input.value = ""; return; }
  uploadingBackLogo.value = true;

  try {
    validateImage(file);
    const url =
      await cardDesign.uploadAsset(
        file,
      );

    draft.backLogoUrl = url;
    draft.showBackLogo = true;
    saveState.value = "idle";

    toast.add({
      title:
        "Library logo uploaded",
      description:
        "The uploaded logo is now displayed on the back of the Library Card.",
      color: "success",
      icon: "i-lucide-library",
    });
  } catch (error) {
    toast.add({
      title:
        "Library logo upload failed",
      description:
        auth.getErrorMessage(error),
      color: "error",
      icon:
        "i-lucide-circle-alert",
    });
  } finally {
    uploadingBackLogo.value =
      false;
    input.value = "";
  }
}

function handleSaveShortcut(
  event: KeyboardEvent,
) {
  if (
    (event.ctrlKey ||
      event.metaKey) &&
    event.key.toLowerCase() === "s"
  ) {
    event.preventDefault();
    void saveDesign();
  }
}

onBeforeRouteLeave(() => {
  if (loading.value || loadError.value) return true;
  if (busy.value) return false;
  if (
    !hasUnsavedChanges.value ||
    !import.meta.client
  ) {
    return true;
  }

  return window.confirm(
    "You have unsaved Library Card design changes. Leave this page without saving?",
  );
});

async function loadSavedDesign() {
  loading.value = true;
  loadError.value = "";
  try {
    const current = await cardDesign.loadDesign(true, true);
    replaceDraft(current);
    saveState.value = "saved";
  } catch (error) {
    loadError.value = userFacingErrorMessage(error, "Unable to load the saved card design. Try again.");
  } finally {
    loading.value = false;
  }
}
function handleBeforeUnload(event: BeforeUnloadEvent) {
  if (!loading.value && !loadError.value && (hasUnsavedChanges.value || busy.value)) {
    event.preventDefault();
    event.returnValue = "";
  }
}
onMounted(() => {
  window.addEventListener("keydown", handleSaveShortcut);
  window.addEventListener("beforeunload", handleBeforeUnload);
  void loadSavedDesign();
});

onBeforeUnmount(() => {
  if (import.meta.client) {
    window.removeEventListener("beforeunload", handleBeforeUnload);
    window.removeEventListener(
      "keydown",
      handleSaveShortcut,
    );
  }
});

const reportChoices: LibrarianExportChoice[] = [{
  label: "Library Card Design Summary",
  scope: "Includes the saved card design.",
  load: () => {
    const saved = cardDesign.design.value;
    return localLibraryReport("Library Card Design Summary", ["Item", "Details"], [
      ["Design", saved.designName], ["Card Title", saved.cardTitle],
      ["Institution", saved.institutionName], ["Department", saved.departmentLabel],
      ["Student Photo", saved.showPhoto ? "Shown" : "Hidden"],
      ["Barcode", "Shown"],
    ]);
  },
}];
</script>


<template>
  <UContainer class="sncbt-page-shell sncbt-staff-page card-designer-page">
    <div class="sncbt-staff-content designer-workspace">
      <LibrarianPageHeader :report-choices="reportChoices" :report-disabled="loading || !!loadError"
        eyebrow="Membership & Cards" title="Card Design" icon="i-lucide-palette"
        description="Choose a template, edit the card, and save the design for future printing." />

      <input ref="importInput" type="file" accept="application/json,.json" hidden @change="importDesign" />
      <input ref="logoInput" type="file" accept="image/png,image/jpeg,image/webp" hidden @change="uploadLogo" />
      <input ref="backLogoInput" type="file" accept="image/png,image/jpeg,image/webp" hidden @change="uploadBackLogo" />
      <input ref="backgroundInput" type="file" accept="image/png,image/jpeg,image/webp" hidden @change="uploadBackground" />

      <div v-if="loading" class="designer-grid" aria-busy="true" aria-label="Loading card design">
        <USkeleton class="h-80 w-full" /><USkeleton class="h-96 w-full" />
      </div>
      <div v-else-if="loadError" class="designer-panel p-5" role="alert">
        <h2 class="font-semibold">Could not load the active design</h2>
        <p class="mt-1 text-sm text-muted">{{ loadError }}</p>
        <UButton class="mt-3" label="Try again" icon="i-lucide-refresh-cw" @click="loadSavedDesign" />
      </div>
      <template v-else>
        <div id="design-actions" tabindex="-1" class="designer-toolbar designer-panel" :aria-busy="busy">
          <div class="min-w-0">
            <p class="font-semibold text-highlighted break-words">{{ draft.designName || 'Untitled design' }}</p>
            <p class="text-sm text-muted" role="status" aria-live="polite">{{ saveStatusText }}</p>
          </div>
          <div class="designer-actions">
            <UButton label="Import design" icon="i-lucide-file-up" color="neutral" variant="outline" :disabled="!canEdit" :loading="importing" @click="chooseImportFile" />
            <UButton label="Export design" icon="i-lucide-file-down" color="neutral" variant="outline" :disabled="!canEdit || !validDesign" @click="exportDesign" />
            <UButton label="Reset to default" color="neutral" variant="ghost" :disabled="!canEdit" @click="resetToDefault" />
            <UButton v-if="hasUnsavedChanges" label="Discard changes" color="neutral" variant="ghost" :disabled="!canEdit" @click="restoreSaved" />
            <UButton :label="saveButtonLabel" icon="i-lucide-save" :disabled="!canEdit || !hasUnsavedChanges || !validDesign"
              :loading="saving" aria-keyshortcuts="Control+S Meta+S" @click="saveDesign" />
          </div>
          <p v-if="!validDesign" class="text-sm text-error col-span-full" role="alert">Check the required front text, six-digit hex colors, and back text lengths before saving.</p>
        </div>

        <div class="designer-grid">
          <section class="designer-panel preview-panel" aria-labelledby="preview-heading">
            <header class="preview-header">
              <div><h2 id="preview-heading" tabindex="-1" class="editor-heading">Preview</h2><p class="text-xs text-muted mt-1">Sample student · 85.60 × 53.98 mm</p></div>
              <div class="preview-switcher" role="group" aria-label="Preview side">
                <button v-for="side in previewSides" :key="side" type="button" class="section-button capitalize" :aria-pressed="previewSide === side" @click="previewSide = side">{{ side }}</button>
              </div>
            </header>
            <div class="preview-size-controls">
              <label for="card-designer-preview-size" class="text-sm font-medium">Preview size</label>
              <output for="card-designer-preview-size" class="text-sm tabular-nums text-muted">{{ previewPercent }}%</output>
              <UButton label="Reset" color="neutral" variant="ghost" size="sm" :disabled="previewPercent === 100" @click="previewPercent = 100" />
              <input id="card-designer-preview-size" v-model.number="previewPercent" class="preview-size-slider" type="range" min="50" max="100" step="5" :aria-valuetext="`${previewPercent}% of full preview`" aria-describedby="card-designer-preview-help" />
              <p id="card-designer-preview-help" class="text-xs text-muted">Preview only. Printing size is set separately.</p>
            </div>
            <div class="preview-stage" :style="{ '--designer-preview-max': previewMaxWidth }">
              <StudentLibraryCard :student="previewStudent" :membership="previewMembership" :design="draft" :display-side="previewSide" :show-actions="false" :allow-export="false" preview-mode fit-preview />
            </div>
            <div class="mobile-preview-link"><UButton label="Edit settings" color="neutral" variant="ghost" icon="i-lucide-settings" @click="goToRegion('design-settings')" /></div>
          </section>

          <section id="design-settings" tabindex="-1" class="designer-panel editor-panel" aria-label="Card design settings">
            <div class="section-switcher" role="group" aria-label="Design settings sections">
              <button v-for="section in sections" :key="section.key" type="button" class="section-button"
                :aria-pressed="editorSection === section.key" :disabled="!canEdit" @click="selectSection(section.key)">{{ section.label }}</button>
            </div>
            <fieldset class="editor-fields" :disabled="!canEdit">
              <legend class="sr-only">{{ sections.find(section => section.key === editorSection)?.label }}</legend>
              <template v-if="editorSection === 'presets'">
                <div class="flex items-baseline justify-between gap-2"><h2 class="editor-heading">Templates</h2><span class="text-xs text-muted">{{ filteredPresets.length }} of {{ LIBRARY_CARD_PRESETS.length }}</span></div>
                <UFormField label="Search templates"><UInput v-model="presetSearch" icon="i-lucide-search" placeholder="Template name" class="w-full" /></UFormField>
                <UFormField label="Category"><USelect v-model="presetCategory" :items="LIBRARY_CARD_PRESET_CATEGORIES" class="w-full" /></UFormField>
                <div class="preset-list">
                  <button v-for="selectedPreset in filteredPresets" :key="selectedPreset.key" type="button" class="preset-card"
                    :aria-pressed="selectedPresetKey === selectedPreset.key" @click="applyPreset(selectedPreset)">
                    <span class="preset-preview" :style="presetPreviewStyle(selectedPreset)" aria-hidden="true"><UIcon :name="selectedPreset.icon" class="size-5" /></span>
                    <span class="min-w-0 flex-1"><span class="block text-sm font-medium break-words">{{ selectedPreset.name }}</span><span class="block text-xs text-muted">{{ selectedPreset.category }}</span></span>
                    <UIcon v-if="selectedPresetKey === selectedPreset.key" name="i-lucide-check" class="size-5 shrink-0 text-primary" aria-hidden="true" />
                  </button>
                  <p v-if="!filteredPresets.length" class="text-sm text-muted py-4">No matching templates.</p>
                </div>
              </template>

              <template v-else-if="editorSection === 'identity'">
                <h2 class="editor-heading">Front content</h2>
                <UFormField label="Design name" required><UInput v-model="draft.designName" class="w-full" /></UFormField>
                <UFormField label="Institution name" required><UTextarea v-model="draft.institutionName" :rows="2" class="w-full" /></UFormField>
                <UFormField label="Card title" required><UInput v-model="draft.cardTitle" class="w-full" /></UFormField>
                <UFormField label="Tagline"><UInput v-model="draft.frontTagline" class="w-full" /></UFormField>
                <UFormField label="Department label"><UInput v-model="draft.departmentLabel" class="w-full" /></UFormField>
                <div class="editor-subsection">
                  <USwitch v-model="draft.showLogo" label="Show institution logo" />
                  <div v-if="draft.showLogo" class="space-y-3">
                    <UFormField label="Institution logo URL"><UInput v-model="draft.logoUrl" class="w-full" /></UFormField>
                    <UButton label="Upload institution logo" icon="i-lucide-upload" color="neutral" variant="outline" :loading="uploadingLogo" @click="chooseLogoImage" />
                  </div>
                </div>
                <div class="editor-subsection"><h3 class="font-medium text-sm">Visible information</h3>
                  <USwitch v-for="field in visibilityFields" :key="field.key" :label="field.label" :description="field.description" :model-value="visibilityValue(field.key)" @update:model-value="setVisibilityValue(field.key, $event)" />
                </div>
              </template>

              <template v-else-if="editorSection === 'layout'">
                <h2 class="editor-heading">Front layout</h2>
                <UFormField label="Front layout"><USelect v-model="draft.frontLayout" :items="layoutItems" value-key="value" class="w-full" /></UFormField>
                <UFormField label="Background"><USelect v-model="draft.backgroundMode" :items="backgroundModeItems" value-key="value" class="w-full" /></UFormField>
                <div v-if="draft.backgroundMode === 'image'" class="editor-subsection">
                  <UFormField label="Background image URL"><UInput v-model="draft.backgroundImage" class="w-full" /></UFormField>
                  <UButton label="Upload background" icon="i-lucide-image-up" color="neutral" variant="outline" :loading="uploadingBackground" @click="chooseBackgroundImage" />
                  <UFormField label="Image position"><USelect v-model="imagePositionPreset" :items="imagePositionItems" value-key="value" class="w-full" /></UFormField>
                  <label class="range-field"><span>Horizontal position <output>{{ Math.round(imagePositionX) }}%</output></span><input v-model.number="imagePositionX" type="range" min="0" max="100" step="1" /></label>
                  <label class="range-field"><span>Vertical position <output>{{ Math.round(imagePositionY) }}%</output></span><input v-model.number="imagePositionY" type="range" min="0" max="100" step="1" /></label>
                  <details><summary class="text-sm cursor-pointer font-medium">Custom image position</summary><UFormField class="mt-2" label="Position value" description="Example: 50% 35%"><UInput v-model="draft.backgroundPosition" class="w-full" /></UFormField></details>
                </div>
                <label class="range-field"><span>Overlay strength <output>{{ draft.overlayOpacity }}%</output></span><input v-model.number="draft.overlayOpacity" type="range" min="0" max="100" step="1" /></label>
                <label class="range-field"><span>Card corner radius <output>{{ draft.cornerRadius }}px</output></span><input v-model.number="draft.cornerRadius" type="range" min="0" max="40" step="1" /></label>
                <label class="range-field"><span>Font scale <output>{{ draft.fontScale }}%</output></span><input v-model.number="draft.fontScale" type="range" min="85" max="120" step="1" /></label>
                <UFormField label="Photo shape"><USelect v-model="draft.photoShape" :items="photoShapeItems" value-key="value" class="w-full" /></UFormField>
              </template>

              <template v-else-if="editorSection === 'colors'">
                <h2 class="editor-heading">Colors</h2>
                <div v-for="field in colorFields" :key="field.key" class="color-field">
                  <input type="color" :value="/^#[0-9a-f]{6}$/i.test(colorValue(field.key)) ? colorValue(field.key) : '#000000'" :aria-label="`Choose ${field.label.toLowerCase()} color`" @input="onNativeColorInput(field.key, $event)" />
                  <UFormField :label="field.label" :error="colorErrors.includes(field.label) ? 'Enter a six-digit hex color.' : undefined" class="min-w-0 flex-1"><UInput :model-value="colorValue(field.key)" maxlength="7" placeholder="#123456" class="w-full font-mono" @update:model-value="setColorValue(field.key, $event)" /></UFormField>
                </div>
              </template>

              <template v-else>
                <h2 class="editor-heading">Back of card</h2>
                <UFormField label="Back style"><USelect v-model="draft.backStyle" :items="backStyleItems" value-key="value" class="w-full" /></UFormField>
                <div class="editor-subsection">
                  <USwitch v-model="draft.showBackLogo" label="Show library logo" />
                  <div v-if="draft.showBackLogo" class="space-y-3">
                    <UFormField label="Library logo URL"><UInput v-model="draft.backLogoUrl" class="w-full" /></UFormField>
                    <div class="flex flex-wrap gap-2"><UButton label="Upload logo" icon="i-lucide-upload" color="neutral" variant="outline" :loading="uploadingBackLogo" @click="chooseBackLogoImage" /><UButton label="Use front logo" color="neutral" variant="ghost" @click="useFrontLogoOnBack" /></div>
                    <label class="range-field"><span>Library logo size <output>{{ draft.backLogoSize }}px</output></span><input v-model.number="draft.backLogoSize" type="range" min="32" max="84" step="1" /></label>
                  </div>
                </div>
                <UFormField label="Signature label" description="Leave blank to remove the signature line." :error="draft.librarianLabel.length > 48 ? 'Use 48 characters or fewer.' : undefined"><UInput v-model="draft.librarianLabel" maxlength="48" class="w-full" /></UFormField>
                <UFormField label="Return notice" description="Optional. Leave blank to hide." :error="draft.backFooterText.length > 120 ? 'Use 120 characters or fewer.' : undefined"><UTextarea v-model="returnNotice" :rows="2" maxlength="120" class="w-full" /></UFormField>
                <p class="text-sm text-muted">The barcode and its number are always shown.</p>
              </template>
            </fieldset>
            <div class="editor-footer"><UButton class="mobile-preview-link" label="View preview" color="neutral" variant="ghost" icon="i-lucide-eye" @click="goToRegion('preview-heading')" /><UButton label="Go to save" color="neutral" variant="ghost" icon="i-lucide-arrow-up" @click="goToRegion('design-actions')" /></div>
          </section>

        </div>
      </template>
    </div>
  </UContainer>
</template>

<style scoped>
.designer-workspace { display:grid; gap:1rem; padding-bottom:1.5rem; }
.designer-panel { min-width:0; border:1px solid var(--ui-border); border-radius:.6rem; background:var(--ui-bg); }
.designer-toolbar { display:grid; grid-template-columns:minmax(0,1fr); gap:.75rem; padding:.85rem 1rem; }
.designer-actions { display:flex; flex-wrap:wrap; align-items:center; gap:.4rem; }
.designer-grid { display:grid; grid-template-columns:minmax(0,1fr); gap:1rem; align-items:start; min-width:0; }
.editor-panel { min-width:0; grid-row:2; }
.preview-panel { grid-row:1; min-width:0; }
.section-switcher { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:.2rem; padding:.45rem; border-bottom:1px solid var(--ui-border); }
.section-switcher .section-button { min-width:0; padding:.4rem .1rem; font-size:.75rem; overflow-wrap:anywhere; }
.section-button { min-height:40px; padding:.45rem .65rem; border-radius:.3rem; font-size:.8rem; font-weight:500; color:var(--ui-text-muted); }
.section-button:hover { background:var(--ui-bg-elevated); color:var(--ui-text-highlighted); }
.section-button[aria-pressed="true"] { background:var(--ui-bg-elevated); color:var(--ui-text-highlighted); box-shadow:inset 0 -2px 0 var(--ui-primary); font-weight:600; }
.section-button:disabled { opacity:.55; cursor:not-allowed; }
.section-button:focus-visible,.preset-card:focus-visible,.range-field input:focus-visible,.color-field input:focus-visible,summary:focus-visible { outline:2px solid var(--ui-primary); outline-offset:2px; }
.editor-fields { min-width:0; display:grid; gap:1rem; padding:1rem; }
.editor-heading { font-size:1rem; font-weight:600; color:var(--ui-text-highlighted); }
.editor-subsection { display:grid; gap:.8rem; border-top:1px solid var(--ui-border); padding-top:.9rem; }
.preset-list { display:grid; gap:.2rem; }
.preset-card { display:flex; align-items:center; min-height:62px; width:100%; gap:.65rem; padding:.5rem; border:1px solid transparent; border-radius:.35rem; text-align:left; color:var(--ui-text); }
.preset-card:hover { background:var(--ui-bg-elevated); }
.preset-card[aria-pressed="true"] { border-color:var(--ui-primary); background:var(--ui-bg-elevated); }
.preset-preview { width:4.5rem; aspect-ratio:1.586; border-radius:.3rem; display:flex; align-items:center; justify-content:center; flex-shrink:0; color:white; }
.preview-header { display:flex; flex-wrap:wrap; gap:.75rem; align-items:center; justify-content:space-between; border-bottom:1px solid var(--ui-border); padding:.8rem 1rem; }
.preview-switcher { display:flex; gap:.2rem; }
.preview-stage { background:var(--ui-bg-muted); padding:clamp(.6rem,2vw,1.5rem); }
.preview-stage :deep(.card-preview-viewport) { max-width:var(--designer-preview-max, 560px); }
.preview-size-controls { display:grid; grid-template-columns:minmax(0,1fr) auto auto; align-items:center; gap:.25rem .75rem; padding:.5rem 1rem; border-bottom:1px solid var(--ui-border); }
.preview-size-slider { grid-column:1/-1; width:100%; min-height:2.75rem; accent-color:var(--ui-primary); }
.preview-size-controls p { grid-column:1/-1; }
.range-field { display:grid; gap:.4rem; font-size:.875rem; font-weight:500; }
.range-field span { display:flex; justify-content:space-between; gap:.5rem; }
.range-field output { color:var(--ui-text-muted); font-variant-numeric:tabular-nums; }
.range-field input { width:100%; min-height:44px; accent-color:var(--ui-primary); }
.editor-footer,.mobile-preview-link { padding:.5rem .75rem; }
.editor-footer { display:flex; justify-content:space-between; flex-wrap:wrap; border-top:1px solid var(--ui-border); }
.editor-footer .mobile-preview-link { padding:.25rem .5rem; }
.color-field { display:flex; align-items:end; gap:.75rem; }
.color-field input[type="color"] { width:44px; height:44px; flex-shrink:0; cursor:pointer; background:transparent; }
/* Use the available workspace, not the full window width (the portal sidebar remains visible). */
.card-designer-page { container-type:inline-size; }
@container (min-width: 860px) {
  .designer-grid { grid-template-columns:minmax(310px, 360px) minmax(0,1fr); }
  .editor-panel { grid-row:1; grid-column:1; }
  .preview-panel { grid-row:1; grid-column:2; position:sticky; top:1rem; }
  .mobile-preview-link { display:none; }

}
@container (min-width: 1200px) {
  .designer-toolbar { grid-template-columns:minmax(0,1fr) auto; align-items:center; }
}
@media (max-width: 640px) {
  .section-button { min-height:44px; }
  .designer-actions :deep(button) { min-height:44px; }
  .designer-actions { gap:.35rem; }
  .designer-workspace { padding-bottom:1rem; }
}
</style>
