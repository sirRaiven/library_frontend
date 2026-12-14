<script setup lang="ts">
import { displayText } from "~/utils/display-text";
import { recordListTitle, showRecordReference, recordListMetadata } from "~/utils/record-list-presentation";
import AppDialogFrame from "~/components/shared/AppDialogFrame.vue";
import AdminPageHeader from "~/components/admin/AdminPageHeader.vue";
import type { AdminDataCatalog, AdminDeletionImpact, AdminManagedRecord } from "~/composables/useAdminDataManagement";

definePageMeta({ layout: "admin", middleware: ["admin"], title: "Archive" });

const route = useRoute();
const auth = useAuth();
const api = useAdminDataManagement();
const toast = useToast();
const catalog = ref<AdminDataCatalog | null>(null);
const domainKey = ref("");
const search = ref("");
const records = ref<AdminManagedRecord[]>([]);
const loading = ref(true);
const actionLoading = ref(false);
const page = ref(1);
const meta = reactive({ page: 1, pageSize: 25, pageCount: 1, total: 0 });
const selected = ref<AdminManagedRecord | null>(null);
let listRequest = 0;
const restoreOpen = ref(false);
const deleteOpen = ref(false);
const restoreReason = ref("");
const deleteReason = ref("");
const confirmation = ref("");
const impact = ref<AdminDeletionImpact | null>(null);
const impactLoading = ref(false);

const domains = computed(() => catalog.value?.managed ?? []);
const selectedDomain = computed(() => domains.value.find(item => item.key === domainKey.value));
const deleteReasonValid = computed(() => deleteReason.value.trim().length >= 8);
const confirmationMatches = computed(() => Boolean(
  impact.value?.confirmationPhrase && confirmation.value.trim() === impact.value.confirmationPhrase,
));
const deleteReady = computed(() => Boolean(
  impact.value?.allowed && deleteReasonValid.value && confirmationMatches.value,
));

async function loadCatalog() {
  catalog.value = await api.catalog();
  if (!domainKey.value) domainKey.value = domains.value.find(item => item.key === route.query.domain)?.key ?? domains.value.find(item => item.counts.archived > 0)?.key ?? domains.value[0]?.key ?? "";
}
async function loadRecords() {
  if (!domainKey.value) return;
  const request = ++listRequest;
  loading.value = true;
  records.value = [];
  try {
    const response = await api.list(domainKey.value, { scope: "archived", search: search.value, page: page.value, pageSize: 25 });
    if (request !== listRequest) return;
    records.value = response.data;
    Object.assign(meta, response.meta);
    if (page.value > Math.max(1, meta.pageCount)) page.value = Math.max(1, meta.pageCount);
  } catch (error) {
    toast.add({ title: "Unable to load archive", description: auth.getErrorMessage(error), color: "error" });
  } finally { if (request === listRequest) loading.value = false; }
}
async function refresh() { try { await loadCatalog(); await loadRecords(); } catch (error) { loading.value = false; toast.add({ title: "Unable to load archive", description: auth.getErrorMessage(error), color: "error" }); } }
function openRestore(record: AdminManagedRecord) {
  selected.value = record;
  restoreReason.value = "Restored from Administrator Archive";
  restoreOpen.value = true;
}
async function openDelete(record: AdminManagedRecord) {
  selected.value = record;
  deleteReason.value = "";
  confirmation.value = "";
  impact.value = null;
  deleteOpen.value = true;
  impactLoading.value = true;
  try {
    impact.value = await api.deletionImpact(domainKey.value, record.documentId);
  } catch (error) {
    toast.add({ title: "Unable to calculate deletion impact", description: auth.getErrorMessage(error), color: "error" });
  } finally { impactLoading.value = false; }
}
async function restoreRecord() {
  if (!selected.value || restoreReason.value.trim().length < 8) return;
  actionLoading.value = true;
  try {
    const title = selected.value.title;
    await api.restore(domainKey.value, selected.value.documentId, restoreReason.value.trim());
    restoreOpen.value = false;
    await refresh();
    toast.add({ title: "Record restored", description: `${title} is active again.`, color: "success" });
  } catch (error) {
    toast.add({ title: "Unable to restore record", description: auth.getErrorMessage(error), color: "error" });
  } finally { actionLoading.value = false; }
}
async function permanentlyDelete() {
  if (!selected.value || !impact.value || !deleteReady.value) return;
  actionLoading.value = true;
  try {
    const title = selected.value.title;
    await api.deletePermanently(domainKey.value, selected.value.documentId, {
      reason: deleteReason.value.trim(),
      confirmation: confirmation.value.trim(),
    });
    deleteOpen.value = false;
    await refresh();
    toast.add({ title: "Record permanently deleted", description: `${title} and its listed dependent records were removed.`, color: "success" });
  } catch (error) {
    toast.add({ title: "Permanent deletion failed", description: auth.getErrorMessage(error), color: "error" });
  } finally { actionLoading.value = false; }
}
let timer: ReturnType<typeof setTimeout> | undefined;
watch(search, () => { clearTimeout(timer); timer = setTimeout(() => { page.value = 1; void loadRecords(); }, 300); });
watch(domainKey, () => { page.value = 1; search.value = ""; void loadRecords(); });
watch(page, () => void loadRecords());
onMounted(refresh);
onBeforeUnmount(() => { clearTimeout(timer); listRequest++; });
</script>

<template>
  <div class="sncbt-page-shell sncbt-staff-page space-y-6" :aria-busy="loading || actionLoading">
    <AdminPageHeader title="Archive" description="Restore archived records or permanently remove them after reviewing every affected dependency." icon="i-lucide-archive">
      <template #actions>
        <UButton :to="{ path: '/admin/data-management', query: { domain: domainKey } }" icon="i-lucide-database-zap" color="neutral" variant="outline" label="Manage Active Data" />
      </template>
    </AdminPageHeader>

    <p class="text-sm text-muted">Permanent deletion requires dependency review and confirmation. Protected history cannot be deleted.</p>

    <UCard>
      <div class="grid gap-4 md:grid-cols-[minmax(220px,320px)_1fr]">
        <UFormField label="Data category">
          <USelect v-model="domainKey" :disabled="restoreOpen || deleteOpen || actionLoading" :items="domains.map(d => ({ label: `${d.label} (${d.counts.archived})`, value: d.key }))" value-key="value" label-key="label" class="w-full" aria-label="Select archived data category" />
        </UFormField>
        <UFormField label="Search archived records">
          <UInput v-model="search" icon="i-lucide-search" placeholder="Search this archive…" class="w-full" aria-label="Search archived records" />
        </UFormField>
      </div>
    </UCard>

    <div v-if="loading" class="grid gap-3">
      <USkeleton v-for="n in 4" :key="n" class="h-28 rounded-xl" />
    </div>
    <UCard v-else-if="!records.length" :ui="{ body: 'p-0 sm:p-0' }">
      <AdminEmptyState
        title="No archived records"
        :description="`${selectedDomain?.label || 'This category'} has nothing waiting in the archive.`"
        icon="i-lucide-archive-restore"
        compact
      />
    </UCard>
    <UCard v-else :ui="{ body: 'divide-y divide-default p-4' }">
      <div v-for="record in records" :key="record.documentId" class="py-3 first:pt-0 last:pb-0">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="font-semibold">{{ recordListTitle(domainKey, record.title, record.documentId) }}</h2>
              <UBadge color="neutral" variant="soft">Archived</UBadge>
            </div>
            <p v-if="record.subtitle" class="mt-1 text-sm text-muted">{{ displayText(record.subtitle) }}</p><details v-if="showRecordReference(domainKey, record.title, record.documentId)" class="mt-1 text-xs text-muted"><summary class="cursor-pointer w-fit">Record reference</summary><span class="break-all select-text">{{ record.title }}</span></details>
            <p v-if="recordListMetadata(record.meta, record.subtitle, record.status).length" class="mt-2 text-xs text-muted">{{ recordListMetadata(record.meta, record.subtitle, record.status).join(', ') }}</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <UDropdownMenu :items="[[{ label: 'Restore', icon: 'i-lucide-archive-restore', onSelect: () => openRestore(record) }], [{ label: 'Delete Permanently', icon: 'i-lucide-trash-2', color: 'error', onSelect: () => openDelete(record) }]]"><UButton icon="i-lucide-ellipsis" color="neutral" variant="ghost" square aria-label="Archived record actions" /></UDropdownMenu>
          </div>
        </div>
      </div>
    </UCard>

    <div v-if="meta.pageCount > 1" class="flex justify-center">
      <UPagination v-model:page="page" :total="meta.total" :items-per-page="meta.pageSize" />
    </div>

    <UModal v-model:open="restoreOpen" :dismissible="!actionLoading" :ui="{ content: 'sm:max-w-lg max-h-[90vh] overflow-y-auto' }">
      <template #content>
        <AppDialogFrame
          v-if="selected"
          title="Restore archived record?"
          :description="`Restore ${selected.title}. ${displayText(selected.subtitle)}`"
          icon="i-lucide-archive-restore"
          tone="success"
        >
          <template #actions>
            <UButton label="Cancel" color="neutral" variant="outline" :disabled="actionLoading" @click="() => { restoreOpen = false; }" />
            <UButton label="Restore Record" icon="i-lucide-archive-restore" color="success" :loading="actionLoading"  @click="restoreRecord" />
          </template>
        </AppDialogFrame>
      </template>
    </UModal>

    <UModal v-model:open="deleteOpen" :dismissible="!actionLoading" :ui="{ content: 'sm:max-w-2xl max-h-[90vh] overflow-y-auto' }">
      <template #content>
        <AppDialogFrame
          v-if="selected"
          title="Permanently delete archived record?"
          :description="`Review the impact carefully before permanently removing ${selected.title}. This action cannot be undone.`"
          icon="i-lucide-trash-2"
          tone="error"
        >
          <div v-if="impactLoading" class="space-y-3">
            <USkeleton class="h-20 rounded-lg" />
            <USkeleton class="h-20 rounded-lg" />
          </div>

          <div v-else-if="impact" class="space-y-4">
            <UAlert
              color="error"
              variant="soft"
              icon="i-lucide-triangle-alert"
              title="Permanent deletion"
              :description="`${impact.affectedRecords || 0} related record(s) will also be removed or safely detached.`"
            />

            <div v-if="impact.blockers?.length" class="space-y-2">
              <UAlert
                v-for="blocker in impact.blockers"
                :key="blocker.key"
                color="warning"
                variant="soft"
                icon="i-lucide-shield-alert"
                :title="blocker.label"
                :description="blocker.message"
              />
            </div>

            <div v-if="impact.dependencies?.length" class="space-y-2">
              <div v-for="item in impact.dependencies" :key="item.key" class="flex items-center justify-between rounded-lg border border-default p-3">
                <span class="text-sm">{{ item.label }}</span>
                <UBadge color="warning" variant="soft">{{ item.count }}</UBadge>
              </div>
            </div>

            <ul class="list-disc space-y-1 pl-5 text-sm text-muted">
              <li v-for="note in impact.notes" :key="note">{{ note }}</li>
            </ul>

            <UFormField label="Deletion reason" required description="At least 8 characters. This is recorded in the Audit Trail.">
              <UTextarea v-model="deleteReason" :rows="3" placeholder="Explain why permanent removal is necessary" class="w-full" />
              <template #help>
                <span v-if="deleteReason && !deleteReasonValid" class="text-error">Enter at least 8 characters.</span>
              </template>
            </UFormField>

            <UFormField label="Type the confirmation phrase" required>
              <div class="space-y-2">
                <div class="rounded-lg border border-default bg-elevated px-3 py-2 font-mono text-xs text-highlighted">
                  {{ impact.confirmationPhrase }}
                </div>
                <UInput v-model="confirmation" autocomplete="off" class="w-full font-mono" placeholder="Type the phrase exactly" aria-label="Permanent deletion confirmation phrase" />
                <p v-if="confirmation && !confirmationMatches" class="text-xs text-error">The confirmation phrase must match exactly.</p>
              </div>
            </UFormField>
          </div>

          <UAlert
            v-else
            color="error"
            variant="soft"
            icon="i-lucide-circle-alert"
            title="Deletion impact unavailable"
            description="Close this dialog and try again. Permanent deletion cannot continue until the impact check succeeds."
          />

          <template #actions>
            <UButton label="Keep Archived" color="neutral" variant="outline" :disabled="actionLoading" @click="() => { deleteOpen = false; }" />
            <UButton
              label="Delete Permanently"
              icon="i-lucide-trash-2"
              color="error"
              :loading="actionLoading"
              :disabled="!deleteReady"
              @click="permanentlyDelete"
            />
          </template>
        </AppDialogFrame>
      </template>
    </UModal>
  </div>
</template>
