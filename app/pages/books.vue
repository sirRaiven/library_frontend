<script setup lang="ts">
import { trackViewportRead } from "~/utils/viewport-loading";
import LibraryBookCover from "~/components/shared/LibraryBookCover.vue";
import LibraryFooter from "~/components/shared/LibraryFooter.vue";
import { createVisiblePoller } from "~/utils/visible-polling";
import { bookCoverTheme } from "~/utils/book-cover-theme";
import { resolveStudentRecordPhotoUrl } from "~/utils/student-record-photo";

definePageMeta({ layout: "default", public: true, title: "Book Catalog" });
useSeoMeta({ robots: "noindex, nofollow" });
interface Book {
  title: string; author: string; category: string; callNumber: string; isbn: string;
  edition: string; publisher: string; copyrightYear: number | null; coverPath: string | null;
  availableCopies: number; totalCopies: number; shelfLocations: string[];
}
interface Result {
  data: Book[];
  meta: { pagination: { page: number; pageCount: number; total: number }; categories: { code: string; name: string }[] };
}
const nuxtApp = useNuxtApp();
const route = useRoute();
const config = useRuntimeConfig();
const kiosk = computed(() => route.query.kiosk === "1");
const defaults = () => ({ search: "", category: "", availability: "all", sort: "title-asc" });
const filters = reactive(defaults());
const applied = ref(defaults());
const books = ref<Book[]>([]);
const categories = ref<Result["meta"]["categories"]>([]);
const page = ref(1);
const pageCount = ref(1);
const total = ref(0);
const loading = ref(true);
const refreshing = ref(false);
const error = ref("");
const selected = ref<Book | null>(null);
const detailOpen = ref(false);
let request: AbortController | undefined;
let timer: ReturnType<typeof setInterval> | undefined;
let generation = 0;
let disposed = false;
const apiBase = String(config.public.strapiUrl).replace(/\/+$/, "");
const resultLabel = computed(() => `${total.value} ${total.value === 1 ? "book" : "books"} found`);
function cover(book: Book) { return resolveStudentRecordPhotoUrl(book.coverPath, apiBase); }
function availability(book: Book) {
  if (!book.totalCopies) return "No copies listed";
  if (!book.availableCopies) return "Not available";
  return `${book.availableCopies} ${book.availableCopies === 1 ? "copy" : "copies"} available`;
}
async function load(targetPage = 1, background = false) {
  if (disposed || (background && (loading.value || refreshing.value || detailOpen.value))) return;
  request?.abort();
  const controller = new AbortController();
  request = controller;
  const id = ++generation;
  loading.value = !background;
  refreshing.value = background;
  if (!background) { error.value = ""; books.value = []; }
  const release = background ? () => {} : trackViewportRead(nuxtApp, "/api/public-catalog/books");
  try {
    const response = await $fetch<Result>(`${apiBase}/api/public-catalog/books`, {
      query: { ...applied.value, page: targetPage }, credentials: "omit", cache: "no-store",
      signal: controller.signal, timeout: 15000, retry: 0,
    });
    if (disposed || id !== generation) return;
    books.value = response.data;
    categories.value = response.meta.categories;
    page.value = response.meta.pagination.page;
    pageCount.value = response.meta.pagination.pageCount;
    total.value = response.meta.pagination.total;
    error.value = "";
  } catch (caught: any) {
    if (disposed || id !== generation ) return;
    error.value = (caught?.statusCode ?? caught?.response?.status) === 429
      ? "The catalog is busy. Please try again shortly."
      : "Unable to load the book catalog. Please try again.";
  } finally {
    release();
    if (!disposed && id === generation) { loading.value = false; refreshing.value = false; }
  }
}
function search() { applied.value = { ...filters, search: filters.search.trim() }; void load(1); }
function reset() { Object.assign(filters, defaults()); search(); }
function showDetails(book: Book) { selected.value = book; detailOpen.value = true; }
const poll = createVisiblePoller(() => load(page.value, true), () => document.visibilityState === "visible");
function refreshVisible() { void poll(30000); }
onMounted(() => {
  void load();
  // Spread automatic requests across workstations instead of synchronizing every kiosk.
  timer = setInterval(refreshVisible, 60000 + Math.floor(Math.random() * 10000));
  document.addEventListener("visibilitychange", refreshVisible);
});
onBeforeUnmount(() => {
  disposed = true; generation++; request?.abort();
  if (timer) clearInterval(timer);
  document.removeEventListener("visibilitychange", refreshVisible);
});
</script>

<template>
  <div class="public-catalog">
    <header class="catalog-top">
      <div class="catalog-width flex min-w-0 flex-wrap items-center justify-between gap-3 py-3">
        <div class="flex min-w-0 items-center gap-3">
          <img src="/sncbt-library-logo.png" width="44" height="44" alt="" class="catalog-logo" />
          <div class="min-w-0"><p class="text-base font-semibold text-highlighted">SNC-LIBIS</p><p class="text-xs text-muted">Library Catalog</p></div>
        </div>
        <div class="flex items-center gap-2">
          <UColorModeButton color="neutral" variant="ghost" aria-label="Change color theme" />
          <UButton v-if="!kiosk" to="/" color="neutral" variant="outline" icon="i-lucide-log-in" label="Sign in" />
        </div>
      </div>
    </header>
    <main id="main-content" tabindex="-1" class="catalog-width catalog-main">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h1 class="text-2xl font-semibold tracking-tight text-highlighted sm:text-3xl">Find a book</h1>
        <UButton color="neutral" variant="ghost" icon="i-lucide-refresh-cw" label="Refresh" :loading="refreshing" :disabled="loading" @click="load(page)" />
      </div>
      <form class="catalog-filters" @submit.prevent="search">
        <div class="catalog-search">
          <label for="catalog-search" class="text-sm font-medium">Search books</label>
          <div class="flex min-w-0 gap-2">
            <UInput id="catalog-search" v-model="filters.search" icon="i-lucide-search" placeholder="Title, author, ISBN or call number" :maxlength="120" autocomplete="off" size="lg" class="min-w-0 flex-1" />
            <UButton type="submit" label="Search" size="lg" />
          </div>
        </div>
        <div class="catalog-options">
          <label>Category<select v-model="filters.category" @change="search"><option value="">All categories</option><option v-for="category in categories" :key="category.code" :value="category.code">{{ category.name }}</option></select></label>
          <label>Availability<select v-model="filters.availability" @change="search"><option value="all">All books</option><option value="available">Available now</option></select></label>
          <label>Sort by<select v-model="filters.sort" @change="search"><option value="title-asc">Title (A–Z)</option><option value="author-asc">Author (A–Z)</option></select></label>
          <UButton type="button" color="neutral" variant="ghost" label="Clear filters" @click="reset" />
        </div>
      </form>
      <div v-if="error" class="catalog-message" role="alert">
        <p>{{ error }} <span v-if="books.length">Availability may be out of date.</span></p>
        <UButton label="Try again" color="neutral" variant="outline" @click="load(page)" />
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2" aria-live="polite">
        <h2 class="text-base font-semibold text-highlighted">{{ loading ? 'Finding books…' : error && !books.length ? 'Book collection' : resultLabel }}</h2>
        <p class="text-sm text-muted">Ask Library staff to borrow a book.</p>
      </div>
      <div v-if="loading" class="catalog-grid" aria-busy="true"><USkeleton v-for="n in 6" :key="n" class="h-48 rounded-lg" /></div>
      <div v-else-if="books.length" class="catalog-grid">
        <article v-for="(book, index) in books" :key="`${page}-${index}`" class="catalog-book" :class="`libis-book-cover--${bookCoverTheme(null, book.callNumber, book.category)}`">
          <div class="catalog-cover"><LibraryBookCover :title="book.title" :author="book.author" :call-number="book.callNumber" :category="book.category" :cover-url="cover(book)" anonymous-cover /></div>
          <div class="catalog-book-copy">
            <p v-if="book.category" class="text-xs text-muted">{{ book.category }}</p>
            <h3 class="catalog-title">{{ book.title }}</h3>
            <p v-if="book.author" class="text-sm text-muted break-words">{{ book.author }}</p>
            <dl class="catalog-fields">
              <div v-if="book.callNumber"><dt>Call number</dt><dd>{{ book.callNumber }}</dd></div>
              <div v-if="book.availableCopies && book.shelfLocations.length"><dt>Shelf locations</dt><dd>{{ book.shelfLocations.join(', ') }}</dd></div>
            </dl>
            <div class="catalog-card-footer">
              <span class="text-sm font-medium" :class="book.availableCopies ? 'text-success' : 'text-muted'">{{ error ? 'Availability not current' : availability(book) }}</span>
              <UButton label="Details" color="neutral" variant="ghost" trailing-icon="i-lucide-chevron-right" :aria-label="`Details for ${book.title}`" @click="showDetails(book)" />
            </div>
          </div>
        </article>
      </div>
      <div v-else-if="!error" class="catalog-empty"><UIcon name="i-lucide-search" class="size-7 text-muted" /><h2 class="font-semibold">No books found</h2><p class="text-sm text-muted">Try a different search or clear the filters.</p><UButton label="Clear filters" variant="outline" color="neutral" @click="reset" /></div>
      <nav v-if="!loading && books.length && pageCount > 1" class="catalog-pages" aria-label="Book pages">
        <UButton label="Previous" icon="i-lucide-chevron-left" variant="outline" color="neutral" :disabled="page <= 1" @click="load(page - 1)" />
        <span class="text-sm text-muted">Page {{ page }} of {{ pageCount }}</span>
        <UButton label="Next" trailing-icon="i-lucide-chevron-right" variant="outline" color="neutral" :disabled="page >= pageCount" @click="load(page + 1)" />
      </nav>
    </main>
    <LibraryFooter />
    <UModal v-model:open="detailOpen" :title="selected?.title || 'Book details'" :description="selected?.author || undefined" :ui="{ content: 'sm:max-w-lg' }">
      <template #body>
        <div v-if="selected" class="space-y-4">
          <p class="font-medium" :class="selected.availableCopies ? 'text-success' : 'text-muted'">{{ error ? 'Availability not current' : availability(selected) }}</p>
          <dl class="catalog-detail-fields">
            <div v-if="selected.callNumber"><dt>Call number</dt><dd>{{ selected.callNumber }}</dd></div>
            <div v-if="selected.shelfLocations.length"><dt>Shelf locations</dt><dd>{{ selected.shelfLocations.join(', ') }}</dd></div>
            <div v-if="selected.category"><dt>Category</dt><dd>{{ selected.category }}</dd></div>
            <div v-if="selected.isbn"><dt>ISBN</dt><dd>{{ selected.isbn }}</dd></div>
            <div v-if="selected.edition"><dt>Edition</dt><dd>{{ selected.edition }}</dd></div>
            <div v-if="selected.publisher"><dt>Publisher</dt><dd>{{ selected.publisher }}</dd></div>
            <div v-if="selected.copyrightYear"><dt>Copyright year</dt><dd>{{ selected.copyrightYear }}</dd></div>
          </dl>
          <p class="text-sm text-muted">Ask Library staff to locate or borrow this book.</p>
        </div>
      </template>
      <template #footer><UButton label="Close" color="neutral" variant="outline" @click="detailOpen = false" /></template>
    </UModal>
  </div>
</template>

<style scoped>
.public-catalog { min-height:100dvh; display:flex; flex-direction:column; }
.catalog-width { width:min(100%, 100rem); margin-inline:auto; padding-inline:clamp(1rem,3vw,2.5rem); }
.catalog-top { background:var(--ui-bg); border-bottom:1px solid var(--ui-border); }
.catalog-logo { flex:none; object-fit:contain; background:white; border-radius:.5rem; padding:2px; }
.catalog-main { flex:1; min-width:0; display:flex; flex-direction:column; gap:1.25rem; padding-block:clamp(1.25rem,3vw,2rem); }
.catalog-filters { display:grid; gap:.9rem; padding:1rem; background:var(--ui-bg); border:1px solid var(--ui-border); border-radius:.65rem; }
.catalog-search { display:grid; gap:.4rem; min-width:0; }
.catalog-options { display:flex; align-items:end; flex-wrap:wrap; gap:.75rem; }
.catalog-options label { flex:1 1 10rem; max-width:20rem; min-width:0; display:grid; gap:.3rem; font-size:.875rem; font-weight:500; }
.catalog-options select { width:100%; min-height:2.5rem; color:var(--ui-text); background:var(--ui-bg); border:1px solid var(--ui-border-accented); border-radius:.375rem; padding:.5rem; font:inherit; }
.catalog-options select:focus-visible { outline:2px solid var(--ui-primary); outline-offset:2px; }
.catalog-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,25rem),1fr)); gap:1rem; }
.catalog-book { display:flex; align-items:stretch; min-width:0; overflow:hidden; border:1px solid var(--ui-border); border-radius:.65rem; background:var(--ui-bg); }
.catalog-cover { width:7.5rem; flex:none; align-self:stretch; display:flex; align-items:flex-start; justify-content:center; background:color-mix(in srgb,var(--libis-jacket,#303a96) 10%,var(--ui-bg)); padding:.8rem; }
.catalog-cover :deep(.libis-book-cover) { width:100%; }
.catalog-book-copy { display:flex; flex-direction:column; min-width:0; flex:1; padding:1rem; gap:.3rem; }
.catalog-title { font-size:1rem; line-height:1.35; font-weight:650; color:var(--ui-text-highlighted); overflow-wrap:anywhere; }
.catalog-fields, .catalog-detail-fields { display:grid; gap:.6rem; font-size:.875rem; margin-block:.45rem; }
.catalog-fields dt, .catalog-detail-fields dt { font-size:.75rem; color:var(--ui-text-muted); }
.catalog-fields dd, .catalog-detail-fields dd { overflow-wrap:anywhere; margin:0; }
.catalog-detail-fields { grid-template-columns:repeat(2,minmax(0,1fr)); }
.catalog-card-footer { margin-top:auto; padding-top:.5rem; display:flex; align-items:center; flex-wrap:wrap; justify-content:space-between; gap:.25rem; border-top:1px solid var(--ui-border); }
.catalog-pages { display:flex; align-items:center; justify-content:center; flex-wrap:wrap; gap:1rem; }
.catalog-message, .catalog-empty { border:1px solid var(--ui-border); border-radius:.65rem; padding:1rem; background:var(--ui-bg); display:flex; align-items:center; justify-content:space-between; gap:.75rem; flex-wrap:wrap; }
.catalog-empty { flex-direction:column; justify-content:center; min-height:14rem; text-align:center; }
@media(max-width:479px) { .catalog-cover { width:6rem; padding:.6rem; } .catalog-book-copy { padding:.75rem; } .catalog-options label { max-width:none; } }
@media(prefers-reduced-motion:no-preference) { .catalog-book { transition:border-color 150ms ease; } .catalog-book:focus-within,.catalog-book:hover { border-color:color-mix(in srgb,var(--ui-primary) 45%,var(--ui-border)); } }
</style>
