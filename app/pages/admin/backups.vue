<script setup lang="ts">
definePageMeta({ layout: "admin", middleware: ["admin"], title: "Backup & Recovery" });
type Settings = { enabled: boolean; time: string; retentionDays: number };
type Job = { kind: string; status: string | null; code: string | null; requestedAt: string | null; finishedAt: string | null; startedAt: string | null };
type Backup = { id: string; createdAt: string | null; verifiedAt: string | null; bytes: number; files: number; verification: string; offsite: string };
type Status = { configured: boolean; settings: Settings; heartbeat: string | null; running: Job | null; lastJob: Job | null; pending: Job | null; history: Backup[]; hooksConfigured: boolean; offsiteConfigured: boolean };
const auth = useAuth();
const toast = useToast();
const status = ref<Status | null>(null);
const loading = ref(false);
const saving = ref(false);
const requesting = ref(false);
const error = ref("");
const form = reactive<Settings>({ enabled: false, time: "02:00", retentionDays: 30 });
const confirmOpen = ref(false);
let timer: ReturnType<typeof setInterval> | undefined;
const workerStale = computed(() => !status.value?.heartbeat || Date.now() - Date.parse(status.value.heartbeat) > 5 * 60_000);
const active = computed(() => !!(status.value?.pending || status.value?.running));
const latest = computed(() => status.value?.history.find(b => b.verification === "verified"));
const valid = computed(() => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(form.time) && Number.isInteger(form.retentionDays) && form.retentionDays >= 7 && form.retentionDays <= 365);
const dirty = computed(() => !!status.value && JSON.stringify(form) !== JSON.stringify(status.value.settings));
const codes: Record<string,string> = { COMPLETED:"Operation completed.", OFFLINE_WINDOW_REQUIRED:"Waiting for a coordinated maintenance window or an MIS offline run.", OFFSITE_COPY_FAILED:"Primary backup verified, but off-site replication failed.", MAINTENANCE_HOOK_FAILED:"Maintenance or service restart hook failed. Contact MIS.", RECOVERY_TOOL_FAILED:"Backup or verification failed. MIS should inspect the worker and PostgreSQL configuration." };
function message(job: Job) { return codes[job.code ?? ""] || (job.status === "failed" ? "Operation failed. Contact MIS." : "Review the backup worker status."); }
function date(value?: string | null) { return value ? new Intl.DateTimeFormat("en-PH", {dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Manila"}).format(new Date(value)) : "Not available"; }
function size(value: number) { if (value >= 1024**3) return `${(value/1024**3).toFixed(2)} GB`; if (value >= 1024**2) return `${(value/1024**2).toFixed(1)} MB`; return `${(value/1024).toFixed(1)} KB`; }
function pastRetention(b: Backup) { return !!b.createdAt && Date.now() - Date.parse(b.createdAt) > (status.value?.settings.retentionDays ?? 30) * 86400000; }
async function refresh() {
  if (loading.value || saving.value) return;
  loading.value = true;
  try { const wasDirty = dirty.value; const response = await auth.authFetch<{data:Status}>("/api/admin-system/backups", {method:"GET",cache:"no-store"}); status.value = response.data; if (!wasDirty) Object.assign(form,response.data.settings); error.value = ""; }
  catch (e) { error.value = auth.getErrorMessage(e); }
  finally { loading.value = false; }
}
async function save() {
  if (!valid.value || saving.value) return;
  saving.value = true;
  try { const response = await auth.authFetch<{data:Settings}>("/api/admin-system/backups/settings",{method:"PATCH",body:{...form}}); if(status.value) status.value.settings = response.data; Object.assign(form,response.data); toast.add({title:"Backup schedule saved",color:"success"}); }
  catch (e) { toast.add({title:"Unable to save schedule",description:auth.getErrorMessage(e),color:"error"}); }
  finally { saving.value = false; }
}
async function request(kind: "backup" | "verify", id?: string) {
  if (requesting.value || active.value) return;
  requesting.value = true;
  try { await auth.authFetch("/api/admin-system/backups/requests",{method:"POST",body:{kind,...(id?{backupId:id}:{})}}); confirmOpen.value = false; toast.add({title:"Request queued",description:"The server-side worker will process it when eligible.",color:"success"}); await refresh(); }
  catch (e) { toast.add({title:"Unable to queue request",description:auth.getErrorMessage(e),color:"error"}); }
  finally { requesting.value = false; }
}
onMounted(()=>{void refresh();timer=setInterval(()=>{if(!document.hidden)void refresh();},15000);});
onUnmounted(()=>{if(timer)clearInterval(timer);});
</script>
<template>
  <div class="sncbt-page-shell space-y-5 sm:space-y-6">
    <AdminPageHeader eyebrow="System &amp; Security" title="Backup &amp; Recovery" description="Protect library records and uploaded files, and review recovery readiness." icon="i-lucide-database-backup">
      <template #actions><UButton label="Refresh" icon="i-lucide-refresh-cw" color="neutral" variant="outline" :loading="loading" @click="refresh"/><UButton label="Create backup" icon="i-lucide-plus" :disabled="!status?.configured || active || !!error" @click="confirmOpen = true"/></template>
    </AdminPageHeader>
    <UAlert v-if="error" color="error" variant="soft" title="Unable to load backup status" :description="error"/>
    <USkeleton v-if="loading && !status" class="h-32 rounded-lg"/>
    <UAlert v-else-if="status && !status.configured" color="warning" variant="soft" icon="i-lucide-settings" title="Backup worker not configured" description="MIS must configure protected storage and a server-side worker before backups can be requested."/>
    <template v-else-if="status?.configured">
      <UCard :ui="{body:'space-y-4'}">
        <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div class="min-w-0"><p class="text-xs text-muted">Latest verified backup</p><p class="mt-1 text-sm font-semibold break-words">{{ date(latest?.createdAt) }}</p></div>
          <div class="min-w-0"><p class="text-xs text-muted">Worker last reported</p><p class="mt-1 text-sm font-semibold break-words">{{ date(status.heartbeat) }}</p></div>
          <div><p class="text-xs text-muted">Schedule</p><p class="mt-1 text-sm font-semibold">{{ status.settings.enabled ? `Daily · ${status.settings.time} PHT` : 'Disabled' }}</p></div>
          <div><p class="text-xs text-muted">Off-site copy</p><p class="mt-1 text-sm font-semibold">{{ !status.offsiteConfigured ? 'Not configured' : latest?.offsite === 'verified' ? 'Verified' : 'Not verified' }}</p></div>
        </div>
        <UAlert v-if="workerStale && !status.running" color="warning" variant="soft" title="Worker has not reported recently" description="Check the external scheduler or ask MIS to run the worker."/>
        <UAlert v-if="status.running || status.pending" color="info" variant="soft" icon="i-lucide-clock" :title="status.running ? 'Operation in progress' : 'Request waiting for worker'" :description="status.running ? 'The last reported operation may require MIS inspection if the worker stopped unexpectedly.' : 'A backup requires a coordinated maintenance window.'"/>
        <UAlert v-if="status.lastJob" :color="status.lastJob.status === 'failed' ? 'error' : status.lastJob.status === 'warning' ? 'warning' : 'success'" variant="soft" :title="`Last operation: ${status.lastJob.status}`" :description="`${message(status.lastJob)} ${date(status.lastJob.finishedAt)}`"/>
      </UCard>
      <UCard :ui="{body:'space-y-4'}">
        <template #header><div><h2 class="font-semibold">Backup schedule</h2><p class="text-sm text-muted">Daily schedule uses Philippine time. The deployment worker must run regularly.</p></div></template>
        <UCheckbox v-model="form.enabled" label="Enable scheduled backups"/>
        <div class="grid gap-4 sm:grid-cols-2">
          <UFormField label="Daily time (PHT)"><UInput v-model="form.time" type="time" class="w-full" /></UFormField>
          <UFormField label="Retention review (days)" help="Marks old backups for MIS review; no automatic deletion."><UInput v-model.number="form.retentionDays" type="number" :min="7" :max="365" class="w-full"/></UFormField>
        </div>
        <UAlert v-if="!status.hooksConfigured" color="warning" variant="soft" title="Maintenance hooks not reported" description="Scheduled backups require MIS-configured stop/start hooks or an explicitly offline worker run. Maintenance mode alone does not stop every writer."/>
        <div class="flex flex-wrap justify-end gap-2"><UButton label="Save schedule" :disabled="!valid || !dirty || !!error" :loading="saving" @click="save"/></div>
      </UCard>
      <UCard :ui="{body:'p-0 sm:p-0'}">
        <template #header><div><h2 class="font-semibold">Backup history</h2><p class="text-sm text-muted">Up to 100 recorded backup sets. Verification checks integrity, not successful restoration.</p></div></template>
        <div v-if="!status.history.length" class="p-6 text-center text-sm text-muted">No completed backup has been recorded by the worker.</div>
        <div v-else class="divide-y divide-default">
          <div v-for="b in status.history" :key="b.id" class="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div class="min-w-0 flex-1"><p class="font-medium text-sm">{{ date(b.createdAt) }}</p><p class="text-xs text-muted break-all">{{ b.id }}</p><p class="mt-1 text-xs text-muted">{{ size(b.bytes) }} · {{ b.files }} files · Checked {{ date(b.verifiedAt) }}</p></div>
            <div class="flex flex-wrap items-center gap-2"><UBadge :color="b.verification === 'verified' ? 'success' : 'error'" variant="soft">{{ b.verification }}</UBadge><UBadge v-if="b.offsite !== 'not-configured'" :color="b.offsite === 'verified' ? 'success' : 'warning'" variant="soft">Off-site {{ b.offsite }}</UBadge><UBadge v-if="pastRetention(b)" color="warning" variant="outline">Retention review</UBadge><UButton label="Verify" icon="i-lucide-shield-check" color="neutral" variant="outline" size="sm" :disabled="active || requesting || !!error" @click="request('verify',b.id)"/></div>
          </div>
        </div>
      </UCard>
      <UCard><h2 class="font-semibold">Recovery management</h2><p class="mt-2 text-sm text-muted">MIS restores a verified backup into an isolated PostgreSQL database and media directory using the Phase 11 recovery tool. The portal never overwrites the live database or uploads. Coordinate recovery and cutover with MIS.</p><UButton class="mt-3" label="System &amp; Maintenance" color="neutral" variant="outline" to="/admin/system-health" icon="i-lucide-server-cog"/></UCard>
    </template>
    <UModal v-model:open="confirmOpen" title="Queue a backup?" description="The worker creates a verified database and media backup during a coordinated maintenance window."><template #footer><div class="flex flex-wrap justify-end gap-2 w-full"><UButton label="Cancel" color="neutral" variant="outline" @click="confirmOpen = false"/><UButton label="Queue backup" :loading="requesting" :disabled="active" @click="request('backup')"/></div></template></UModal>
  </div>
</template>
