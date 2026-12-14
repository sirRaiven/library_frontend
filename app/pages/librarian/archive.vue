<script setup lang="ts">
import { recordListTitle, showRecordReference } from "~/utils/record-list-presentation";
import AppDataSkeleton from "~/components/shared/AppDataSkeleton.vue";
definePageMeta({ layout: "librarian", title: "Archive" });
const categories = [{"label": "Books", "value": "books"}, {"label": "Physical copies", "value": "book-copies"}, {"label": "Reservations", "value": "reservations"}, {"label": "Borrowing records", "value": "borrowings"}, {"label": "Return records", "value": "returns"}, {"label": "Membership history", "value": "memberships"}, {"label": "Fines and payments", "value": "fines"}, {"label": "Library visits", "value": "visits"}, {"label": "Faculty book reports", "value": "faculty-reports"}, {"label": "Registration requests", "value": "registration-requests"}, {"label": "Notifications", "value": "notifications"}] as const;
type Domain = typeof categories[number]["value"];
type RecordRow = { documentId: string; title: string; subtitle: string; status: string; archived: boolean; canArchive: boolean; canDelete: boolean };
type Action = "archive" | "restore" | "purge";
const route = useRoute();
const auth = useAuth();
const toast = useToast();
const domain = ref<Domain>(categories.find(item => item.value === route.query.domain)?.value ?? "books");
const isCatalog = computed(() => domain.value === "books" || domain.value === "book-copies");
const scope = ref(route.query.scope === "active" ? "active" : "archived");
const target = ref(typeof route.query.target === "string" ? route.query.target : "");
const search = ref("");
const page = ref(1);
const total = ref(0);
const pageCount = ref(1);
const rows = ref<RecordRow[]>([]);
const loading = ref(true);
const error = ref("");
let request = 0;

const dialog = ref(false);
const selected = ref<RecordRow | null>(null);
const action = ref<Action>("archive");
const confirmation = ref("");
const saving = ref(false);
const checking = ref(false);
const allowed = ref(false);
const blockers = ref<string[]>([]);
const copyCount = ref(0);
const actionError = ref("");
let checkRequest = 0;
const title = computed(() => action.value === "purge" ? "Permanently delete" : action.value === "restore" ? "Restore record" : "Archive record");
const canSubmit = computed(() => Boolean(selected.value) && !saving.value && !checking.value && (action.value !== "purge" || allowed.value && confirmation.value === "DELETE"));
function endpoint(id?: string) { return `/api/librarian-archive/${domain.value}${id ? `/${encodeURIComponent(id)}` : ""}`; }
async function load() {
  const sequence = ++request; loading.value = true; error.value = "";
  try {
    const response = await auth.authFetch<{data: RecordRow[]; meta: {total: number; pageCount: number}}>(endpoint(), { query: { scope: scope.value, search: search.value.trim(), page: page.value, ...(target.value ? { target: target.value } : {}) } });
    if (sequence !== request) return;
    rows.value = response.data; total.value = response.meta.total; pageCount.value = Math.max(1, response.meta.pageCount);
    if (page.value > pageCount.value) page.value = pageCount.value;
  } catch (e) { if (sequence === request) { rows.value = []; total.value = 0; error.value = auth.getErrorMessage(e); } }
  finally { if (sequence === request) loading.value = false; }
}
function changeScope(value: string) { target.value = ""; scope.value = value; page.value = 1; void load(); }
function changeDomain(value: Domain) { target.value = ""; domain.value = value; page.value = 1; void load(); }
function searchRecords() { target.value = ""; page.value = 1; void load(); }
async function openAction(row: RecordRow, mode: Action) {
  const seq = ++checkRequest;
  selected.value = row; action.value = mode; confirmation.value = ""; actionError.value = ""; blockers.value = []; copyCount.value = 0; allowed.value = false; checking.value = mode === "purge"; dialog.value = true;
  if (mode !== "purge") return;
  try {
    const result = await auth.authFetch<{ data: { allowed: boolean; reasons: string[]; copyCount?: number } }>(`${endpoint(row.documentId)}/impact`);
    if (seq === checkRequest) { allowed.value = result.data.allowed; blockers.value = result.data.reasons; copyCount.value = result.data.copyCount ?? 0; }
  } catch (e) { if (seq === checkRequest) actionError.value = auth.getErrorMessage(e); }
  finally { if (seq === checkRequest) checking.value = false; }
}
async function submit() {
  if (!canSubmit.value || !selected.value) return;
  saving.value = true; actionError.value = "";
  try {
    const result = await auth.authFetch<{ data: { success: boolean; copyCount?: number } }>(`${endpoint(selected.value.documentId)}/${action.value}`, { method: "POST", body: { data: { confirmation: confirmation.value } } });
    toast.add({ title: action.value === "purge" ? "Record deleted" : action.value === "archive" ? "Record archived" : "Record restored", color: "success", ...(domain.value === "books" && result.data.copyCount ? { description: `${result.data.copyCount} physical copies included.` } : {}) });
    dialog.value = false; target.value = ""; await load();
  } catch (e) { actionError.value = auth.getErrorMessage(e); }
  finally { saving.value = false; }
}
watch(page, () => { if (!target.value) void load(); });
watch(() => route.fullPath, () => { domain.value = categories.find(item => item.value === route.query.domain)?.value ?? "books"; scope.value = route.query.scope === "active" ? "active" : "archived"; target.value = typeof route.query.target === "string" ? route.query.target : ""; page.value = 1; search.value = ""; void load(); });
onMounted(load);
</script>
<template>
  <UContainer class="sncbt-page-shell sncbt-staff-page sncbt-specialist-page space-y-4">
    <LibrarianPageHeader title="Archive" eyebrow="History & Notices" icon="i-lucide-archive">
    </LibrarianPageHeader>
    <UCard>
      <div class="space-y-4">
        <div class="flex items-center gap-5 border-b border-default" role="group" aria-label="Record status">
          <button type="button" :disabled="dialog || saving" :aria-pressed="scope === 'archived'" class="border-b-2 px-1 pb-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" :class="scope === 'archived' ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-highlighted'" @click="changeScope('archived')">Archived</button>
          <button type="button" :disabled="dialog || saving" :aria-pressed="scope === 'active'" class="border-b-2 px-1 pb-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" :class="scope === 'active' ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-highlighted'" @click="changeScope('active')">Active records</button>
        </div>
        <div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <UFormField label="Record category" class="sm:col-span-2"><USelect :model-value="domain" :disabled="dialog || saving" :items="[...categories]" value-key="value" class="w-full" @update:model-value="changeDomain" /></UFormField>
          <UFormField label="Search records"><UInput v-model="search" placeholder="Search records" icon="i-lucide-search" class="w-full" @keydown.enter.prevent="searchRecords" /></UFormField>
          <UButton label="Search" icon="i-lucide-search" color="neutral" variant="outline" @click="searchRecords" />
        </div>
        <UButton v-if="target" label="Show all records" variant="link" color="neutral" @click="searchRecords" />
        <UAlert v-if="error" color="error" variant="soft" title="Could not load records" :description="error" />
        <AppDataSkeleton v-else-if="loading" variant="table" :rows="5" label="Loading archive" />
        <div v-else-if="!rows.length" class="py-10 text-center text-muted">{{ scope === 'archived' ? 'No archived records found.' : 'No matching records found.' }}</div>
        <div v-else class="divide-y divide-default">
          <div v-for="row in rows" :key="row.documentId" class="flex flex-wrap items-center gap-3 py-3">
            <div class="min-w-0 flex-1"><p class="font-medium text-highlighted break-words">{{ recordListTitle(domain, row.title, row.documentId) }}</p><p v-if="row.subtitle" class="text-sm text-muted break-words">{{ row.subtitle }}</p><details v-if="showRecordReference(domain, row.title, row.documentId)" class="mt-1 text-xs text-muted"><summary class="cursor-pointer w-fit">Record reference</summary><span class="break-all select-text">{{ row.title }}</span></details></div>
            <UBadge v-if="!row.archived" color="neutral" variant="soft">{{ row.status }}</UBadge>
            <div class="flex flex-wrap gap-2">
              <UDropdownMenu :items="row.archived ? [[{ label: 'Restore', icon: 'i-lucide-archive-restore', onSelect: () => openAction(row, 'restore') }], ...(row.canDelete ? [[{ label: 'Delete permanently', icon: 'i-lucide-trash-2', color: 'error' as const, onSelect: () => openAction(row, 'purge') }]] : [])] : [[{ label: 'Archive record', icon: 'i-lucide-archive', disabled: !row.canArchive, onSelect: () => openAction(row, 'archive') }]]">
                <UButton icon="i-lucide-ellipsis" color="neutral" variant="ghost" square aria-label="Record actions" />
              </UDropdownMenu>
            </div>
          </div>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 border-t border-default pt-3"><span class="text-sm text-muted">{{ total }} records</span><UPagination v-if="!target && pageCount > 1" v-model:page="page" :total="total" :items-per-page="20" /></div>
      </div>
    </UCard>
    <UModal v-model:open="dialog" :title="title" :dismissible="!saving">
      <template #body>
        <div class="space-y-4">
          <div><p class="font-medium">{{ selected?.title }}</p><p class="text-sm text-muted">{{ selected?.subtitle }}</p></div>
          <p v-if="action === 'archive'" class="text-sm text-muted">{{ domain === "books" ? "This book and its physical copies will be removed from the collection. Loan and reservation history will be kept." : isCatalog ? "This copy will be removed from the collection." : "This record will be archived. Its history is kept." }}</p>
          <p v-else-if="action === 'restore'" class="text-sm text-muted">{{ domain === "books" ? "This book and the copies archived with it will return to their previous status." : "The record will return to its previous status." }}</p>
          <template v-else>
            <p v-if="checking" role="status" class="text-sm text-muted">Checking related records…</p>
            <UAlert v-else-if="blockers.length" color="warning" variant="soft" title="This record cannot be deleted" :description="blockers.join(' ')" />
            <UAlert v-else-if="allowed" color="warning" variant="soft" title="This cannot be undone"  :description="domain === 'books' ? `This book and ${copyCount} physical ${copyCount === 1 ? 'copy' : 'copies'} will be permanently deleted. Remove old barcode labels.` : 'This copy will be permanently deleted. Remove its old barcode label.'" />
            <UFormField v-if="allowed" label="Type DELETE to confirm"><UInput v-model="confirmation" autocomplete="off" class="w-full" /></UFormField>
          </template>
          <UAlert v-if="actionError" color="error" variant="soft" title="Could not complete the action" :description="actionError" />
        </div>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-2"><UButton label="Cancel" color="neutral" variant="outline" :disabled="saving" @click="dialog = false" /><UButton :label="title" :color="action === 'purge' ? 'error' : 'primary'" :loading="saving" :disabled="!canSubmit" @click="submit" /></div>
      </template>
    </UModal>
  </UContainer>
</template>
