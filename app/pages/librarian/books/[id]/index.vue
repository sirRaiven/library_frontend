<script setup lang="ts">
import AddBookCopiesDialog from "~/components/librarian/AddBookCopiesDialog.vue";
import CopyConditionDialog from "~/components/librarian/CopyConditionDialog.vue";
import CatalogArchiveDialog from "~/components/librarian/CatalogArchiveDialog.vue";
import { localLibraryReport, type LibrarianExportChoice } from "~/utils/librarian-export-choices";
import LibraryBookCover from "~/components/shared/LibraryBookCover.vue";
import { bookCoverTheme } from "~/utils/book-cover-theme";
import BarcodeCard from "~/components/librarian/BarcodeCard.vue";
import { useAuth } from "~/composables/useAuth";
import { useBarcodePrintQueue } from "~/composables/useBarcodePrintQueue";

definePageMeta({
  layout: "librarian",
  title: "Book Record",
});

type CopyStatus =
  | "Available"
  | "Borrowed"
  | "Reserved"
  | "Damaged"
  | "Lost"
  | "Archived";

interface BookCopy {
  id?: number;
  documentId?: string;
  accession_number?: string | null;
  control_number: string;
  inventory_date?: number | null;
  price?: number | null;
  shelf_location?: string | null;
  copy_status: CopyStatus;
  condition?: string | null;
  remarks?: string | null;
  selected: boolean;
}

interface BookRecord {
  id?: number;
  documentId?: string;
  title: string;
  author: string;
  isbn?: string | null;
  classification_number?: string | null;
  author_number?: string | null;
  call_number?: string | null;
  subject?: string | null;
  publisher?: string | null;
  edition?: string | null;
  copyright_year?: number | null;
  description?: string | null;
  record_status?: "Active" | "Archived";
  createdAt?: string;
  updatedAt?: string;
  book_copies?:
    | Omit<BookCopy, "selected">[]
    | { data?: Omit<BookCopy, "selected">[] };
}

interface BookResponse {
  data: BookRecord;
}

const route = useRoute();
const auth = useAuth();
const toast = useToast();
const printQueue = useBarcodePrintQueue();

const isLoading = ref(true);
const loadError = ref("");
const book = ref<BookRecord | null>(null);
const copies = ref<BookCopy[]>([]);
const copySearch = ref("");
const statusFilter = ref("All Statuses");
const addCopiesOpen = ref(false);
const conditionOpen = ref(false);
const conditionTarget = ref<{ documentId: string; label: string; copy_status: string; condition?: string | null } | null>(null);
function openCondition(copy: BookCopy) {
  if (!copy.documentId) return;
  conditionTarget.value = { documentId: copy.documentId, label: copy.accession_number || copy.control_number, copy_status: copy.copy_status, condition: copy.condition };
  conditionOpen.value = true;
}
const archiveOpen = ref(false);
const archiveTarget = ref<{ domain: "books" | "book-copies"; documentId: string; title: string; subtitle?: string } | null>(null);
function openBookArchive() {
  const saved = book.value;
  if (!saved?.documentId) return;
  archiveTarget.value = { domain: "books", documentId: saved.documentId, title: saved.title, subtitle: saved.author };
  archiveOpen.value = true;
}
function openCopyArchive(copy: BookCopy) {
  if (!copy.documentId) return;
  archiveTarget.value = { domain: "book-copies", documentId: copy.documentId, title: book.value?.title || "Physical copy", subtitle: copy.accession_number || copy.control_number };
  archiveOpen.value = true;
}
async function afterArchive(target: { domain: "books" | "book-copies"; documentId: string }) {
  if (target.domain === "books") { await navigateTo("/librarian/books", { replace: true }); return; }
  copies.value = copies.value.filter(copy => copy.documentId !== target.documentId);
  await loadBook();
}

const bookIdentifier = computed(() => {
  const value = route.params.id;
  return Array.isArray(value) ? value[0] ?? "" : String(value ?? "");
});

const statusItems = [
  "All Statuses",
  "Available",
  "Borrowed",
  "Reserved",
  "Damaged",
  "Lost",
 ];

const selectedCopies = computed(() =>
  copies.value.filter((copy) => copy.selected),
);

const filteredCopies = computed(() => {
  const keyword = copySearch.value.trim().toLocaleLowerCase("en");

  return copies.value.filter((copy) => {
    const matchesStatus =
      statusFilter.value === "All Statuses" ||
      copy.copy_status === statusFilter.value;

    if (!matchesStatus) {
      return false;
    }

    if (!keyword) {
      return true;
    }

    return [
      copy.accession_number,
      copy.control_number,
      copy.shelf_location,
      copy.copy_status,
      copy.condition,
    ].some((value) =>
      String(value ?? "")
        .toLocaleLowerCase("en")
        .includes(keyword),
    );
  });
});

const totalCopies = computed(() => copies.value.length);
const availableCopies = computed(
  () =>
    copies.value.filter((copy) => copy.copy_status === "Available" && ["New", "Good", "Fair"].includes(copy.condition ?? ""))
      .length,
);
const borrowedCopies = computed(
  () =>
    copies.value.filter((copy) => copy.copy_status === "Borrowed")
      .length,
);
const attentionCopies = computed(
  () =>
    copies.value.filter(
      (copy) =>
        copy.copy_status === "Damaged" || copy.copy_status === "Lost",
    ).length,
);

const allFilteredSelected = computed(
  () =>
    filteredCopies.value.length > 0 &&
    filteredCopies.value.every((copy) => copy.selected),
);

const editRoute = computed(() =>
  bookIdentifier.value
    ? `/librarian/books/${bookIdentifier.value}/edit`
    : "/librarian/books",
);

const coverTheme = computed(() => bookCoverTheme(book.value?.classification_number, book.value?.call_number, book.value?.subject));
const canAddCopies = computed(() => Boolean(book.value?.documentId && book.value.record_status === "Active"));
const reservedCopies = computed(() => copies.value.filter(copy => copy.copy_status === "Reserved").length);

const recordActionItems = computed(() => [
  [
    {
      label: "Edit book",
      icon: "i-lucide-pencil",
      onSelect() {
        void navigateTo(editRoute.value);
      },
    },
    {
      label: "Register another book",
      icon: "i-lucide-book-plus",
      onSelect() { void navigateTo("/librarian/books/register"); },
    },
    {
      label: "Print all labels",
      icon: "i-lucide-printer",
      disabled: copies.value.length === 0 || book.value?.record_status === "Archived",
      onSelect() {
        queueLabels(copies.value);
      },
    },
  ],
  [
    book.value?.record_status === "Archived" ? {
      label: "View archive", icon: "i-lucide-archive", onSelect() { void navigateTo("/librarian/archive"); },
    } : {
      label: "Archive book", icon: "i-lucide-archive", disabled: !book.value?.documentId, onSelect: openBookArchive,
    },
  ],
]);

function getHttpStatus(error: unknown): number | undefined {
  const fetchError = error as {
    status?: number;
    statusCode?: number;
    response?: { status?: number };
  };

  return (
    fetchError.response?.status ??
    fetchError.statusCode ??
    fetchError.status
  );
}

function normalizeCopies(
  relation: BookRecord["book_copies"],
): BookCopy[] {
  const records = Array.isArray(relation)
    ? relation
    : relation && Array.isArray(relation.data)
      ? relation.data
      : [];

  return records.map((copy) => ({
    ...copy,
    selected: false,
  }));
}

function statusColor(
  status: CopyStatus,
): "success" | "warning" | "info" | "error" | "neutral" {
  const colors: Record<
    CopyStatus,
    "success" | "warning" | "info" | "error" | "neutral"
  > = {
    Available: "success",
    Borrowed: "info",
    Reserved: "info",
    Damaged: "error",
    Lost: "error",
    Archived: "neutral",
  };

  return colors[status];
}

function formatPrice(value?: number | null): string {
  if (value == null) return "Not provided";
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(Number(value ?? 0));
}

function formatDate(value?: string): string {
  if (!value) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

async function loadBook(): Promise<void> {
  if (!bookIdentifier.value) {
    loadError.value = "The book identifier is missing.";
    isLoading.value = false;
    return;
  }

  isLoading.value = true;
  loadError.value = "";

  try {
    const response = await auth.authFetch<BookResponse>(
      `/api/books/${bookIdentifier.value}`,
      {
        method: "GET",
        query: {
          "populate[book_copies][fields][0]": "accession_number",
          "populate[book_copies][fields][1]": "control_number",
          "populate[book_copies][fields][2]": "inventory_date",
          "populate[book_copies][fields][3]": "price",
          "populate[book_copies][fields][4]": "shelf_location",
          "populate[book_copies][fields][5]": "copy_status",
          "populate[book_copies][fields][6]": "condition",
          "populate[book_copies][fields][7]": "remarks",
          "populate[book_copies][sort][0]": "accession_number:asc",
        },
      },
    );

    book.value = response.data;
    copies.value = normalizeCopies(response.data.book_copies).filter(copy => copy.copy_status !== "Archived");

    if (route.query.registered === "1") {
      toast.add({
        title: "Book registered successfully",
        description:
          "The physical copies and barcode labels are ready below.",
        color: "success",
        icon: "i-lucide-circle-check-big",
      });
    }

    if (route.query.updated === "1") {
      toast.add({
        title: "Book information updated",
        description:
          "The classification, call number, subject, and copy shelf locations were updated.",
        color: "success",
        icon: "i-lucide-save",
      });
    }
  } catch (error) {
    if (getHttpStatus(error) === 401) {
      auth.clearSession();

      await navigateTo({
        path: "/",
        query: {
          redirect: route.fullPath,
        },
      });

      return;
    }

    loadError.value = auth.getErrorMessage(error);
  } finally {
    isLoading.value = false;
  }
}

function toggleFilteredSelection(value: boolean): void {
  for (const copy of filteredCopies.value) {
    copy.selected = value;
  }
}

function queueLabels(targetCopies: BookCopy[]): void {
  targetCopies = targetCopies.filter(copy => copy.copy_status !== "Archived");
  if (book.value?.record_status === "Archived") targetCopies = [];
  if (!book.value || targetCopies.length === 0) {
    toast.add({
      title: "No labels selected",
      description: "Select at least one physical copy before printing.",
      color: "warning",
      icon: "i-lucide-printer",
    });
    return;
  }

  printQueue.setPrintQueue(
    targetCopies.map((copy) => ({
      controlNumber: copy.accession_number || copy.control_number,
      title: book.value!.title,
      author: book.value!.author,
      shelfLocation: copy.shelf_location ?? "",
    })),
    route.fullPath,
  );

  void navigateTo("/librarian/books/print");
}

onMounted(() => {
  void loadBook();
});

const reportChoices: LibrarianExportChoice[] = [{
  label: "Book Record and Copies",
  scope: "Includes this book and the copies matching the current filters.",
  load: () => {
    const saved = book.value;
    if (!saved) throw new Error("Book record unavailable");
    return localLibraryReport(
      "Book Record and Copies",
      ["Accession Number", "Shelf Location", "Status", "Condition"],
      filteredCopies.value.map(row => [row.accession_number ?? row.control_number, row.shelf_location, row.copy_status, row.condition]),
      [saved.title, saved.author, saved.call_number].filter(Boolean).join(" · "),
    );
  },
}];
</script>

<template>
  <UContainer class="sncbt-page-shell sncbt-staff-page libis-book-record">
    <div class="space-y-5" :aria-busy="isLoading">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <UButton to="/librarian/books" icon="i-lucide-arrow-left" color="neutral" variant="ghost" label="Back to books" class="-ms-2" />
        <LibrarianReportExport :choices="reportChoices" :disabled="isLoading || !book || Boolean(loadError)" />
      </div>

      <UAlert v-if="loadError" color="error" variant="soft" icon="i-lucide-circle-alert" title="Unable to load this book" :description="loadError" :actions="[{ label: 'Try again', color: 'error', variant: 'outline', onClick: loadBook }]" />
      <div v-if="isLoading" class="space-y-4" role="status" aria-label="Loading book record">
        <USkeleton class="h-48 w-full rounded-lg" />
        <div class="libis-record-workspace"><USkeleton class="h-56 w-full rounded-lg" /><USkeleton class="h-56 w-full rounded-lg" /></div>
      </div>
      <template v-else-if="book && !loadError">
        <section class="libis-record-heading" :class="`libis-book-cover--${coverTheme}`" aria-labelledby="book-title">
          <div class="libis-record-cover-stage">
            <LibraryBookCover :title="book.title" :author="book.author" :classification="book.classification_number" :call-number="book.call_number" :category="book.subject" />
          </div>
          <div class="libis-record-heading-main">
            <div class="flex flex-wrap items-center gap-2">
              <span v-if="book.subject" class="text-xs font-medium text-muted">{{ book.subject }}</span>
              <UBadge v-if="book.record_status === 'Archived'" color="neutral" variant="soft">Archived</UBadge>
            </div>
            <h1 id="book-title" class="text-2xl font-semibold tracking-tight text-highlighted sm:text-3xl">{{ book.title }}</h1>
            <p class="text-sm text-muted sm:text-base">{{ book.author }}</p>
            <p v-if="book.call_number" class="libis-record-call"><UIcon name="i-lucide-library-big" class="size-4 shrink-0" /> <span>Call number</span> <strong>{{ book.call_number }}</strong></p>
            <div class="libis-record-actions">
              <UButton v-if="canAddCopies" icon="i-lucide-plus" label="Add physical copies" color="primary" @click="addCopiesOpen = true" />
              <UDropdownMenu :items="recordActionItems" :content="{ align: 'end' }" :ui="{ content: 'w-56' }">
                <UButton icon="i-lucide-ellipsis" color="neutral" variant="outline" label="More actions" />
              </UDropdownMenu>
            </div>
          </div>
        </section>

        <div class="libis-record-workspace">
          <section class="libis-record-panel" aria-labelledby="book-info-heading">
            <header class="libis-record-panel-header">
              <h2 id="book-info-heading" class="font-semibold text-highlighted">Book information</h2>
              <UButton :to="editRoute" icon="i-lucide-pencil" color="neutral" variant="ghost" square aria-label="Edit book information" />
            </header>
            <div class="libis-record-info">
              <section>
                <h3>Classification</h3>
                <dl class="libis-record-meta">
                  <div><dt>Classification number</dt><dd class="font-mono">{{ book.classification_number || "Not provided" }}</dd></div>
                  <div><dt>Author number</dt><dd class="font-mono">{{ book.author_number || "Not provided" }}</dd></div>
                  <div v-if="!book.call_number"><dt>Call number</dt><dd>Not provided</dd></div>
                  <div v-if="!book.subject"><dt>Subject</dt><dd>Not provided</dd></div>
                </dl>
              </section>
              <section>
                <h3>Publication</h3>
                <dl class="libis-record-meta">
                  <div><dt>ISBN</dt><dd>{{ book.isbn || "Not provided" }}</dd></div>
                  <div><dt>Publisher</dt><dd>{{ book.publisher || "Not provided" }}</dd></div>
                  <div><dt>Edition</dt><dd>{{ book.edition || "Not provided" }}</dd></div>
                  <div><dt>Copyright year</dt><dd>{{ book.copyright_year || "Not provided" }}</dd></div>
                </dl>
              </section>
              <section v-if="book.description"><h3>Description</h3><p class="whitespace-pre-line break-words text-sm leading-6 text-muted">{{ book.description }}</p></section>
              <p class="text-xs text-muted">Updated {{ formatDate(book.updatedAt) }}</p>
            </div>
          </section>

          <section class="libis-record-panel min-w-0" aria-labelledby="copies-heading">
            <div class="libis-record-copy-toolbar">
              <h2 id="copies-heading" class="font-semibold text-highlighted">Physical copies &amp; barcodes</h2>
              <dl class="libis-record-counts" aria-label="Inventory totals">
                <div><dt>Total</dt><dd>{{ totalCopies }}</dd></div>
                <div><dt>Available</dt><dd class="text-success">{{ availableCopies }}</dd></div>
                <div><dt>Borrowed</dt><dd>{{ borrowedCopies }}</dd></div>
                <div><dt>Reserved</dt><dd>{{ reservedCopies }}</dd></div>
                <div><dt>Need attention</dt><dd :class="attentionCopies ? 'text-error' : ''">{{ attentionCopies }}</dd></div>
              </dl>
              <div class="libis-record-filters">
                <UInput v-model="copySearch" icon="i-lucide-search" placeholder="Search accession or barcode" aria-label="Search physical copies" class="min-w-0 w-full" />
                <USelect v-model="statusFilter" :items="statusItems" aria-label="Filter by copy status" class="min-w-0 w-full" />
                <UButton v-if="copySearch || statusFilter !== 'All Statuses'" color="neutral" variant="ghost" label="Clear" @click="copySearch = ''; statusFilter = 'All Statuses'" />
              </div>
            </div>
            <div v-if="filteredCopies.length || selectedCopies.length" class="libis-record-selection">
              <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
                <UCheckbox v-if="filteredCopies.length" :model-value="allFilteredSelected" label="Select shown" @update:model-value="toggleFilteredSelection(Boolean($event))" />
                <span class="text-xs text-muted" aria-live="polite">{{ filteredCopies.length }} shown · {{ selectedCopies.length }} selected</span>
                <UButton v-if="selectedCopies.length" color="neutral" variant="ghost" size="xs" label="Clear selection" @click="copies.forEach(copy => copy.selected = false)" />
              </div>
              <UButton label="Print selected" icon="i-lucide-printer" color="primary" size="sm" :disabled="!selectedCopies.length || book.record_status === 'Archived'" @click="queueLabels(selectedCopies)" />
            </div>
            <div v-if="filteredCopies.length" class="libis-record-copy-grid">
              <article v-for="copy in filteredCopies" :key="copy.documentId ?? copy.control_number" class="libis-record-copy" :class="{ 'libis-record-copy--selected': copy.selected }">
                <div class="libis-record-copy-header">
                  <UCheckbox v-model="copy.selected" :aria-label="`Select accession ${copy.accession_number || copy.control_number}`" />
                  <div class="min-w-0 flex-1"><p class="text-xs text-muted">Accession</p><h3 class="break-all font-mono text-sm font-semibold text-highlighted">{{ copy.accession_number || copy.control_number }}</h3></div>
                  <UBadge :color="statusColor(copy.copy_status)" variant="soft">{{ copy.copy_status }}</UBadge>
                </div>
                <div class="libis-record-copy-body">
                <BarcodeCard :control-number="copy.accession_number || copy.control_number" :title="book.title" :author="book.author" :shelf-location="copy.shelf_location || ''" :status="copy.copy_status" :condition="copy.condition || 'Good'" class="libis-record-barcode" :show-details="false" />
                <dl class="libis-record-copy-meta">
                  <div><dt>Shelf</dt><dd>{{ copy.shelf_location || "Not assigned" }}</dd></div>
                  <div><dt>Condition</dt><dd>{{ copy.condition || "Not recorded" }}</dd></div>
                  <div><dt>Inventory year</dt><dd>{{ copy.inventory_date || "Not provided" }}</dd></div>
                  <div><dt>Price</dt><dd>{{ formatPrice(copy.price) }}</dd></div>
                </dl>
                </div>
                <p v-if="copy.remarks" class="libis-record-note"><UIcon name="i-lucide-notebook-pen" class="size-4 shrink-0 text-muted" /><span>{{ copy.remarks }}</span></p>
                <div v-if="copy.documentId" class="libis-record-copy-actions">
                  <UButton v-if="['Available', 'Damaged', 'Lost'].includes(copy.copy_status)" label="Condition" icon="i-lucide-clipboard-pen" color="neutral" variant="ghost" size="sm" @click="openCondition(copy)" />
                  <UButton v-if="copy.copy_status !== 'Archived' && book.record_status !== 'Archived'" label="Archive copy" icon="i-lucide-archive" color="neutral" variant="ghost" size="sm" @click="openCopyArchive(copy)" />
                </div>
              </article>
            </div>
            <div v-else class="flex flex-col items-center gap-3 px-4 py-10 text-center">
              <UIcon name="i-lucide-scan-barcode" class="size-9 text-muted" />
              <h3 class="font-semibold text-highlighted">{{ totalCopies ? 'No matching physical copies' : 'No physical copies yet' }}</h3>
              <UButton v-if="totalCopies" color="neutral" variant="outline" label="Clear filters" @click="copySearch = ''; statusFilter = 'All Statuses'" />
              <UButton v-else-if="canAddCopies" color="primary" variant="soft" icon="i-lucide-plus" label="Add physical copies" @click="addCopiesOpen = true" />
            </div>
          </section>
        </div>
      </template>
    </div>
    <AddBookCopiesDialog v-model:open="addCopiesOpen" :document-id="book?.documentId ?? ''" :title="book?.title ?? ''" :initial-shelf="copies[0]?.shelf_location ?? ''" @saved="loadBook" />
    <CopyConditionDialog v-model:open="conditionOpen" :target="conditionTarget" @saved="loadBook" />
    <CatalogArchiveDialog v-model:open="archiveOpen" :target="archiveTarget" @archived="afterArchive" />
  </UContainer>
</template>

<style scoped>
.libis-book-record { container-type: inline-size; }
.libis-record-heading { display:grid; grid-template-columns: minmax(0, 10rem) minmax(0, 1fr); gap:1.5rem; align-items:center; padding:1.25rem; background:var(--ui-bg); border:1px solid var(--ui-border); border-radius:.75rem; }
.libis-record-cover-stage { display:grid; place-items:center; padding:1rem; border-radius:.5rem; background:color-mix(in srgb,var(--libis-jacket,#303a96) 10%,var(--ui-bg)); }
.libis-record-cover-stage :deep(.libis-book-cover) { width:100%; max-width:8rem; }
.libis-record-heading-main { display:flex; flex-direction:column; align-items:flex-start; gap:.45rem; min-width:0; overflow-wrap:anywhere; }
.libis-record-call { display:flex; flex-wrap:wrap; align-items:center; gap:.45rem; font-size:.8rem; color:var(--ui-text-muted); }
.libis-record-call strong { color:var(--ui-text-highlighted); font-family:monospace; }
.libis-record-actions { display:flex; flex-wrap:wrap; gap:.5rem; margin-top:.65rem; }
.libis-record-workspace { display:grid; gap:1rem; align-items:start; grid-template-columns:minmax(0,1fr); }
.libis-record-panel { min-width:0; background:var(--ui-bg); border:1px solid var(--ui-border); border-radius:.65rem; }
.libis-record-panel-header { display:flex; justify-content:space-between; align-items:center; gap:.5rem; padding:.8rem 1rem; border-bottom:1px solid var(--ui-border); }
.libis-record-info { padding:1rem; display:grid; gap:1rem; }
.libis-record-info section + section { padding-top:1rem; border-top:1px solid var(--ui-border); }
.libis-record-info h3 { font-size:.8rem; font-weight:600; color:var(--ui-text-highlighted); margin-bottom:.65rem; }
.libis-record-meta { display:grid; gap:.6rem; font-size:.8rem; }
.libis-record-meta div { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:.5rem; }
.libis-record-meta dt,.libis-record-copy-meta dt { color:var(--ui-text-muted); }
.libis-record-meta dd { text-align:end; }
.libis-record-meta dd,.libis-record-copy-meta dd { color:var(--ui-text-highlighted); font-weight:500; min-width:0; overflow-wrap:anywhere; }
.libis-record-copy-toolbar { padding:1rem; display:grid; gap:.85rem; }
.libis-record-counts { display:flex; flex-wrap:wrap; gap:.5rem 1.3rem; font-size:.78rem; }
.libis-record-counts div { display:flex; align-items:baseline; gap:.35rem; }
.libis-record-counts dt { color:var(--ui-text-muted); }
.libis-record-counts dd { font-weight:650; font-variant-numeric:tabular-nums; }
.libis-record-filters { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,9rem) auto; gap:.5rem; align-items:center; }
.libis-record-selection { padding:.65rem 1rem; border-block:1px solid var(--ui-border); display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:.65rem; }
.libis-record-copy-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr)); align-items:start; gap:.75rem; padding:1rem; }
.libis-record-copy { container-type:inline-size; min-width:0; border:1px solid var(--ui-border); border-radius:.5rem; overflow:hidden; background:var(--ui-bg); }
.libis-record-copy-body { display:grid; min-width:0; grid-template-columns:minmax(0,1fr); }
.libis-record-copy :deep(.libis-record-barcode) { border:0; border-top:1px solid var(--ui-border); border-radius:0; box-shadow:none; }
.libis-record-copy--selected { border-color:var(--ui-primary); box-shadow:0 0 0 1px var(--ui-primary); }
.libis-record-copy-header { display:flex; align-items:center; flex-wrap:wrap; gap:.65rem; padding:.8rem; }
.libis-record-copy-meta { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.7rem; font-size:.78rem; padding:.8rem; border-top:1px solid var(--ui-border); }
.libis-record-copy-meta dd { margin-top:.15rem; }
.libis-record-copy-actions { display:flex; flex-wrap:wrap; gap:.25rem; border-top:1px solid var(--ui-border); padding:.35rem .55rem; }
.libis-record-note { display:flex; align-items:flex-start; gap:.5rem; padding:.65rem .8rem; font-size:.78rem; color:var(--ui-text-muted); overflow-wrap:anywhere; }
@container (min-width: 58rem) {
  .libis-record-workspace { grid-template-columns:minmax(15rem, 19rem) minmax(0,1fr); }
  .libis-record-heading-main { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; column-gap:1rem; }
  .libis-record-heading-main > :not(.libis-record-actions) { grid-column:1; }
  .libis-record-actions { grid-column:2; grid-row:1 / span 4; align-self:center; justify-content:flex-end; max-width:16rem; margin-top:0; }
}
@container (min-width: 30rem) {
  .libis-record-copy-body { grid-template-columns:minmax(0,1fr) minmax(0,1fr); border-top:1px solid var(--ui-border); }
  .libis-record-copy-body :deep(.libis-record-barcode) { border-top:0; border-inline-end:1px solid var(--ui-border); }
  .libis-record-copy-body .libis-record-copy-meta { border-top:0; align-content:center; }
}
@container (max-width: 32rem) { .libis-record-heading { grid-template-columns:minmax(0,5.5rem) minmax(0,1fr); gap:.8rem; padding:.8rem; align-items:start; } .libis-record-cover-stage { padding:.35rem; } .libis-record-heading h1 { font-size:1.25rem; } .libis-record-filters { grid-template-columns:minmax(0,1fr); } .libis-record-copy-grid { padding:.65rem; } }
@media screen and (prefers-reduced-motion: no-preference) { .libis-record-copy { transition:border-color 150ms ease,box-shadow 150ms ease; } }
</style>
