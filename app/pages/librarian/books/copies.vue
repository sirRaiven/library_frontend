<script setup lang="ts">
import CopyConditionDialog from "~/components/librarian/CopyConditionDialog.vue";
import CatalogArchiveDialog from "~/components/librarian/CatalogArchiveDialog.vue";
import BarcodeCard from "~/components/librarian/BarcodeCard.vue";

definePageMeta({
  layout: "librarian",
  title: "Physical Copies",
});

type CopyStatus =
  | "Available"
  | "Borrowed"
  | "Reserved"
  | "Damaged"
  | "Lost"
  | "Archived";

type CopyCondition =
  | "New"
  | "Good"
  | "Fair"
  | "Damaged";

interface RelatedBook {
  id?: number;
  documentId?: string;
  title: string;
  author: string;
}

interface BookRelation {
  data?: RelatedBook | null;
}

interface BookCopyRecord {
  id?: number;
  documentId?: string;
  control_number: string;
  accession_number?: string | null;
  shelf_location?: string | null;
  copy_status: CopyStatus;
  condition?: CopyCondition | null;
  remarks?: string | null;
  createdAt?: string;
  book?: RelatedBook | BookRelation | null;
}

interface PhysicalCopy
  extends BookCopyRecord {
  relatedBook: RelatedBook | null;
}

interface CopiesResponse {
  data: BookCopyRecord[];
  meta?: {
    pagination?: {
      page: number;
      pageSize: number;
      pageCount: number;
      total: number;
    };
  };
}

const route = useRoute();
const auth = useAuth();
const toast = useToast();
const printQueue = useBarcodePrintQueue();

const search = ref(
  typeof route.query.search === "string"
    ? route.query.search
    : "",
);

const statusFilter = ref(
  typeof route.query.status === "string"
    ? route.query.status
    : "All Statuses",
);

const page = ref(1);
const pageSize = 12;
const selectedByKey = ref<Record<string, PhysicalCopy>>({});
const isOpeningPrint = ref(false);
let requestId = 0;
const conditionOpen = ref(false);
const conditionTarget = ref<{ documentId: string; label: string; copy_status: string; condition?: string | null } | null>(null);
function openCondition(copy: PhysicalCopy) {
  if (!copy.documentId) return;
  conditionTarget.value = { documentId: copy.documentId, label: copy.accession_number || copy.control_number, copy_status: copy.copy_status, condition: copy.condition };
  conditionOpen.value = true;
}
const archiveOpen = ref(false);
const archiveTarget = ref<{ domain: "book-copies"; documentId: string; title: string; subtitle?: string } | null>(null);
function openArchive(copy: PhysicalCopy) {
  if (!copy.documentId) return;
  archiveTarget.value = { domain: "book-copies", documentId: copy.documentId, title: copy.relatedBook?.title || "Physical copy", subtitle: barcodeValue(copy) };
  archiveOpen.value = true;
}
async function afterArchive(target: { documentId: string }) {
  ++requestId;
  delete selectedByKey.value[`doc:${target.documentId}`];
  copies.value = copies.value.filter(copy => copy.documentId !== target.documentId);
  if (!copies.value.length && page.value > 1) { page.value--; return; }
  await loadCopies();
}

const copies = ref<PhysicalCopy[]>([]);
const isLoading = ref(true);
const loadError = ref("");
const totalCopies = ref(0);
const pageCount = ref(1);

const statusItems = [
  "All Statuses",
  "Available",
  "Borrowed",
  "Reserved",
  "Damaged",
  "Lost",
];

function barcodeValue(copy: PhysicalCopy) {
  return (copy.accession_number || copy.control_number || "").trim();
}

function copyKey(copy: PhysicalCopy) {
  return copy.documentId ? `doc:${copy.documentId}`
    : copy.id != null ? `id:${copy.id}` : `barcode:${barcodeValue(copy)}`;
}

const printableCopies = computed(() => copies.value.filter(copy => Boolean(barcodeValue(copy))));
const selectedCopies = computed(() => Object.values(selectedByKey.value));
function isSelected(copy: PhysicalCopy) {
  return Boolean(selectedByKey.value[copyKey(copy)]);
}
function setSelected(copy: PhysicalCopy, value: boolean) {
  if (value && barcodeValue(copy)) {
    selectedByKey.value[copyKey(copy)] = copy;
  } else {
    delete selectedByKey.value[copyKey(copy)];
  }
}
const selectedShown = computed(() => printableCopies.value.filter(isSelected).length);
const selectedElsewhere = computed(() => Math.max(0, selectedCopies.value.length - selectedShown.value));
const allSelected = computed<boolean | "indeterminate">(() => {
  if (!selectedShown.value) return false;
  return selectedShown.value === printableCopies.value.length ? true : "indeterminate";
});
function toggleShown(value: boolean | "indeterminate") {
  printableCopies.value.forEach(copy => setSelected(copy, value === true));
}
function clearSelection() {
  selectedByKey.value = {};
}

const availableShown = computed(
  () =>
    copies.value.filter(
      (copy) =>
        copy.copy_status === "Available" && ["New", "Good", "Fair"].includes(copy.condition ?? ""),
    ).length,
);

const borrowedShown = computed(
  () =>
    copies.value.filter(
      (copy) =>
        copy.copy_status === "Borrowed",
    ).length,
);

const attentionShown = computed(
  () =>
    copies.value.filter(
      (copy) =>
        copy.copy_status === "Damaged" ||
        copy.copy_status === "Lost",
    ).length,
);

function getHttpStatus(error: unknown): number | undefined {
  const fetchError = error as {
    status?: number;
    statusCode?: number;
    response?: {
      status?: number;
    };
  };

  return (
    fetchError.response?.status ??
    fetchError.statusCode ??
    fetchError.status
  );
}

function unwrapBook(
  relation: BookCopyRecord["book"],
): RelatedBook | null {
  if (!relation) {
    return null;
  }

  if (
    typeof relation === "object" &&
    "data" in relation
  ) {
    return relation.data ?? null;
  }

  return relation as RelatedBook;
}

function normalizeCopy(
  copy: BookCopyRecord,
): PhysicalCopy {
  return {
    ...copy,
    relatedBook: unwrapBook(copy.book),
  };
}

function buildQuery(): Record<string, unknown> {
  const query: Record<string, unknown> = {
    "sort[0]": "createdAt:desc",
    "sort[1]": "id:desc",
    "pagination[page]": page.value,
    "pagination[pageSize]": pageSize,
    "populate[book][fields][0]":
      "title",
    "populate[book][fields][1]":
      "author",
  };

  query["filters[copy_status][$ne]"] = "Archived";
  const keyword = search.value.trim();

  if (keyword) {
    query[
      "filters[$or][0][control_number][$containsi]"
    ] = keyword;
    query[
      "filters[$or][1][shelf_location][$containsi]"
    ] = keyword;
    query[
      "filters[$or][2][book][title][$containsi]"
    ] = keyword;
    query[
      "filters[$or][3][book][author][$containsi]"
    ] = keyword;
    query["filters[$or][4][accession_number][$containsi]"] = keyword;
  }

  if (
    statusItems.includes(statusFilter.value) && statusFilter.value !== "All Statuses"
  ) {
    query["filters[copy_status][$eq]"] =
      statusFilter.value;
  }

  return query;
}

async function loadCopies() {
  if (searchTimer) { clearTimeout(searchTimer); searchTimer = undefined; }
  const currentRequest = ++requestId;
  isLoading.value = true;
  loadError.value = "";

  try {
    const response =
      await auth.authFetch<CopiesResponse>(
        "/api/book-copies",
        {
          method: "GET",
          query: buildQuery(),
        },
      );

    if (currentRequest !== requestId) return;
    copies.value = response.data.filter(copy => copy.copy_status !== "Archived").map(normalizeCopy);
    // Refresh selected entries that are visible without losing other pages.
    for (const copy of copies.value) {
      if (isSelected(copy)) setSelected(copy, Boolean(barcodeValue(copy)));
    }

    const pagination =
      response.meta?.pagination;

    totalCopies.value =
      pagination?.total ??
      response.data.length;

    pageCount.value =
      Math.max(1, pagination?.pageCount ?? 1);
    if (page.value > pageCount.value) page.value = pageCount.value;
  } catch (error) {
    if (currentRequest !== requestId) return;
    if (getHttpStatus(error) === 401) {
      auth.clearSession();

      await navigateTo({
        path: "/",
        query: {
          redirect:
            "/librarian/books/copies",
        },
      });

      return;
    }

    loadError.value =
      auth.getErrorMessage(error);

    toast.add({
      title:
        "Unable to load physical copies",
      description: loadError.value,
      color: "error",
      icon: "i-lucide-circle-x",
    });
  } finally {
    if (currentRequest === requestId) isLoading.value = false;
  }
}

function bookRoute(copy: PhysicalCopy) {
  const identifier =
    copy.relatedBook?.documentId ??
    copy.relatedBook?.id;

  return identifier
    ? `/librarian/books/${identifier}`
    : "/librarian/books";
}

async function printCopies(
  sourceCopies: PhysicalCopy[],
) {
  if (isOpeningPrint.value) return;
  const printable = sourceCopies.filter(copy => Boolean(barcodeValue(copy)));
  if (!printable.length) return;
  isOpeningPrint.value = true;
  try {
    printQueue.setPrintQueue(
      printable.map(copy => ({
        controlNumber: barcodeValue(copy),
        title: copy.relatedBook?.title ?? "Library Book",
        author: copy.relatedBook?.author ?? "",
        shelfLocation: copy.shelf_location ?? "",
      })),
      route.fullPath,
    );
    await navigateTo("/librarian/books/print");
  } catch (error) {
    toast.add({ title: "Unable to open print preview", description: auth.getErrorMessage(error), color: "error" });
  } finally {
    isOpeningPrint.value = false;
  }
}

function clearFilters() {
  search.value = "";
  statusFilter.value = "All Statuses";
  page.value = 1;
}

let searchTimer:
  | ReturnType<typeof setTimeout>
  | undefined;

watch([search, statusFilter, page], ([keyword, status], [oldKeyword, oldStatus]) => {
  if (searchTimer) clearTimeout(searchTimer);
  // Invalidate a pending request as soon as the user changes the filters.
  requestId++;
  isLoading.value = true;
  const filtersChanged = keyword !== oldKeyword || status !== oldStatus;
  if (filtersChanged && page.value !== 1) {
    page.value = 1;
    return;
  }
  if (keyword !== oldKeyword) {
    searchTimer = setTimeout(() => { void loadCopies(); }, 350);
  } else {
    void loadCopies();
  }
});

onMounted(() => {
  void loadCopies();
});

onBeforeUnmount(() => {
  requestId++;
  if (searchTimer) {
    clearTimeout(searchTimer);
  }
});
</script>

<template>
  <UContainer class="sncbt-page-shell sncbt-staff-page sncbt-specialist-page">
    <div class="space-y-4">
      <LibrarianPageHeader
        eyebrow="Books & Collection"
        title="Physical Copies"
        description="Find physical copies and print barcode labels."
        icon="i-lucide-book-copy"
      >
        <template #actions>
          <UButton :to="{ path: '/librarian/archive', query: { domain: 'book-copies' } }" label="View Archive" icon="i-lucide-archive" color="neutral" variant="outline" />
          <UButton to="/librarian/books" label="Back to Collection" icon="i-lucide-arrow-left" color="neutral" variant="ghost" />
          <UButton to="/librarian/books/register" label="Register Book" icon="i-lucide-plus" color="primary" />
        </template>
      </LibrarianPageHeader>

      <UCard>
        <div
          class="sncbt-specialist-filters grid gap-3 lg:grid-cols-[minmax(0,1fr)_14rem_auto]"
        >
          <UInput
            v-model="search"
            icon="i-lucide-search"
            aria-label="Search physical copies"
            placeholder="Search accession, title, author, or shelf"
            size="lg"
            class="w-full"
          />

          <USelect
            v-model="statusFilter"
            :items="statusItems"
            aria-label="Filter by copy status"
            icon="i-lucide-list-filter"
            size="lg"
            class="w-full"
          />

          <UButton
            label="Refresh"
            icon="i-lucide-refresh-cw"
            color="neutral"
            variant="outline"
            size="lg"
            :loading="isLoading"
            @click="loadCopies"
          />
        </div>

      </UCard>

      <div v-if="!isLoading && !loadError" class="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted" aria-label="Inventory results">
        <span><strong class="text-highlighted">{{ totalCopies }}</strong> matching copies</span>
        <span>{{ availableShown }} available on page</span>
        <span>{{ borrowedShown }} borrowed</span>
        <span>{{ attentionShown }} damaged or lost</span>
      </div>

      <!-- The dashboard panel owns vertical scrolling; keep the bulk action in that scroll area. -->
      <section class="sticky top-0 z-20 rounded-xl border border-default bg-default p-3 shadow-sm" aria-label="Barcode print selection">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="min-w-0 space-y-1">
            <UCheckbox
              :model-value="allSelected"
              :label="`Select page (${printableCopies.length})`"
              :disabled="isLoading || Boolean(loadError) || !printableCopies.length"
              @update:model-value="toggleShown"
            />
            <p role="status" aria-live="polite" aria-atomic="true" class="text-xs text-muted">
              {{ selectedCopies.length }} selected<span v-if="selectedElsewhere > 0"> · {{ selectedElsewhere }} outside this page</span>
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2 max-sm:w-full">
            <UButton label="Clear selection" color="neutral" variant="ghost" :disabled="!selectedCopies.length || isOpeningPrint" @click="clearSelection" />
            <UButton
              :label="`Print selected (${selectedCopies.length})`"
              icon="i-lucide-printer"
              color="primary"
              size="lg"
              class="max-sm:flex-1 justify-center"
              :loading="isOpeningPrint"
              :disabled="!selectedCopies.length || isOpeningPrint"
              @click="printCopies(selectedCopies)"
            />
          </div>
        </div>
      </section>

      <UAlert
        v-if="loadError && !isLoading"
        color="error"
        variant="soft"
        icon="i-lucide-circle-alert"
        title="The inventory could not be loaded"
        :description="loadError"
        :actions="[
          {
            label: 'Try again',
            color: 'error',
            variant: 'outline',
            onClick: loadCopies,
          },
        ]"
      />

      <div
        v-if="isLoading"
        class="grid gap-3 md:grid-cols-2 2xl:grid-cols-3"
      >
        <USkeleton
          v-for="item in 6"
          :key="item"
          class="h-56 rounded-xl"
        />
      </div>

      <div
        v-else-if="!loadError && copies.length > 0"
        class="copy-grid grid gap-3 md:grid-cols-2 2xl:grid-cols-3"
      >
        <div
          v-for="copy in copies"
          :key="
            copy.documentId ??
            copy.id ??
            copy.control_number
          "
          class="sncbt-physical-copy-card rounded-xl border bg-default transition-colors motion-reduce:transition-none"
          :class="isSelected(copy) ? 'border-primary ring-1 ring-primary/30' : 'border-default'"
        >
          <div class="space-y-2 p-3 sm:p-4">
            <div class="flex items-start gap-3">
              <UCheckbox
                :model-value="isSelected(copy)"
                label="Select"
                :aria-label="`Select accession ${barcodeValue(copy) || 'unavailable'} for printing`"
                :disabled="!barcodeValue(copy)"
                class="mt-1 shrink-0"
                @update:model-value="setSelected(copy, $event === true)"
              />
              <div class="min-w-0 flex-1">
                <p class="font-medium text-highlighted break-words">{{ copy.relatedBook?.title || 'Book record unavailable' }}</p>
                <p v-if="copy.relatedBook?.author" class="text-xs text-muted break-words">{{ copy.relatedBook.author }}</p>
              </div>
            </div>
            <div class="flex flex-wrap justify-end gap-1">
              <UButton v-if="copy.relatedBook?.documentId || copy.relatedBook?.id" :to="bookRoute(copy)" label="Open book" icon="i-lucide-external-link" color="neutral" variant="ghost" size="sm" />
              <UButton v-if="copy.documentId && ['Available', 'Damaged', 'Lost'].includes(copy.copy_status)" label="Condition" icon="i-lucide-clipboard-pen" color="neutral" variant="ghost" size="sm" @click="openCondition(copy)" />
              <UButton v-if="copy.documentId" @click="openArchive(copy)" label="Archive" icon="i-lucide-archive" color="neutral" variant="ghost" size="sm" />
              <UButton label="Print" :aria-label="`Print accession ${barcodeValue(copy) || 'unavailable'}`" icon="i-lucide-printer" color="neutral" variant="soft" size="sm" :disabled="!barcodeValue(copy) || isOpeningPrint" @click="printCopies([copy])" />
            </div>
          </div>

          <BarcodeCard
            :control-number="
              barcodeValue(copy)
            "
            :title="
              copy.relatedBook?.title ??
              'Library Book'
            "
            :author="
              copy.relatedBook?.author ?? ''
            "
            :shelf-location="
              copy.shelf_location ?? ''
            "
            :status="copy.copy_status"
            :condition="
              copy.condition ??
              'Not specified'
            "
            compact
            embedded
          />
        </div>
      </div>

      <UCard v-else-if="!loadError">
        <div
          class="flex flex-col items-center px-4 py-12 text-center"
        >
          <div
            class="flex size-14 items-center justify-center rounded-2xl bg-elevated text-muted"
          >
            <UIcon
              name="i-lucide-scan-barcode"
              class="size-7"
            />
          </div>

          <h2
            class="mt-4 font-semibold text-highlighted"
          >
            No physical copies found
          </h2>

          <p
            class="mt-1 max-w-md text-sm text-muted"
          >
            Change the search filters or register a
            book to generate its physical copies and
            barcode labels.
          </p>

          <div
            class="mt-5 flex flex-wrap justify-center gap-2"
          >
            <UButton
              v-if="
                search ||
                statusFilter !==
                  'All Statuses'
              "
              label="Clear Filters"
              color="neutral"
              variant="outline"
              @click="clearFilters"
            />

            <UButton
              to="/librarian/books/register"
              label="Register Book"
              icon="i-lucide-plus"
              color="primary"
            />
          </div>
        </div>
      </UCard>

      <div
        v-if="!isLoading && !loadError && pageCount > 1"
        class="flex flex-col gap-3 rounded-xl border border-default bg-default p-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <p class="text-sm text-muted">
          Page {{ page }} of {{ pageCount }}
        </p>

        <UPagination
          v-model:page="page"
          :total="totalCopies"
          :items-per-page="pageSize"
          show-edges
          :sibling-count="1"
        />
      </div>
    </div>
    <CopyConditionDialog v-model:open="conditionOpen" :target="conditionTarget" @saved="loadCopies" />
    <CatalogArchiveDialog v-model:open="archiveOpen" :target="archiveTarget" @archived="afterArchive" />
  </UContainer>
</template>

<style scoped>
/* Leave room for the sticky selection bar when keyboard focus scrolls a card into view. */
.copy-grid :deep(:is(button, a, input, [role="checkbox"])) {
  scroll-margin-block-start: 10rem;
}
</style>
