<script setup lang="ts">
import AppDataSkeleton from "~/components/shared/AppDataSkeleton.vue";
import type { FormError, FormSubmitEvent } from "@nuxt/ui";
import { useAuth } from "~/composables/useAuth";

definePageMeta({
  layout: "librarian",
  title: "Register Book",
});

type BookStatus = "Active" | "Archived";
type CopyCondition = "New" | "Good" | "Fair" | "Damaged";

interface BookRegistrationForm {
  inventoryDate: number;
  accessionNumber: string;
  title: string;
  author: string;
  classificationNumber: string;
  authorNumber: string;
  copyrightYear?: number;
  category: string;
  shelfLocation: string;
  subject: string;
  isbn: string;
  publisher: string;
  edition: string;
  description: string;
  recordStatus: BookStatus;
  quantity: number;
  price: number;
  condition: CopyCondition;
  remarks: string;
}

interface RegisteredBook {
  id?: number;
  documentId?: string;
  title: string;
  author: string;
  classification_number?: string;
  author_number?: string;
  call_number?: string;
  subject?: string | null;
}

interface RegisteredCopy {
  id?: number;
  documentId?: string;
  accession_number?: string;
  control_number: string;
}

interface RegistrationResponse {
  data: {
    book: RegisteredBook;
    copies: RegisteredCopy[];
  };
}

const auth = useAuth();
const toast = useToast();
const currentYear = new Date().getFullYear();

const libraryOptions = useLibraryOptions();
const bookCategories = computed(() => libraryOptions.bookCategories.value);
const shelfLocations = computed(() => libraryOptions.shelfLocations.value);

const conditions: CopyCondition[] = [
  "New",
  "Good",
  "Fair",
  "Damaged",
];

function emptyForm(): BookRegistrationForm {
  return {
    inventoryDate: currentYear,
    accessionNumber: "",
    title: "",
    author: "",
    classificationNumber: "",
    authorNumber: "",
    copyrightYear: undefined,
    category: "",
    shelfLocation: "",
    subject: "",
    isbn: "",
    publisher: "",
    edition: "",
    description: "",
    recordStatus: "Active",
    quantity: 1,
    price: 0,
    condition: "Good",
    remarks: "",
  };
}
const form = reactive<BookRegistrationForm>(emptyForm());

const isSubmitting = ref(false);
const initialOptionsPending = ref(true);
const submitError = ref("");
const lastSaved = ref<{ title: string; identifier?: string | number; numbers: string[] } | null>(null);
const savedCount = ref(0);
const showOptional = ref(false);
const MAX_ACCESSION = 999999999999;
const formatAccession = (value: number) => String(value).padStart(4, "0");
const accessionPreview = computed(() => {
  if (!form.accessionNumber.trim()) return "Assigned automatically";
  const start = Number(form.accessionNumber);
  const count = Number(form.quantity);
  if (!/^\d{1,12}$/.test(form.accessionNumber.trim()) || start < 1 || !Number.isInteger(count) || count < 1 || count > 100 || start + count - 1 > MAX_ACCESSION) return "—";
  return count === 1 ? formatAccession(start) : `${formatAccession(start)} – ${formatAccession(start + count - 1)}`;
});
function normalizedOption(value: string) { return value.trim().replace(/\s+/g, " ").toLowerCase(); }
function matchingShelf(category: string) {
  const selected = bookCategories.value.find(option => option.value === category);
  if (!selected) return "";
  const key = normalizedOption(selected.value);
  const label = normalizedOption(selected.label);
  const exact = shelfLocations.value.find(option => normalizedOption(option.value) === key);
  const sameLabel = shelfLocations.value.filter(option => normalizedOption(option.label) === label);
  return exact?.value ?? (sameLabel.length === 1 ? sameLabel[0]?.value ?? "" : "");
}
watch(() => form.category, category => { form.shelfLocation = matchingShelf(category); }, { flush: "sync" });

function validISBN(value: string) {
  const isbn = value.replace(/[\s-]/g, "").toUpperCase();
  if (!value.trim()) return true;
  if (!/^(?:\d{9}[\dX]|\d{13})$/.test(isbn)) return false;
  const digits = [...isbn];
  return isbn.length === 10
    ? digits.reduce((sum, digit, i) => sum + (digit === "X" ? 10 : Number(digit)) * (10 - i), 0) % 11 === 0
    : digits.reduce((sum, digit, i) => sum + Number(digit) * (i % 2 ? 3 : 1), 0) % 10 === 0;
}


const normalizedClassificationNumber = computed(() =>
  form.classificationNumber.trim().replace(/\s+/g, ""),
);

const normalizedAuthorNumber = computed(() =>
  form.authorNumber.trim().replace(/\s+/g, "").toUpperCase(),
);

const callNumber = computed(() => {
  if (
    !normalizedClassificationNumber.value ||
    !normalizedAuthorNumber.value ||
    !form.copyrightYear
  ) {
    return "—";
  }

  return `${normalizedClassificationNumber.value} ${normalizedAuthorNumber.value} ${form.copyrightYear}`;
});

const totalPrice = computed(() =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format((Number(form.price) || 0) * (Number(form.quantity) || 0)),
);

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

function validate(state: Partial<BookRegistrationForm>): FormError[] {
  const errors: FormError[] = [];
  const inventoryDate = Number(state.inventoryDate);

  if (
    !Number.isInteger(inventoryDate) ||
    inventoryDate < 1900 ||
    inventoryDate > currentYear + 1
  ) {
    errors.push({
      name: "inventoryDate",
      message: "Enter a valid inventory year.",
    });
  }

  if (!state.title?.trim()) {
    errors.push({ name: "title", message: "Book title is required." });
  }

  if (!state.author?.trim()) {
    errors.push({ name: "author", message: "Author is required." });
  }

  const classificationNumber = String(
    state.classificationNumber ?? "",
  )
    .trim()
    .replace(/\s+/g, "");

  if (!/^\d{3}(?:\.\d{1,10})?$/.test(classificationNumber)) {
    errors.push({
      name: "classificationNumber",
      message:
        "Use a Dewey number with three digits and an optional decimal, such as 002 or 005.133.",
    });
  }

  const authorNumber = String(state.authorNumber ?? "")
    .trim()
    .replace(/\s+/g, "")
    .toUpperCase();

  if (!/^[A-Z0-9]{1,12}$/.test(authorNumber)) {
    errors.push({
      name: "authorNumber",
      message:
        "Enter an author number/code using letters and numbers only, such as 13E3.",
    });
  }

  const copyrightYear = Number(state.copyrightYear);

  if (
    !Number.isInteger(copyrightYear) ||
    copyrightYear < 1000 ||
    copyrightYear > currentYear + 1
  ) {
    errors.push({
      name: "copyrightYear",
      message: "Enter a valid copyright year.",
    });
  }

  if (!bookCategories.value.some(option => option.value === state.category)) {
    errors.push({
      name: "category",
      message: "Select a book category.",
    });
  }

  if (!shelfLocations.value.some(option => option.value === state.shelfLocation)) {
    errors.push({
      name: "shelfLocation",
      message: "Select the physical shelf location.",
    });
  }

  const quantity = Number(state.quantity);

  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
    errors.push({
      name: "quantity",
      message: "Enter a whole number from 1 to 100.",
    });
  }

  const price = Number(state.price);

  if (state.price == null || !Number.isFinite(price) || price < 0 || price > 99999999.99 || Math.abs(price - Math.round(price * 100) / 100) > 1e-8) {
    errors.push({
      name: "price",
      message: "Use a price from 0 to 99,999,999.99 (two decimals).",
    });
  }

  const accession = state.accessionNumber?.trim() ?? "";
  if (accession && (!/^\d{1,12}$/.test(accession) || Number(accession) < 1 || Number(accession) + quantity - 1 > MAX_ACCESSION)) {
    errors.push({ name: "accessionNumber", message: "Use 1–12 digits, greater than zero, with room for all copies." });
  }
  const limits = { title: 255, author: 255, subject: 255, publisher: 255, edition: 255, isbn: 32, description: 2000, remarks: 1000 } as const;
  for (const name of Object.keys(limits) as (keyof typeof limits)[]) {
    const value = state[name] ?? "";
    if (value.length > limits[name] || /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(value)) errors.push({ name, message: `Use valid text up to ${limits[name]} characters.` });
  }
  if (!validISBN(state.isbn ?? "")) errors.push({ name: "isbn", message: "Check the ISBN-10 or ISBN-13, including its final digit." });
  if (!conditions.includes(state.condition as CopyCondition)) errors.push({ name: "condition", message: "Select a condition." });
  if (state.recordStatus !== "Active" && state.recordStatus !== "Archived") errors.push({ name: "recordStatus", message: "Select a record status." });
  if (errors.some(error => ["publisher", "edition", "isbn", "description", "remarks", "recordStatus"].includes(error.name ?? ""))) showOptional.value = true;
  return errors;
}

async function submitRegistration(
  _event: FormSubmitEvent<BookRegistrationForm>,
) {
  if (isSubmitting.value || libraryOptions.loading.value || libraryOptions.error.value) {
    return;
  }

  isSubmitting.value = true;
  submitError.value = "";
  const manualMode = Boolean(form.accessionNumber.trim());
  const submittedTitle = form.title.trim();

  try {
    const response = await auth.authFetch<RegistrationResponse>(
      "/api/books/register-with-copies",
      {
        method: "POST",
        body: {
          data: {
            book: {
              title: form.title.trim(),
              author: form.author.trim(),
              classification_number:
                normalizedClassificationNumber.value,
              author_number: normalizedAuthorNumber.value,
              copyright_year: Number(form.copyrightYear),
              category: form.category,
              subject: form.subject.trim() || null,
              isbn: form.isbn.trim() || null,
              publisher: form.publisher.trim() || null,
              edition: form.edition.trim() || null,
              description: form.description.trim() || null,
              record_status: form.recordStatus,
            },
            copies: {
              accession_number: form.accessionNumber.trim() || undefined,
              quantity: Number(form.quantity),
              inventory_date: Number(form.inventoryDate),
              price: Number(form.price),
              shelf_location: form.shelfLocation,
              condition: form.condition,
              remarks: form.remarks.trim() || null,
            },
          },
        },
      },
    );

    const identifier = response.data.book.documentId ?? response.data.book.id;
    const numbers = response.data.copies.map(copy => String(copy.accession_number ?? copy.control_number ?? "")).filter(Boolean);
    lastSaved.value = { title: response.data.book.title || submittedTitle, identifier, numbers };
    savedCount.value++;
    const lastNumber = Math.max(0, ...numbers.map(Number));
    const next = manualMode && Number.isSafeInteger(lastNumber) && lastNumber > 0 && lastNumber < MAX_ACCESSION
      ? formatAccession(lastNumber + 1) : "";
    // Reset book-specific data only after the API has confirmed success.
    Object.assign(form, emptyForm(), { inventoryDate: form.inventoryDate, accessionNumber: next });
    showOptional.value = false;
    toast.add({ title: "Book registered", description: `${numbers.length} physical ${numbers.length === 1 ? "copy" : "copies"} saved.`, color: "success", icon: "i-lucide-circle-check" });
    // Remain on this route and prepare for the next title.
    await nextTick();
  } catch (error) {
    const status = getHttpStatus(error);

    if (status === 401) {
      auth.clearSession();
      await navigateTo({
        path: "/",
        query: { redirect: "/librarian/books/register" },
      });
      return;
    }

    submitError.value = status === 403
      ? "Your Librarian role cannot register books."
      : auth.getErrorMessage(error);
  } finally {
    isSubmitting.value = false;
    if (!submitError.value && lastSaved.value) {
      await nextTick();
      document.querySelector<HTMLInputElement>("[data-book-title] input")?.focus();
    }
  }
}

onMounted(async () => {
  try {
    await libraryOptions.loadOperational();
  } catch {
    // The existing warning offers a retry and form submission remains guarded.
  } finally {
    initialOptionsPending.value = false;
  }
});
</script>

<template>
  <UContainer class="sncbt-page-shell sncbt-staff-page sncbt-specialist-page">
    <div class="sncbt-staff-content w-full space-y-5 mb-12">
      <LibrarianPageHeader eyebrow="Books & Collection" title="Register a Book" icon="i-lucide-book-plus">
        <template #actions>
          <UButton to="/librarian/books" label="Collection" icon="i-lucide-arrow-left" color="neutral" variant="outline" />
          <UButton to="/librarian/books/import" label="Import Excel" icon="i-lucide-file-up" color="neutral" variant="outline" />
        </template>
      </LibrarianPageHeader>

      <section v-if="lastSaved" class="rounded-lg border border-success/30 bg-success/5 p-4" aria-live="polite" aria-atomic="true">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="flex items-center gap-2 font-semibold text-highlighted"><UIcon name="i-lucide-circle-check" class="size-5 text-success" /> Book registered</p>
            <p class="mt-1 break-words text-sm">{{ lastSaved.title }} · {{ lastSaved.numbers.length }} {{ lastSaved.numbers.length === 1 ? 'copy' : 'copies' }}</p>
            <p v-if="lastSaved.numbers.length" class="mt-1 text-sm text-muted">Accession: <span class="font-mono text-highlighted">{{ lastSaved.numbers[0] }}<template v-if="lastSaved.numbers.length > 1"> – {{ lastSaved.numbers[lastSaved.numbers.length - 1] }}</template></span></p>
            <p class="mt-1 text-xs text-muted">{{ savedCount }} {{ savedCount === 1 ? 'book' : 'books' }} added this session. Ready for the next book.</p>
          </div>
          <UButton v-if="lastSaved.identifier" :to="`/librarian/books/${lastSaved.identifier}?registered=1`" label="View record & barcodes" icon="i-lucide-scan-barcode" color="neutral" variant="outline" />
        </div>
      </section>

      <UAlert v-if="libraryOptions.error.value" color="warning" variant="soft" icon="i-lucide-triangle-alert" title="Could not load categories and shelves" :description="libraryOptions.error.value" :actions="[{ label: 'Retry', onClick: () => libraryOptions.loadOperational() }]" />
      <AppDataSkeleton v-if="initialOptionsPending" variant="form" :rows="8" label="Loading registration form" />
      <UForm v-else :state="form" :validate="validate" :disabled="isSubmitting" :aria-busy="isSubmitting" class="grid gap-5 xl:grid-cols-[minmax(0,1fr)_19rem] items-start" @submit="submitRegistration">
        <div class="min-w-0 space-y-5">
          <UCard>
            <template #header><h2 class="font-semibold text-highlighted">Book details</h2></template>
            <div class="grid gap-4 sm:grid-cols-2">
              <UFormField name="title" label="Title" data-book-title class="sm:col-span-2">
                <UInput id="register-book-title" v-model="form.title" :maxlength="255" aria-required="true" placeholder="Book title" size="lg" class="w-full" />
              </UFormField>
              <UFormField name="author" label="Author">
                <UInput v-model="form.author" :maxlength="255" aria-required="true" placeholder="Author or editor" size="lg" class="w-full" />
              </UFormField>
              <UFormField name="copyrightYear" label="Copyright year">
                <UInputNumber v-model="form.copyrightYear" :min="1000" :max="currentYear + 1" :step="1" :format-options="{ useGrouping: false, maximumFractionDigits: 0 }" :increment="false" :decrement="false" aria-required="true" placeholder="2025" size="lg" class="w-full" />
              </UFormField>
              <UFormField name="classificationNumber" label="Dewey classification">
                <UInput v-model="form.classificationNumber" :maxlength="14" inputmode="decimal" aria-required="true" placeholder="005.133" size="lg" class="w-full font-mono" />
              </UFormField>
              <UFormField name="authorNumber" label="Author code">
                <UInput v-model="form.authorNumber" :maxlength="12" autocapitalize="characters" aria-required="true" placeholder="13E3" size="lg" class="w-full font-mono" @blur="form.authorNumber = normalizedAuthorNumber" />
              </UFormField>
              <UFormField name="category" label="Book category">
                <USelect v-model="form.category" :items="bookCategories" value-key="value" label-key="label" aria-required="true" placeholder="Select category" size="lg" class="w-full" :disabled="libraryOptions.loading.value" />
              </UFormField>
              <UFormField name="shelfLocation" label="Shelf location">
                <USelect v-model="form.shelfLocation" :items="shelfLocations" value-key="value" label-key="label" aria-required="true" placeholder="Select shelf" size="lg" class="w-full" :disabled="libraryOptions.loading.value" />
              </UFormField>
              <UFormField name="subject" label="Subject" hint="Optional" class="sm:col-span-2">
                <UInput v-model="form.subject" :maxlength="255" placeholder="Topic or subject" size="lg" class="w-full" />
              </UFormField>
            </div>
          </UCard>

          <UCard>
            <template #header><h2 class="font-semibold text-highlighted">Physical copies</h2></template>
            <div class="grid gap-4 sm:grid-cols-2">
              <UFormField name="accessionNumber" label="Accession number / Barcode" help="Leave blank for automatic numbering. Enter a number to start a sequence.">
                <div class="flex items-center gap-2">
                  <UInput v-model="form.accessionNumber" :maxlength="12" inputmode="numeric" autocomplete="off" icon="i-lucide-scan-barcode" placeholder="Auto assign" size="lg" class="min-w-0 flex-1 font-mono" />
                  <UButton v-if="form.accessionNumber" type="button" label="Auto" color="neutral" variant="outline" size="lg" @click="form.accessionNumber = ''" />
                </div>
              </UFormField>
              <UFormField name="inventoryDate" label="Inventory year">
                <UInputNumber v-model="form.inventoryDate" :min="1900" :max="currentYear + 1" :step="1" :format-options="{ useGrouping: false, maximumFractionDigits: 0 }" :increment="false" :decrement="false" aria-required="true" size="lg" class="w-full" />
              </UFormField>
              <UFormField name="quantity" label="Number of copies">
                <UInputNumber v-model="form.quantity" :min="1" :max="100" :step="1" aria-required="true" size="lg" class="w-full" />
              </UFormField>
              <UFormField name="price" label="Price per copy (₱)">
                <UInputNumber v-model="form.price" :min="0" :max="99999999.99" :step="0.01" :format-options="{ minimumFractionDigits: 2, maximumFractionDigits: 2 }" :increment="false" :decrement="false" aria-required="true" size="lg" class="w-full" />
              </UFormField>
              <UFormField name="condition" label="Condition" class="sm:col-span-2">
                <USelect v-model="form.condition" :items="conditions" aria-required="true" size="lg" class="w-full" />
              </UFormField>
            </div>
          </UCard>

          <UCard>
            <template #header>
              <button type="button" class="flex w-full items-center justify-between gap-2 text-left font-semibold text-highlighted focus-visible:outline-2 focus-visible:outline-primary" :aria-expanded="showOptional" aria-controls="optional-book-details" @click="showOptional = !showOptional">
                Additional details <UIcon :name="showOptional ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'" class="size-5 text-muted" />
              </button>
            </template>
            <div v-show="showOptional" id="optional-book-details" class="grid gap-4 sm:grid-cols-2">
              <UFormField name="publisher" label="Publisher"><UInput v-model="form.publisher" :maxlength="255" size="lg" class="w-full" /></UFormField>
              <UFormField name="edition" label="Edition"><UInput v-model="form.edition" :maxlength="255" placeholder="4th edition" size="lg" class="w-full" /></UFormField>
              <UFormField name="isbn" label="ISBN"><UInput v-model="form.isbn" :maxlength="32" placeholder="ISBN-10 or ISBN-13" size="lg" class="w-full" /></UFormField>
              <UFormField name="recordStatus" label="Record status"><USelect v-model="form.recordStatus" :items="['Active', 'Archived']" size="lg" class="w-full" /></UFormField>
              <UFormField name="description" label="Description" class="sm:col-span-2"><UTextarea v-model="form.description" :maxlength="2000" :rows="3" class="w-full" /></UFormField>
              <UFormField name="remarks" label="Acquisition remarks" class="sm:col-span-2"><UTextarea v-model="form.remarks" :maxlength="1000" :rows="2" class="w-full" /></UFormField>
            </div>
            <p v-if="!showOptional" class="text-sm text-muted">Publisher, edition, ISBN and notes (optional)</p>
          </UCard>
        </div>
        <aside class="min-w-0 xl:sticky xl:top-6">
          <UCard>
            <template #header><h2 class="font-semibold text-highlighted">Review & save</h2></template>
            <dl class="space-y-3 text-sm">
              <div><dt class="text-muted">Call number</dt><dd class="mt-1 break-all font-mono font-semibold text-highlighted">{{ callNumber }}</dd></div>
              <div><dt class="text-muted">Accession / Barcode</dt><dd class="mt-1 break-all font-mono font-semibold text-highlighted">{{ accessionPreview }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-muted">Copies</dt><dd class="font-semibold">{{ form.quantity || '—' }}</dd></div>
              <div class="flex justify-between gap-3"><dt class="text-muted">Total price</dt><dd class="font-semibold">{{ totalPrice }}</dd></div>
              <div><dt class="text-muted">Shelf</dt><dd class="mt-1 break-words font-medium">{{ form.shelfLocation || '—' }}</dd></div>
            </dl>
            <UAlert v-if="submitError" class="mt-4" color="error" variant="soft" icon="i-lucide-alert-circle" title="Could not register" :description="submitError" />
            <template #footer>
              <UButton type="submit" label="Save & add another" icon="i-lucide-check" block size="lg" :loading="isSubmitting" :disabled="isSubmitting || libraryOptions.loading.value || !!libraryOptions.error.value" />
              <p class="mt-2 text-center text-xs text-muted" role="status">{{ isSubmitting ? 'Saving book and copies…' : 'Stay on this page after saving.' }}</p>
            </template>
          </UCard>
        </aside>
      </UForm>
    </div>
  </UContainer>
</template>
