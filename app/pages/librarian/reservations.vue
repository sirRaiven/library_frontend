<script setup lang="ts">
import RecordArchiveAction from "~/components/librarian/RecordArchiveAction.vue";
import type {
  CirculationMember,
  ManagedReservation,
  ReservationBook,
  ReservationStatus,
} from "~/composables/useLibraryCirculation";
import LiveBarcodeScanner from "~/components/librarian/visits/LiveBarcodeScanner.vue";
import type { BarcodeScanResult } from "~/composables/useBarcodeScanResult";
import { useScannerFocus } from "~/composables/useScannerFocus";

definePageMeta({
  layout: "librarian",
  title: "Reservations",
});

const circulation = useLibraryCirculation();
const auth = useAuth();
const toast = useToast();
const route = useRoute();

const reservationStatusOptions = [
  "All",
  "Pending",
  "Approved",
  "Ready for Pickup",
  "Completed",
  "Cancelled",
  "Expired",
] as const;

const initialReservationStatus = reservationStatusOptions.find(
  (status) => status === route.query.status,
) ?? "All";
const initialReservationSearch =
  typeof route.query.search === "string"
    ? route.query.search.trim().slice(0, 120)
    : "";

const search = ref(initialReservationSearch);
const appliedSearch = ref(initialReservationSearch);
const statusFilter = ref(initialReservationStatus);
const page = ref(1);
const pageSize = ref(10);

const reservations = ref<ManagedReservation[]>(
  [],
);
const total = ref(0);
const pageCount = ref(1);
const queueSummary = ref({
  totalCount: 0,
  activeCount: 0,
  pendingCount: 0,
  readyCount: 0,
  expiringCount: 0,
});

const isLoading = ref(true);
const listError = ref(false);
let listRequest = 0;
const hasSummary = ref(false);
const isCreateOpen = ref(false);
const isSaving = ref(false);
const updatingReservationId =
  ref<string | null>(null);
const isStatusConfirmOpen = ref(false);
const pendingStatusAction = ref<{
  reservation: ManagedReservation;
  nextStatus: ReservationStatus;
} | null>(null);

const isCheckoutOpen = ref(false);
const selectedCheckoutReservation =
  ref<ManagedReservation | null>(null);
const checkoutCopyBarcode = ref("");
const checkoutDueDate = ref("");
const checkoutRemarks = ref("");
const isCheckingOut = ref(false);

const memberBarcode = ref("");
const reservationMember =
  ref<CirculationMember | null>(null);
const isLookingUpMember = ref(false);

const bookSearch = ref("");
const bookResults = ref<ReservationBook[]>(
  [],
);
const selectedBooks = ref<ReservationBook[]>(
  [],
);
const isSearchingBooks = ref(false);
const isLookingUpBookBarcode = ref(false);

const remarks = ref("");
const createErrors = ref<string[]>([]);
const createScannerFocus = useScannerFocus({
  target: () => "reservation-member-scanner",
  active: () => isCreateOpen.value,
  ready: () => !isSaving.value && !isLookingUpMember.value && !isLookingUpBookBarcode.value && !isSearchingBooks.value,
  select: true,
});
const checkoutScannerFocus = useScannerFocus({
  target: () => "reservation-checkout-scanner",
  active: () => isCheckoutOpen.value,
  ready: () => !isCheckingOut.value,
  select: true,
});

function dateInputValue(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function defaultExpirationDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 3);

  return dateInputValue(date);
}

const expirationDate = ref(
  defaultExpirationDate(),
);

const statusOptions = [...reservationStatusOptions];

const quickFilters = computed(() => [
  { status: "All" as const, label: "All reservations", count: queueSummary.value.totalCount },
  { status: "Pending" as const, label: "Pending", count: queueSummary.value.pendingCount },
  { status: "Ready for Pickup" as const, label: "Ready for pickup", count: queueSummary.value.readyCount },
]);

function hasBook(reservation: ManagedReservation): boolean {
  return Boolean(reservation.book?.documentId?.trim());
}

function hasMember(reservation: ManagedReservation): boolean {
  return Boolean(reservation.member?.documentId?.trim()) &&
    ["Student", "Faculty"].includes(reservation.member.type);
}

function canCheckout(reservation: ManagedReservation): boolean {
  return Boolean(reservation.checkout?.required) && hasBook(reservation) && hasMember(reservation);
}

function canUpdateReservation(reservation: ManagedReservation, status: ReservationStatus): boolean {
  // Incomplete records can still be cancelled; they must not be approved or issued.
  return status === "Cancelled" || (hasBook(reservation) && hasMember(reservation));
}

const rangeLabel = computed(() => {
  if (!total.value || !reservations.value.length) return "0 reservations";
  const start = (page.value - 1) * pageSize.value + 1;
  const end = Math.min(start + reservations.value.length - 1, total.value);
  return `${start}–${end} of ${total.value} reservations`;
});

const statusConfirmationTitle = computed(() => {
  const action = pendingStatusAction.value;
  if (!action) return "Update reservation";
  return action.nextStatus === "Cancelled"
    ? "Cancel reservation?"
    : `Mark as ${action.nextStatus}?`;
});

const statusConfirmationDescription = computed(() => {
  const action = pendingStatusAction.value;
  if (!action) return "";
  const reservation = action.reservation;
  const actionText =
    action.nextStatus === "Cancelled"
      ? "cancel"
      : `change the status to ${action.nextStatus}`;
  return `Confirm that you want to ${actionText} for ${reservation.reservationNo}.`;
});

const selectedBookCount = computed(
  () => selectedBooks.value.length,
);

const createButtonLabel = computed(() =>
  selectedBookCount.value === 1
    ? "Create 1 Reservation"
    : `Create ${selectedBookCount.value} Reservations`,
);

const canCreateReservation = computed(
  () =>
    Boolean(reservationMember.value) &&
    selectedBookCount.value > 0 &&
    Boolean(expirationDate.value) &&
    reservationMember.value?.canBorrow !==
      false &&
    !isLookingUpMember.value && !isSearchingBooks.value && !isLookingUpBookBarcode.value &&
    !isSaving.value,
);

function formatDate(value?: string): string {
  if (!value) {
    return "—";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" }).format(date);
}

function statusColor(
  status: ReservationStatus,
):
  | "success"
  | "info"
  | "warning"
  | "error"
  | "neutral" {
  if (
    status === "Completed"
  ) {
    return "success";
  }

  if (
    status === "Ready for Pickup"
  ) {
    return "info";
  }

  if (
    status === "Pending" ||
    status === "Approved"
  ) {
    return "warning";
  }

  if (
    status === "Cancelled" ||
    status === "Expired"
  ) {
    return "error";
  }

  return "neutral";
}

function resetCreateForm() {
  createErrors.value = [];
  memberBarcode.value = "";
  reservationMember.value = null;
  bookSearch.value = "";
  bookResults.value = [];
  selectedBooks.value = [];
  expirationDate.value =
    defaultExpirationDate();
  remarks.value = "";
}

interface LoadReservationsOptions {
  notifyOnError?: boolean;
  showLoading?: boolean;
}

async function loadReservations(
  options: LoadReservationsOptions = {},
): Promise<boolean> {
  const {
    notifyOnError = true,
    showLoading = true,
  } = options;

  const request = ++listRequest;
  listError.value = false;
  if (showLoading) isLoading.value = true;

  try {
    const result =
      await circulation.listReservations({
        search: appliedSearch.value,
        status: statusFilter.value,
        page: page.value,
        pageSize: pageSize.value,
      });

    if (request !== listRequest) return false;
    // A status change can remove the last item on a page.
    if (page.value > Math.max(1, result.meta.pagination.pageCount)) {
      page.value = Math.max(1, result.meta.pagination.pageCount);
      return await loadReservations(options);
    }
    reservations.value = result.data;
    total.value =
      result.meta.pagination.total;
    pageCount.value =
      result.meta.pagination.pageCount;

    const fallbackActive = result.data.filter((item) =>
      ["Pending", "Approved", "Ready for Pickup"].includes(item.status),
    ).length;
    hasSummary.value = Boolean(result.meta.summary);
    queueSummary.value = result.meta.summary ?? {
      totalCount: result.meta.pagination.total,
      activeCount: fallbackActive,
      pendingCount: result.data.filter((item) => item.status === "Pending").length,
      readyCount: result.data.filter((item) => item.status === "Ready for Pickup").length,
      expiringCount: 0,
    };

    return true;
  } catch (error) {
    if (request !== listRequest) return false;
    listError.value = true;
    hasSummary.value = false;
    if (notifyOnError) {
      toast.add({
        title: "Reservations unavailable",
        description:
          auth.getErrorMessage(error),
        color: "error",
        icon: "i-lucide-circle-alert",
      });
    }

    return false;
  } finally {
    if (request === listRequest) isLoading.value = false;
  }
}

async function lookupReservationMember() {
  const barcode = memberBarcode.value
    .trim()
    .toUpperCase();

  if (!barcode || isLookingUpMember.value || isSaving.value) {
    return;
  }

  const focusTicket = createScannerFocus.capture();
  isLookingUpMember.value = true;

  try {
    const previousMemberId =
      reservationMember.value?.documentId;

    const verifiedMember =
      await circulation.lookupMember(
        barcode,
      );

    reservationMember.value =
      verifiedMember;

    if (
      previousMemberId &&
      previousMemberId !==
        verifiedMember.documentId
    ) {
      selectedBooks.value = [];
    }

    if (
      !verifiedMember.canBorrow
    ) {
      toast.add({
        title: "Member has restrictions",
        description:
          "The member is inactive, suspended, expired, or has reached the borrowing limit.",
        color: "warning",
        icon: "i-lucide-shield-alert",
      });
    }
  } catch (error) {
    reservationMember.value = null;

    toast.add({
      title: "Member was not found",
      description:
        auth.getErrorMessage(error),
      color: "error",
      icon: "i-lucide-user-round-x",
    });
  } finally {
    isLookingUpMember.value = false;
    createScannerFocus.request(focusTicket, reservationMember.value?.canBorrow ? "reservation-book-search" : "reservation-member-scanner");
  }
}

async function searchBooksForReservation() {
  const term = bookSearch.value.trim();

  if (
    term.length < 2 ||
    isSearchingBooks.value || isSaving.value
  ) {
    return;
  }

  isSearchingBooks.value = true;

  try {
    bookResults.value =
      await circulation.searchReservationBooks(
        term,
      );

    if (bookResults.value.length === 0) {
      toast.add({
        title: "No books found",
        description:
          "Try a different title, author, or ISBN.",
        color: "warning",
        icon: "i-lucide-search-x",
      });
    }
  } catch (error) {
    toast.add({
      title: "Book search failed",
      description:
        auth.getErrorMessage(error),
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    isSearchingBooks.value = false;
  }
}

function isBookSelected(
  book: ReservationBook,
): boolean {
  return selectedBooks.value.some(
    (selected) =>
      selected.documentId === book.documentId,
  );
}

function addReservationBook(
  book: ReservationBook,
  options: {
    showToast?: boolean;
  } = {},
) {
  if (isBookSelected(book)) {
    if (options.showToast !== false) {
      toast.add({
        title: "Book already selected",
        description:
          `${book.title} is already included in this reservation request.`,
        color: "info",
        icon: "i-lucide-copy-check",
      });
    }

    return false;
  }

  selectedBooks.value.push(book);

  if (options.showToast !== false) {
    toast.add({
      title: "Book added",
      description:
        `${book.title} was added to the selected books.`,
      color: "success",
      icon: "i-lucide-book-plus",
    });
  }

  return true;
}

function toggleReservationBook(
  book: ReservationBook,
) {
  if (isBookSelected(book)) {
    selectedBooks.value =
      selectedBooks.value.filter(
        (selected) =>
          selected.documentId !==
          book.documentId,
      );

    return;
  }

  addReservationBook(book, {
    showToast: false,
  });
}

function removeReservationBook(
  documentId: string,
) {
  selectedBooks.value =
    selectedBooks.value.filter(
      (book) =>
        book.documentId !== documentId,
    );
}

async function handleMemberCameraDetected(
  result: BarcodeScanResult,
) {
  const barcode = result.value
    .trim()
    .toUpperCase();

  if (
    !barcode ||
    isLookingUpMember.value ||
    isSaving.value
  ) {
    return;
  }

  memberBarcode.value = barcode;
  await nextTick();
  await lookupReservationMember();
}

async function handleBookCameraDetected(
  result: BarcodeScanResult,
) {
  const barcode = result.value
    .trim()
    .toUpperCase();

  if (
    !barcode ||
    isLookingUpBookBarcode.value ||
    isSearchingBooks.value ||
    isSaving.value
  ) {
    return;
  }

  isLookingUpBookBarcode.value = true;
  bookSearch.value = barcode;

  try {
    const physicalCopy =
      await circulation.lookupCopy(barcode);

    const bookDocumentId =
      physicalCopy.book.documentId;

    const matchingBooks =
      await circulation.searchReservationBooks(
        physicalCopy.book.title,
      );

    const matchedBook =
      matchingBooks.find(
        (book) =>
          book.documentId ===
          bookDocumentId,
      ) ??
      matchingBooks.find(
        (book) =>
          book.title.trim().toLowerCase() ===
            physicalCopy.book.title
              .trim()
              .toLowerCase() &&
          book.author.trim().toLowerCase() ===
            physicalCopy.book.author
              .trim()
              .toLowerCase(),
      ) ??
      matchingBooks[0];

    const reservationBook:
      ReservationBook | null =
      matchedBook ??
      (bookDocumentId
        ? {
            documentId: bookDocumentId,
            title:
              physicalCopy.book.title,
            author:
              physicalCopy.book.author,
            category:
              physicalCopy.book.category,
            totalCopies: 1,
            availableCopies:
              physicalCopy.available
                ? 1
                : 0,
          }
        : null);

    if (!reservationBook) {
      throw new Error(
        "The physical copy exists, but its book title record could not be identified.",
      );
    }

    bookResults.value =
      matchingBooks.length > 0
        ? matchingBooks
        : [reservationBook];

    addReservationBook(
      reservationBook,
      {
        showToast: false,
      },
    );

    toast.add({
      title: "Physical book found",
      description:
        `${reservationBook.title} was added using ${
          physicalCopy.controlNumber ||
          physicalCopy.accessionNumber ||
          barcode
        }.`,
      color: "success",
      icon: "i-lucide-scan-barcode",
    });
  } catch (error) {
    toast.add({
      title: "Physical book was not found",
      description:
        auth.getErrorMessage(error),
      color: "error",
      icon: "i-lucide-book-x",
    });
  } finally {
    isLookingUpBookBarcode.value = false;
  }
}

async function createReservation() {
  if (
    !reservationMember.value ||
    selectedBooks.value.length === 0 ||
    !canCreateReservation.value
  ) {
    return;
  }

  const member =
    reservationMember.value;

  isSaving.value = true;
  createErrors.value = [];

  const booksToCreate = [
    ...selectedBooks.value,
  ];
  const created: Array<{
    book: ReservationBook;
    reservationNo: string;
  }> = [];
  const failed: Array<{
    book: ReservationBook;
    message: string;
  }> = [];

  try {
    for (const book of booksToCreate) {
      try {
        const result =
          await circulation.createReservation({
            memberType:
              member.type,
            memberDocumentId:
              member.documentId,
            bookDocumentId:
              book.documentId,
            expirationDate:
              expirationDate.value,
            remarks: remarks.value.trim(),
          });

        created.push({
          book,
          reservationNo:
            result.reservationNo,
        });
      } catch (error) {
        failed.push({
          book,
          message:
            auth.getErrorMessage(error),
        });
      }
    }

    if (created.length > 0) {
      toast.add({
        title:
          created.length === 1
            ? "Reservation created"
            : `${created.length} reservations created`,
        description:
          created.length === 1
            ? `${created[0]?.reservationNo} was added to the queue.`
            : `${created.length} selected book titles were added to the reservation queue.`,
        color: "success",
        icon: "i-lucide-calendar-check-2",
      });

      page.value = 1;
      await loadReservations();
    }

    if (failed.length === 0) {
      isCreateOpen.value = false;
      resetCreateForm();
      return;
    }

    selectedBooks.value =
      failed.map((item) => item.book);
    createErrors.value = failed.map(item => `${item.book.title}: ${item.message}`);

    toast.add({
      title:
        created.length > 0
          ? "Some reservations were not created"
          : "Reservations were not created",
      description:
        `${failed.length} ${
          failed.length === 1
            ? "book needs"
            : "books need"
        } review. ${failed
          .slice(0, 2)
          .map(
            (item) =>
              `${item.book.title}: ${item.message}`,
          )
          .join(" • ")}`,
      color: "warning",
      icon: "i-lucide-triangle-alert",
    });
  } finally {
    isSaving.value = false;
  }
}

function defaultCheckoutDueDate(
  memberType: "Student" | "Faculty",
): string {
  const date = new Date();
  date.setDate(
    date.getDate() +
      (memberType === "Student" ? 7 : 14),
  );
  return dateInputValue(date);
}

function openReservedCheckout(
  reservation: ManagedReservation,
) {
  if (!canCheckout(reservation) || updatingReservationId.value || isCheckingOut.value) return;
  selectedCheckoutReservation.value = reservation;
  checkoutCopyBarcode.value = "";
  checkoutDueDate.value = defaultCheckoutDueDate(
    reservation.member.type,
  );
  checkoutRemarks.value =
    `Checked out from reservation ${reservation.reservationNo}.`;
  isCheckoutOpen.value = true;
}

async function handleCheckoutBarcodeDetected(
  result: BarcodeScanResult,
) {
  if (isCheckingOut.value) return;
  checkoutCopyBarcode.value = result.value
    .trim()
    .toUpperCase();
}

async function confirmReservedCheckout() {
  const reservation = selectedCheckoutReservation.value;
  const copyBarcode = checkoutCopyBarcode.value
    .trim()
    .toUpperCase();

  if (!reservation || !canCheckout(reservation) || !copyBarcode || !checkoutDueDate.value || isCheckingOut.value) {
    return;
  }

  const focusTicket = checkoutScannerFocus.capture();
  isCheckingOut.value = true;

  try {
    const result = await circulation.checkoutReservation(
      reservation.documentId,
      {
        copyBarcode,
        dueDate: checkoutDueDate.value || undefined,
        remarks: checkoutRemarks.value.trim() || undefined,
      },
    );

    toast.add({
      title: "Reserved book checked out",
      description: `${result.transaction.title} was issued under ${result.transaction.borrowNo}. The reservation is now Completed.`,
      color: "success",
      icon: "i-lucide-book-check",
    });

    isCheckoutOpen.value = false;
    selectedCheckoutReservation.value = null;
    checkoutCopyBarcode.value = "";
    await loadReservations({
      notifyOnError: false,
      showLoading: false,
    });
  } catch (error) {
    toast.add({
      title: "Checkout failed",
      description: auth.getErrorMessage(error),
      color: "error",
      icon: "i-lucide-circle-x",
    });
  } finally {
    isCheckingOut.value = false;
    checkoutScannerFocus.request(focusTicket);
  }
}

function availableActions(
  status: ReservationStatus,
): Array<{
  label: string;
  status: ReservationStatus;
  icon: string;
  color:
    | "success"
    | "info"
    | "warning"
    | "error";
}> {
  if (status === "Pending") {
    return [
      {
        label: "Approve",
        status: "Approved",
        icon: "i-lucide-check",
        color: "success",
      },
      {
        label: "Cancel",
        status: "Cancelled",
        icon: "i-lucide-x",
        color: "error",
      },
    ];
  }

  if (status === "Approved") {
    return [
      {
        label: "Mark ready",
        status: "Ready for Pickup",
        icon: "i-lucide-package-check",
        color: "info",
      },
      {
        label: "Cancel",
        status: "Cancelled",
        icon: "i-lucide-x",
        color: "error",
      },
    ];
  }

  if (status === "Ready for Pickup") {
    return [
      {
        label: "Cancel",
        status: "Cancelled",
        icon: "i-lucide-x",
        color: "error",
      },
    ];
  }

  return [];
}

function requestStatusUpdate(
  reservation: ManagedReservation,
  nextStatus: ReservationStatus,
) {
  if (updatingReservationId.value || isCheckingOut.value || !canUpdateReservation(reservation, nextStatus)) return;
  pendingStatusAction.value = { reservation, nextStatus };
  isStatusConfirmOpen.value = true;
}

async function confirmStatusUpdate() {
  const action = pendingStatusAction.value;
  if (!action || updatingReservationId.value) return;

  const { reservation, nextStatus } = action;
  updatingReservationId.value = reservation.documentId;

  try {
    const updated = await circulation.updateReservationStatus(
      reservation.documentId,
      nextStatus,
    );

    const index = reservations.value.findIndex(
      (item) => item.documentId === reservation.documentId,
    );
    if (index >= 0) {
      reservations.value[index] = {
        ...reservations.value[index]!,
        status: updated.status,
      };
    }

    isStatusConfirmOpen.value = false;
    pendingStatusAction.value = null;

    toast.add({
      title: "Reservation updated",
      description: `${reservation.reservationNo} is now ${updated.status}.`,
      color: "success",
      icon: "i-lucide-circle-check",
    });

    await loadReservations({
      notifyOnError: false,
      showLoading: false,
    });
  } catch (error) {
    toast.add({
      title: "Update failed",
      description: auth.getErrorMessage(error),
      color: "error",
      icon: "i-lucide-circle-x",
    });
  } finally {
    updatingReservationId.value = null;
  }
}

function submitSearch() {
  appliedSearch.value = search.value.trim().slice(0, 120);
  page.value = 1;
  void loadReservations();
}

function selectStatus(value: unknown) {
  const status = reservationStatusOptions.find(option => option === value);
  if (!status || statusFilter.value === status) return;
  statusFilter.value = status;
  page.value = 1;
  void loadReservations();
}

function resetFilters() {
  search.value = "";
  appliedSearch.value = "";
  statusFilter.value = "All";
  page.value = 1;
  void loadReservations();
}

function changePage(value: number) {
  if (value === page.value) return;
  page.value = value;
  void loadReservations();
}

watch(isCreateOpen, (open) => {
  if (!open) {
    resetCreateForm();
  }
});

onMounted(() => {
  void loadReservations();
});
</script>

<template>
  <UContainer class="sncbt-page-shell sncbt-staff-page sncbt-specialist-page">
    <div class="sncbt-staff-content mx-auto max-w-[1600px] space-y-4">
      <LibrarianPageHeader
        eyebrow="Library Services"
        title="Reservations"
        icon="i-lucide-calendar-check-2"
      >
        <template #actions>
          <UButton :to="{ path: '/librarian/archive', query: { domain: 'reservations', scope: 'archived' } }" label="View Archive" icon="i-lucide-archive" color="neutral" variant="outline" />
          <UButton label="New reservation" icon="i-lucide-calendar-plus" color="primary" @click="isCreateOpen = true" />
        </template>
      </LibrarianPageHeader>

      <UCard :ui="{ body: 'p-0 sm:p-0', header: 'p-4 sm:p-4', footer: 'p-4 sm:p-4' }">
        <template #header>
          <div class="space-y-4">
            <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Quick reservation filters">
              <UButton
                v-for="filter in quickFilters"
                :key="filter.status"
                :color="statusFilter === filter.status ? 'primary' : 'neutral'"
                :variant="statusFilter === filter.status ? 'soft' : 'ghost'"
                :aria-pressed="statusFilter === filter.status"
                @click="selectStatus(filter.status)"
              >
                {{ filter.label }}
                <span v-if="hasSummary && !isLoading" class="tabular-nums text-xs">{{ filter.count }}</span>
              </UButton>
            </div>
            <div class="flex flex-col gap-3 lg:flex-row lg:items-end">
              <form class="flex min-w-0 flex-1 items-end gap-2" @submit.prevent="submitSearch">
                <UFormField label="Search reservations" class="min-w-0 flex-1">
                  <UInput v-model="search" icon="i-lucide-search" placeholder="Book, member or reservation number" maxlength="120" class="w-full" />
                </UFormField>
                <UButton type="submit" label="Search" color="neutral" variant="outline" :loading="isLoading" />
              </form>
              <UFormField label="Status" class="w-full lg:w-48">
                <USelect :model-value="statusFilter" :items="statusOptions" class="w-full" @update:model-value="selectStatus" />
              </UFormField>
              <div class="flex items-center gap-2">
                <UButton v-if="search || appliedSearch || statusFilter !== 'All'" label="Reset" icon="i-lucide-filter-x" color="neutral" variant="ghost" @click="resetFilters" />
                <UButton icon="i-lucide-refresh-cw" color="neutral" variant="outline" aria-label="Refresh reservations" :disabled="isLoading" @click="loadReservations()" />
              </div>
            </div>
          </div>
        </template>

        <div v-if="isLoading" class="space-y-3 p-4" role="status" aria-label="Loading reservations">
          <USkeleton v-for="item in 6" :key="item" class="h-16 w-full" />
        </div>
        <div v-else-if="listError" class="p-6" role="alert">
          <UAlert color="error" variant="soft" title="Unable to load reservations" description="Please try again." icon="i-lucide-circle-alert" />
          <UButton class="mt-3" label="Try again" color="neutral" variant="outline" @click="loadReservations()" />
        </div>
        <div v-else-if="!reservations.length" class="flex flex-col items-center gap-3 px-4 py-12 text-center">
          <UIcon name="i-lucide-calendar-check-2" class="size-8 text-muted" />
          <h2 class="font-semibold text-highlighted">{{ appliedSearch || statusFilter !== 'All' ? 'No matching reservations' : 'No reservations yet' }}</h2>
          <UButton v-if="appliedSearch || statusFilter !== 'All'" label="Clear filters" color="neutral" variant="outline" @click="resetFilters" />
          <UButton v-else label="New reservation" icon="i-lucide-plus" @click="isCreateOpen = true" />
        </div>

        <div v-else class="divide-y divide-default" aria-label="Reservations list">
          <div class="reservation-row hidden gap-x-4 bg-elevated/50 px-4 py-3 text-xs font-medium text-muted xl:grid" aria-hidden="true">
            <span>Book / Reservation</span><span>Member</span><span>Pickup deadline</span><span>Status</span><span>Actions</span>
          </div>
          <article v-for="reservation in reservations" :key="reservation.documentId" class="reservation-row grid gap-x-4 gap-y-3 px-4 py-4 sm:grid-cols-2 xl:items-start">
            <div class="min-w-0">
              <p class="break-words font-semibold text-highlighted">{{ hasBook(reservation) ? reservation.book.title : 'Book record unavailable' }}</p>
              <p v-if="hasBook(reservation) && reservation.book.author && reservation.book.author !== 'Unknown author'" class="mt-0.5 break-words text-xs text-muted">{{ reservation.book.author }}</p>
              <p class="mt-1 break-words text-xs text-muted">{{ reservation.reservationNo }} · {{ formatDate(reservation.reservationDate) }}</p>
            </div>
            <div class="min-w-0">
              <p class="text-xs text-muted xl:hidden">Member</p>
              <p class="break-words text-sm font-medium text-highlighted">{{ hasMember(reservation) ? reservation.member.fullName : 'Member record unavailable' }}</p>
              <p v-if="hasMember(reservation)" class="mt-0.5 break-words text-xs text-muted">{{ reservation.member.type }} · {{ reservation.member.identifier }}</p>
            </div>
            <div>
              <p class="text-xs text-muted xl:hidden">Pickup deadline</p>
              <p class="text-sm text-highlighted">{{ formatDate(reservation.expirationDate) }}</p>
            </div>
            <div class="min-w-0">
              <UBadge :color="statusColor(reservation.status)" variant="soft">{{ reservation.status }}</UBadge>
              <p v-if="reservation.checkout?.borrowTransaction" class="mt-1 break-words text-xs text-muted">Loan {{ reservation.checkout.borrowTransaction.borrowNo }}</p>
              <p v-if="(!hasBook(reservation) || !hasMember(reservation)) && reservation.checkout?.required" class="mt-1 text-xs text-warning">Cannot issue book</p>
              <p v-else-if="reservation.checkout?.legacyMissingBorrow" class="mt-1 text-xs text-warning">Loan not recorded</p>
            </div>
            <div class="flex min-w-0 flex-wrap items-start gap-2 sm:col-span-2 xl:col-span-1">
              <UButton
                v-if="canCheckout(reservation)"
                :label="reservation.checkout?.legacyMissingBorrow ? 'Record loan' : 'Issue book'"
                icon="i-lucide-book-check" color="primary" size="sm"
                :disabled="updatingReservationId !== null || isCheckingOut"
                @click="openReservedCheckout(reservation)"
              />
              <template v-for="action in availableActions(reservation.status)" :key="action.status">
                <UButton
                  v-if="canUpdateReservation(reservation, action.status)"
                  :label="action.status === 'Cancelled' ? 'Cancel' : action.label"
                  :icon="action.icon" :color="action.status === 'Cancelled' ? 'error' : 'primary'"
                  :variant="action.status === 'Cancelled' ? 'ghost' : 'soft'" size="sm"
                  :loading="updatingReservationId === reservation.documentId"
                  :disabled="updatingReservationId !== null || isCheckingOut"
                  @click="requestStatusUpdate(reservation, action.status)"
                />
              </template>
              <UButton
                v-if="hasMember(reservation) && reservation.member.type === 'Student' && reservation.member.documentId"
                :to="`/librarian/students/${encodeURIComponent(reservation.member.documentId)}/record`"
                label="Student record" icon="i-lucide-notebook-tabs" color="neutral" variant="ghost" size="sm"
                :aria-label="`View student record for ${reservation.member.fullName}`"
              />
              <RecordArchiveAction domain="reservations" :document-id="reservation.documentId" :title="reservation.reservationNo" :eligible="['Completed', 'Cancelled', 'Expired'].includes(reservation.status)" @archived="loadReservations()" />
              <span v-if="!['Completed', 'Cancelled', 'Expired'].includes(reservation.status) && !canCheckout(reservation) && !availableActions(reservation.status).some(action => canUpdateReservation(reservation, action.status)) && !(hasMember(reservation) && reservation.member.type === 'Student')" class="text-sm text-muted">—</span>
            </div>
          </article>
        </div>

        <template #footer>
          <div v-if="!listError && !isLoading" class="flex flex-wrap items-center justify-between gap-3">
            <p class="text-sm text-muted" aria-live="polite">{{ rangeLabel }}</p>
            <UPagination v-if="pageCount > 1" :page="page" :total="total" :items-per-page="pageSize" @update:page="changePage" />
          </div>
        </template>
      </UCard>
    </div>
  </UContainer>

  <UModal v-model:open="isCheckoutOpen" :dismissible="!isCheckingOut" title="Issue reserved book">
    <template #content>
      <div class="p-6">
        <div class="flex items-start gap-4">
          <div class="flex size-11 shrink-0 items-center justify-center rounded-xl bg-success/10 text-success">
            <UIcon name="i-lucide-book-check" class="size-5" />
          </div>
          <div class="min-w-0">
            <h2 class="text-lg font-bold text-highlighted">
              {{
                selectedCheckoutReservation?.checkout?.legacyMissingBorrow
                  ? "Record loan"
                  : "Issue reserved book"
              }}
            </h2>
            <p class="mt-1 text-sm text-muted">
              Scan an available copy of this book.
            </p>
          </div>
        </div>

        <div v-if="selectedCheckoutReservation" class="mt-5 rounded-xl border border-default bg-elevated/50 p-4">
          <p class="font-semibold text-highlighted">
            {{ selectedCheckoutReservation.book.title }}
          </p>
          <p class="mt-1 text-sm text-muted">
            {{ selectedCheckoutReservation.member.fullName }} ·
            {{ selectedCheckoutReservation.reservationNo }}
          </p>
        </div>

        <div class="mt-5 space-y-4">
          <div>
            <label class="mb-2 block text-sm font-medium text-highlighted">
              Physical book barcode
            </label>
            <div class="flex flex-col gap-2 sm:flex-row">
              <UInput
                id="reservation-checkout-scanner" data-library-scan-input aria-label="Physical book barcode"
                v-model="checkoutCopyBarcode" :disabled="isCheckingOut"
                placeholder="Scan or enter barcode"
                icon="i-lucide-barcode"
                size="lg"
                autocomplete="off"
                class="min-w-0 flex-1"
                @keyup.enter="confirmReservedCheckout"
              />
              <LiveBarcodeScanner
                :disabled="isCheckingOut"
                title="Scan Reserved Book Copy"
                button-label="Use Camera"
                ready-description="Place the physical copy barcode inside the guide."
                processing-label="Reading book barcode"
                processing-description="The barcode will be verified during checkout."
                storage-key="sncbt-reservation-checkout-camera"
                :duplicate-cooldown-ms="5000"
                :detection-hold-ms="800"
                @detected="handleCheckoutBarcodeDetected"
              />
            </div>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <UFormField label="Due date" required>
              <UInput v-model="checkoutDueDate" :disabled="isCheckingOut" type="date" />
            </UFormField>
            <UFormField label="Note">
              <UInput
                v-model="checkoutRemarks" :disabled="isCheckingOut"
                placeholder="Optional"
                icon="i-lucide-message-square-text"
              />
            </UFormField>
          </div>

          <UAlert
            v-if="selectedCheckoutReservation?.checkout?.legacyMissingBorrow"
            color="warning"
            variant="soft"
            icon="i-lucide-info"
            title="This creates a new loan."
            description="Proceed only if the member is receiving this book now."
          />
        </div>

        <div class="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <UButton
            label="Cancel"
            color="neutral"
            variant="outline"
            :disabled="isCheckingOut"
            @click="() => { isCheckoutOpen = false; }"
          />
          <UButton
            label="Confirm loan"
            icon="i-lucide-book-check"
            color="primary"
            :loading="isCheckingOut"
            :disabled="!checkoutCopyBarcode.trim() || !checkoutDueDate"
            @click="confirmReservedCheckout"
          />
        </div>
      </div>
    </template>
  </UModal>

  <UModal v-model:open="isStatusConfirmOpen" :dismissible="!updatingReservationId" title="Confirm reservation update">
    <template #content>
      <div class="p-6">
        <div class="flex items-start gap-4">
          <div
            class="flex size-11 shrink-0 items-center justify-center rounded-xl"
            :class="pendingStatusAction?.nextStatus === 'Cancelled'
              ? 'bg-error/10 text-error'
              : 'bg-success/10 text-success'"
          >
            <UIcon
              :name="pendingStatusAction?.nextStatus === 'Cancelled'
                ? 'i-lucide-circle-x'
                : 'i-lucide-circle-check'"
              class="size-5"
            />
          </div>
          <div class="min-w-0 flex-1">
            <h2 class="text-lg font-semibold text-highlighted">
              {{ statusConfirmationTitle }}
            </h2>
            <p class="mt-2 text-sm leading-6 text-muted">
              {{ statusConfirmationDescription }}
            </p>
          </div>
        </div>

        <div class="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <UButton
            label="Go Back"
            color="neutral"
            variant="ghost"
            :disabled="Boolean(updatingReservationId)"
            @click="() => { isStatusConfirmOpen = false; }"
          />
          <UButton
            :label="pendingStatusAction?.nextStatus === 'Cancelled'
              ? 'Confirm Cancellation'
              : 'Confirm Update'"
            :icon="pendingStatusAction?.nextStatus === 'Cancelled'
              ? 'i-lucide-x'
              : 'i-lucide-check'"
            :color="pendingStatusAction?.nextStatus === 'Cancelled'
              ? 'error'
              : 'success'"
            :loading="Boolean(updatingReservationId)"
            @click="confirmStatusUpdate"
          />
        </div>
      </div>
    </template>
  </UModal>

  <UModal
    v-model:open="isCreateOpen"
    title="New reservation"
    :dismissible="!isSaving"
    :ui="{
      content:
        'sm:max-w-4xl max-h-[90dvh] overflow-y-auto',
    }"
  >
    <template #content>
      <div class="bg-default p-6 sm:p-8">
        <div
          class="flex items-start justify-between gap-4"
        >
          <div>
            <h2
              class="text-xl font-bold text-highlighted"
            >
              Create Reservation
            </h2>
            
          </div>

          <UButton
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            square
            aria-label="Close reservation form"
            :disabled="isSaving"
            @click="() => { isCreateOpen = false }"
          />
        </div>

        <div class="mt-6 space-y-6">
          <section
            class="rounded-lg border border-default p-4"
          >
            <div
              class="flex items-center gap-3"
            >
              <div
                class="flex size-9 items-center justify-center rounded-xl bg-success/10 text-success"
              >
                <span
                  class="text-sm font-bold"
                >
                  1
                </span>
              </div>
              <div>
                <h3
                  class="font-semibold text-highlighted"
                >
                  Member
                </h3>
                <p
                  class="text-xs text-muted"
                >
                  Scan a student or faculty card.
                </p>
              </div>
            </div>

            <form
              class="mt-4 space-y-3"
              @submit.prevent="
                lookupReservationMember
              "
            >
              <div
                class="flex flex-col gap-3 sm:flex-row sm:items-stretch"
              >
                <UInput
                  id="reservation-member-scanner" data-library-scan-input aria-label="Member barcode"
                  v-model="memberBarcode"
                  :disabled="isSaving || isLookingUpMember || isLookingUpBookBarcode || isSearchingBooks"
                  icon="i-lucide-id-card"
                  placeholder="Member barcode"
                  autocomplete="off"
                  :loading="isLookingUpMember"
                  class="min-w-0 flex-1"
                >
                  <template #trailing>
                    <UKbd>Enter</UKbd>
                  </template>
                </UInput>

                <LiveBarcodeScanner
                  :disabled="
                    isLookingUpMember ||
                    isLookingUpBookBarcode ||
                    isSaving
                  "
                  title="Scan Member Barcode"
                  button-label="Use camera"
                  ready-description="Place the Student Library Card or faculty digital barcode inside the guide."
                  processing-label="Verifying member"
                  processing-description="Please wait while the member record and reservation eligibility are checked."
                  storage-key="sncbt-reservation-member-camera"
                  :duplicate-cooldown-ms="5000"
                  :detection-hold-ms="800"
                  @detected="
                    handleMemberCameraDetected
                  "
                />

                <UButton
                  type="submit"
                  label="Find member"
                  icon="i-lucide-user-check"
                  color="primary"
                  :loading="
                    isLookingUpMember
                  "
                  :disabled="
                    !memberBarcode.trim() ||
                    isSaving
                  "
                  class="shrink-0"
                />
              </div>


            </form>

            <div
              v-if="reservationMember"
              class="mt-4 flex items-start gap-4 rounded-xl bg-elevated p-4"
            >
              <UAvatar
                :alt="
                  reservationMember.fullName
                "
                :text="
                  reservationMember.fullName
                    .split(' ')
                    .map((part) => part[0])
                    .slice(0, 2)
                    .join('')
                "
                size="md"
              />

              <div class="min-w-0 flex-1">
                <div
                  class="flex flex-wrap items-center gap-2"
                >
                  <p
                    class="font-semibold text-highlighted"
                  >
                    {{
                      reservationMember.fullName
                    }}
                  </p>
                  <UBadge
                    :color="
                      reservationMember.canBorrow
                        ? 'success'
                        : 'warning'
                    "
                    variant="soft"
                  >
                    {{
                      reservationMember.canBorrow
                        ? "Verified"
                        : "Restricted"
                    }}
                  </UBadge>
                </div>

                <p
                  class="mt-1 text-sm text-muted"
                >
                  {{
                    reservationMember.type
                  }}
                  ·
                  {{
                    reservationMember.identifier
                  }}
                </p>
              </div>
            </div>
          </section>

          <section
            class="rounded-lg border border-default p-4"
          >
            <div
              class="flex items-center gap-3"
            >
              <div
                class="flex size-9 items-center justify-center rounded-xl bg-info/10 text-info"
              >
                <span
                  class="text-sm font-bold"
                >
                  2
                </span>
              </div>
              <div>
                <h3
                  class="font-semibold text-highlighted"
                >
                  Book Titles
                </h3>
                <p
                  class="text-xs text-muted"
                >
                  Select books to reserve.
                </p>
              </div>
            </div>

            <form
              class="mt-4 space-y-3"
              @submit.prevent="
                searchBooksForReservation
              "
            >
              <div
                class="flex flex-col gap-3 sm:flex-row sm:items-stretch"
              >
                <UInput
                  id="reservation-book-search" data-library-scan-input aria-label="Search reservation book titles"
                  v-model="bookSearch"
                  :disabled="isSaving || isLookingUpMember || isLookingUpBookBarcode || isSearchingBooks"
                  icon="i-lucide-search"
                  placeholder="Title, author or ISBN"
                  :loading="
                    isSearchingBooks ||
                    isLookingUpBookBarcode
                  "
                  class="min-w-0 flex-1"
                >
                  <template #trailing>
                    <UKbd>Enter</UKbd>
                  </template>
                </UInput>

                <LiveBarcodeScanner
                  :disabled="
                    !reservationMember ||
                    isLookingUpMember ||
                    isLookingUpBookBarcode ||
                    isSearchingBooks ||
                    isSaving
                  "
                  title="Scan Physical Book Barcode"
                  button-label="Use camera"
                  ready-description="Place the physical book control-number or accession-number barcode inside the guide."
                  processing-label="Finding book title"
                  processing-description="Please wait while the physical copy is matched with its book title."
                  storage-key="sncbt-reservation-book-camera"
                  :duplicate-cooldown-ms="5000"
                  :detection-hold-ms="800"
                  @detected="
                    handleBookCameraDetected
                  "
                />

                <UButton
                  type="submit"
                  label="Search"
                  icon="i-lucide-search"
                  color="info"
                  :loading="
                    isSearchingBooks
                  "
                  :disabled="
                    bookSearch.trim().length < 2 ||
                    isLookingUpBookBarcode || isSaving
                  "
                  class="shrink-0"
                />
              </div>


            </form>

            <div
              v-if="selectedBooks.length"
              class="mt-4 rounded-xl border border-success/30 bg-success/5 p-4"
            >
              <div
                class="flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p
                    class="font-semibold text-highlighted"
                  >
                    Selected Books
                  </p>

                </div>

                <UBadge
                  color="success"
                  variant="soft"
                >
                  {{ selectedBookCount }} selected
                </UBadge>
              </div>

              <div class="mt-3 space-y-2">
                <div
                  v-for="book in selectedBooks"
                  :key="`selected-${book.documentId}`"
                  class="flex items-start gap-3 rounded-lg bg-default p-3"
                >
                  <UIcon
                    name="i-lucide-book-check"
                    class="mt-0.5 size-4 shrink-0 text-success"
                  />

                  <div class="min-w-0 flex-1">
                    <p
                      class="truncate text-sm font-semibold text-highlighted"
                    >
                      {{ book.title }}
                    </p>
                    <p
                      class="truncate text-xs text-muted"
                    >
                      {{ book.author }}
                    </p>
                  </div>

                  <UButton
                    type="button"
                    icon="i-lucide-x"
                    color="neutral"
                    variant="ghost"
                    size="xs"
                    square
                    :aria-label="`Remove ${book.title}`"
                    :disabled="isSaving"
                    @click="
                      removeReservationBook(
                        book.documentId,
                      )
                    "
                  />
                </div>
              </div>
            </div>

            <div
              v-if="bookResults.length"
              class="mt-4 grid gap-3 sm:grid-cols-2"
            >
              <button
                v-for="book in bookResults"
                :key="book.documentId"
                type="button"
                class="rounded-lg border p-3 text-left transition-colors motion-reduce:transition-none"
                :class="
                  isBookSelected(book)
                    ? 'border-success bg-success/5 ring-2 ring-success/20'
                    : 'border-default hover:bg-elevated'
                "
                :aria-pressed="isBookSelected(book)"
                :disabled="isSaving"
                @click="
                  toggleReservationBook(
                    book,
                  )
                "
              >
                <div
                  class="flex items-start justify-between gap-3"
                >
                  <p
                    class="line-clamp-2 font-semibold text-highlighted"
                  >
                    {{ book.title }}
                  </p>

                  <UBadge
                    v-if="isBookSelected(book)"
                    color="success"
                    variant="soft"
                    size="sm"
                  >
                    Selected
                  </UBadge>
                </div>
                <p
                  class="mt-1 truncate text-sm text-muted"
                >
                  {{ book.author }}
                </p>
                <div
                  class="mt-3 flex flex-wrap gap-2"
                >
                  <UBadge
                    :color="
                      book.availableCopies > 0
                        ? 'success'
                        : 'warning'
                    "
                    variant="soft"
                  >
                    {{
                      book.availableCopies
                    }}
                    available
                  </UBadge>
                  <span
                    class="text-xs text-muted"
                  >
                    {{ book.totalCopies }}
                    total
                  </span>
                </div>
              </button>
            </div>
          </section>

          <section
            class="rounded-lg border border-default p-4"
          >
            <div
              class="flex items-center gap-3"
            >
              <div
                class="flex size-9 items-center justify-center rounded-xl bg-warning/10 text-warning"
              >
                <span
                  class="text-sm font-bold"
                >
                  3
                </span>
              </div>
              <div>
                <h3
                  class="font-semibold text-highlighted"
                >
                  Pickup Details
                </h3>

              </div>
            </div>

            <div
              class="mt-4 grid gap-4 sm:grid-cols-2"
            >
              <UFormField
                label="Pickup deadline"
                required
              >
                <UInput
                  v-model="expirationDate"
                  :disabled="isSaving"
                  type="date"
                  icon="i-lucide-calendar-days"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                label="Remarks"
                hint="Optional"
              >
                <UInput
                  v-model="remarks"
                  :disabled="isSaving"
                  icon="i-lucide-message-square-text"
                  placeholder="Optional note"
                  class="w-full"
                />
              </UFormField>
            </div>
          </section>
        </div>

        <div v-if="createErrors.length" class="mt-4 rounded-lg border border-error/30 p-3 text-sm" role="alert">
          <p class="font-medium text-error">Unable to reserve the following books</p>
          <ul class="mt-2 list-disc space-y-1 pl-5 text-muted">
            <li v-for="(message, index) in createErrors" :key="index">{{ message }}</li>
          </ul>
        </div>
        <div
          class="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"
        >
          <UButton
            label="Cancel"
            color="neutral"
            variant="ghost"
            :disabled="isSaving"
            @click="() => { isCreateOpen = false }"
          />

          <UButton
            :label="createButtonLabel"
            icon="i-lucide-calendar-plus"
            color="primary"
            :loading="isSaving"
            :disabled="
              !canCreateReservation
            "
            @click="createReservation"
          />
        </div>
      </div>
    </template>
  </UModal>
</template>

<style scoped>
@media (min-width: 1280px) {
  .reservation-row {
    grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr) minmax(6.5rem, .65fr) minmax(7rem, .7fr) minmax(9.5rem, 1fr);
  }
}
</style>
