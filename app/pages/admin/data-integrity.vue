<script setup lang="ts">
definePageMeta({ layout: "admin", middleware: ["admin"], title: "Data Integrity" });
type Status = "PASS" | "REVIEW" | "INFO" | "NOT_RUN";
type Check = { id: string; group: string; label: string; status: Status; affected: number | null; detail: string; samples: {reference:string|null;document_id:string|null}[] };
type IntegrityReport = {generatedAt:string; sampleLimit:number; checks:Check[]};
const auth = useAuth();
const report = ref<IntegrityReport | null>(null);
const loading = ref(false);
const error = ref("");
const filter = ref<"all" | "review" | "pass" | "info">("all");
const selectedId = ref<string | null>(null);
const descriptions: Record<string, { scope: string; unit: string }> = {
  "schema_Columns": {
    "scope": "Compares the 1,076 expected column definitions with the current database, including data types and nullability.",
    "unit": "Unmatched definitions"
  },
  "schema_Foreign keys": {
    "scope": "Compares the 196 expected foreign-key definitions, including referenced columns, actions and validation state.",
    "unit": "Unmatched definitions"
  },
  "schema_Indexes": {
    "scope": "Compares the 321 expected index definitions with the current database.",
    "unit": "Unmatched definitions"
  },
  "loan_member": {
    "scope": "Looks for published borrowing documents with neither a student nor a faculty relationship.",
    "unit": "Matching records"
  },
  "loan_copy": {
    "scope": "Looks for published borrowing documents without a physical-copy relationship.",
    "unit": "Matching records"
  },
  "return_loan": {
    "scope": "Looks for published return documents without a borrowing transaction relationship.",
    "unit": "Matching records"
  },
  "reservation_book": {
    "scope": "Looks for published reservation documents without a book relationship.",
    "unit": "Matching records"
  },
  "reservation_member": {
    "scope": "Looks for published reservations without a direct student or faculty relationship. Historical reservations may require additional evidence.",
    "unit": "Matching records"
  },
  "fine_member": {
    "scope": "Looks for fine documents without either a student or faculty relationship. This does not determine whether a payment was valid.",
    "unit": "Matching records"
  },
  "receipt": {
    "scope": "Finds nonblank official receipt numbers used by more than one distinct fine document. A receipt may legitimately cover multiple fines.",
    "unit": "Receipt groups"
  },
  "available_loan": {
    "scope": "Finds published copies marked Available that have a Borrowed, Overdue or Lost loan linked to any version of the copy.",
    "unit": "Matching copy rows"
  },
  "copy_status": {
    "scope": "Compares status values across versions of each copy, including conflicts between missing and populated status values.",
    "unit": "Copy document groups"
  },
  "copy_book": {
    "scope": "Looks for published physical copies without a book relationship.",
    "unit": "Matching records"
  },
  "accession": {
    "scope": "Finds nonblank accession numbers used by multiple distinct copy documents.",
    "unit": "Accession groups"
  },
  "membership": {
    "scope": "Looks for published library memberships without a student relationship.",
    "unit": "Matching records"
  },
  "account_student": {
    "scope": "Finds unblocked accounts with the Student role that have no linked existing student profile.",
    "unit": "Matching accounts"
  },
  "account_faculty": {
    "scope": "Finds unblocked accounts with the Faculty role that have no linked existing faculty profile.",
    "unit": "Matching accounts"
  },
  "account_librarian": {
    "scope": "Finds unblocked accounts with the Librarian role that have no linked existing librarian profile.",
    "unit": "Matching accounts"
  },
  "visit_snapshot": {
    "scope": "Finds visit records whose recorded member document ID no longer matches a current student or faculty profile. Historical attendance can still be valid.",
    "unit": "Visit rows"
  },
  "archive_targets": {
    "scope": "Finds active, non-permanently-deleted Archive ledger entries with missing targets in the catalog, circulation, membership or visit domains checked by the report.",
    "unit": "Archive entries"
  },
  "preserved_relationships": {
    "scope": "Checks that the recovery evidence for previously detached invalid relationships is retained. The expected minimum is 12 evidence rows.",
    "unit": "Preserved evidence rows"
  },
  "snapshot": {
    "scope": "Counts retained recovery snapshots for borrowing, return, reservation and fine records. The expected minimum is 64 physical rows.",
    "unit": "Preserved evidence rows"
  },
  "cleanup_record": {
    "scope": "Checks that at least one cleanup receipt documenting the previous test-data cleanup is retained.",
    "unit": "Cleanup receipts"
  },
  "allocator": {
    "scope": "Checks that the persistent reference counter table and allocation function exist. It does not test actual allocation, concurrency or rollback.",
    "unit": "Affected count"
  },
  "counter_seed": {
    "scope": "Checks that previously recorded 2026 reference counter minimums remain available for borrowing, returns, reservations and fines.",
    "unit": "Counter categories below baseline or missing"
  },
  "counter_live": {
    "scope": "Compares each kind and year of issued well-formed references with its persistent counter, including draft versions.",
    "unit": "Counter groups below issued maximum or missing"
  },
  "duplicate_brw": {
    "scope": "Finds nonblank borrowing reference numbers assigned to more than one distinct document, including draft versions.",
    "unit": "Reference groups"
  },
  "invalid_brw": {
    "scope": "Finds missing or malformed borrowing references, including draft versions. The expected format is BRW-YYYY followed by a hyphen and at least six digits.",
    "unit": "Matching records"
  },
  "duplicate_ret": {
    "scope": "Finds nonblank return reference numbers assigned to more than one distinct document, including draft versions.",
    "unit": "Reference groups"
  },
  "invalid_ret": {
    "scope": "Finds missing or malformed return references, including draft versions. The expected format is RET-YYYY followed by a hyphen and at least six digits.",
    "unit": "Matching records"
  },
  "duplicate_rsv": {
    "scope": "Finds nonblank reservation reference numbers assigned to more than one distinct document, including draft versions.",
    "unit": "Reference groups"
  },
  "invalid_rsv": {
    "scope": "Finds missing or malformed reservation references, including draft versions. The expected format is RSV-YYYY followed by a hyphen and at least six digits.",
    "unit": "Matching records"
  },
  "duplicate_fin": {
    "scope": "Finds nonblank fine reference numbers assigned to more than one distinct document, including draft versions.",
    "unit": "Reference groups"
  },
  "invalid_fin": {
    "scope": "Finds missing or malformed fine references, including draft versions. The expected format is FIN-YYYY followed by a hyphen and at least six digits.",
    "unit": "Matching records"
  }
};

const checks = computed(() => report.value?.checks ?? []);
const counts = computed(() => ({passed:checks.value.filter(c=>c.status === "PASS").length, review:checks.value.filter(c=>c.status === "REVIEW" || c.status === "NOT_RUN").length, info:checks.value.filter(c=>c.status === "INFO").length}));
const visible = computed(() => checks.value.filter(c => filter.value === "all" || (filter.value === "review" && (c.status === "REVIEW" || c.status === "NOT_RUN")) || (filter.value === "pass" && c.status === "PASS") || (filter.value === "info" && c.status === "INFO")));
const groups = computed(() => [...new Set(visible.value.map(c=>c.group))].map(name=>({name,checks:visible.value.filter(c=>c.group===name)})));
function tone(s: Status) { return s === "PASS" ? "success" as const : s === "REVIEW" || s === "NOT_RUN" ? "warning" as const : "neutral" as const; }
function label(s: Status) { return s === "PASS" ? "Passed" : s === "REVIEW" ? "Review" : s === "NOT_RUN" ? "Not run" : "Information"; }
const selectedCheck = computed(() => checks.value.find(c => c.id === selectedId.value) ?? null);
function closeDetails(open: boolean) { if (!open) selectedId.value = null; }
function scope(c: Check) { return descriptions[c.id]?.scope ?? "Review the diagnostic result and its available evidence."; }
function countLabel(c: Check) { return descriptions[c.id]?.unit ?? "Affected count"; }
function interpretation(c: Check) {
  if (c.status === "NOT_RUN") return "This check could not run because a prerequisite was not met.";
  if (c.status === "PASS") return "This check passed at the time of the scan. It does not certify unrelated records or operations.";
  if (c.status === "INFO") return "This is informational evidence, not necessarily an active defect.";
  return "This check needs investigation. Review the available evidence before changing any records.";
}
function referenceHeading(c: Check) {
  if (c.group === "Schema") return "Database object";
  if (c.id.startsWith("account_")) return "Account ID";
  if (c.id === "archive_targets") return "Archive entry ID";
  if (c.id === "counter_seed" || c.id === "counter_live") return "Counter";
  if (c.id === "receipt") return "Receipt number";
  if (c.group === "Inventory") return "Accession number";
  return "Record reference";
}
function detailHeading(c: Check) {
  if (c.group === "Schema") return "Finding";
  if (c.id === "counter_seed" || c.id === "counter_live") return "Required value";
  if (c.id === "archive_targets") return "Target document ID";
  return "Document ID";
}
function hasSecondColumn(c: Check) {
  return !c.id.startsWith("duplicate_") && c.id !== "receipt" && c.id !== "accession";
}
function formatChecked(value: string) {
  return new Date(value).toLocaleString('en-PH', { timeZone: 'Asia/Manila' });
}
async function run() {
  if (loading.value) return;
  loading.value = true; error.value = ""; report.value = null; selectedId.value = null;
  try {
    const res = await auth.authFetch<{data:IntegrityReport}>("/api/admin-data-integrity/report");
    if (!res?.data || !Array.isArray(res.data.checks) || !res.data.checks.length) throw new Error("Invalid report");
    report.value = res.data; filter.value = "all";
  } catch { error.value = "Unable to complete integrity checks. Verify your administrator session and backend connection, then retry."; }
  finally { loading.value = false; }
}
function exportReport() {
  if (!report.value || loading.value) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(report.value,null,2)],{type:"application/json"}));
  const a=document.createElement("a"); a.href=url; a.download=`SNCBT_Integrity_${report.value.generatedAt.slice(0,10)}.json`; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}
</script>

<template>
  <div class="mx-auto max-w-7xl space-y-5 p-4 sm:p-6">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div><h1 class="text-xl font-semibold text-highlighted flex items-center gap-2"><UIcon name="i-lucide-shield-check" class="size-5 text-primary" />Data Integrity</h1><p class="mt-1 text-sm text-muted">Inspect database structure, record relationships and recovery evidence.</p></div>
      <div class="flex flex-wrap gap-2"><UButton to="/admin/data-management" label="Data Management" variant="outline" color="neutral" icon="i-lucide-database"/><UButton label="Export report" variant="outline" color="neutral" icon="i-lucide-download" :disabled="!report || loading" @click="exportReport"/><UButton label="Run checks" icon="i-lucide-refresh-cw" :loading="loading" :disabled="loading" @click="run"/></div>
    </div>
    <UAlert v-if="error" color="error" variant="soft" icon="i-lucide-circle-alert" title="Checks not completed" :description="error" />
    <div v-if="loading" class="space-y-3" role="status" aria-live="polite"><p class="text-sm text-muted">Running read-only database checks…</p><USkeleton class="h-16 w-full"/><USkeleton class="h-44 w-full"/></div>
    <UCard v-else-if="!report && !error"><div class="py-10 text-center space-y-2"><UIcon name="i-lucide-database" class="size-8 text-muted"/><p class="font-medium">No diagnostic run yet</p><p class="text-sm text-muted">Select Run checks to inspect the current database. No records will be changed.</p></div></UCard>
    <template v-if="report && !loading">
      <p class="text-xs text-muted">Checked {{ new Date(report.generatedAt).toLocaleString('en-PH', { timeZone: 'Asia/Manila' }) }} (Manila)</p>
      <div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <UCard><p class="text-sm text-muted">Passed checks</p><p class="text-2xl font-semibold tabular-nums text-success">{{ counts.passed }}</p></UCard>
        <UCard><p class="text-sm text-muted">Review / not run</p><p class="text-2xl font-semibold tabular-nums text-warning">{{ counts.review }}</p></UCard>
        <UCard><p class="text-sm text-muted">Informational checks</p><p class="text-2xl font-semibold tabular-nums">{{ counts.info }}</p></UCard>
      </div>
      <div class="flex flex-wrap gap-2" aria-label="Filter checks">
        <UButton label="All" color="neutral" :variant="filter==='all'?'solid':'outline'" :aria-pressed="filter==='all'" @click="filter='all'"/>
        <UButton label="Needs review" color="neutral" :variant="filter==='review'?'solid':'outline'" :aria-pressed="filter==='review'" @click="filter='review'"/>
        <UButton label="Passed" color="neutral" :variant="filter==='pass'?'solid':'outline'" :aria-pressed="filter==='pass'" @click="filter='pass'"/>
        <UButton label="Information" color="neutral" :variant="filter==='info'?'solid':'outline'" :aria-pressed="filter==='info'" @click="filter='info'"/>
      </div>
      <p v-if="!visible.length" class="py-6 text-center text-sm text-muted">No checks match this filter.</p>
      <UCard v-for="group in groups" :key="group.name" :ui="{body:'p-0 sm:p-0'}">
        <template #header><h2 class="font-medium">{{ group.name }}</h2></template>
        <div v-for="c in group.checks" :key="c.id" class="border-b border-default last:border-b-0 p-3 sm:p-4">
          <div class="flex flex-wrap items-start justify-between gap-2"><div class="min-w-0 flex-1"><p class="font-medium text-sm text-highlighted">{{ c.label }}</p><p class="text-xs text-muted mt-1">{{ c.detail }}</p></div><div class="flex items-center gap-2"><span v-if="c.affected !== null" class="text-sm tabular-nums">{{ c.affected }}</span><UBadge :color="tone(c.status)" variant="soft">{{ label(c.status) }}</UBadge><UButton label="View" icon="i-lucide-eye" color="neutral" variant="ghost" size="xs" :aria-label="`View ${c.label}`" @click="selectedId = c.id"/></div></div>
        </div>
      </UCard>
      <UModal v-if="selectedCheck" :open="true" :title="selectedCheck.label" description="Integrity check details" :ui="{ content: 'sm:max-w-2xl' }" @update:open="closeDetails">
        <template #body>
          <div v-if="selectedCheck && report" class="space-y-5">
            <dl class="grid grid-cols-2 gap-3 rounded-lg border border-default p-3 text-sm sm:grid-cols-3">
              <div><dt class="text-xs text-muted">Category</dt><dd class="mt-1 font-medium">{{ selectedCheck.group }}</dd></div>
              <div><dt class="text-xs text-muted">Status</dt><dd class="mt-1"><UBadge :color="tone(selectedCheck.status)" variant="soft">{{ label(selectedCheck.status) }}</UBadge></dd></div>
              <div><dt class="text-xs text-muted">{{ countLabel(selectedCheck) }}</dt><dd class="mt-1 font-medium tabular-nums">{{ selectedCheck.affected ?? 'Not available' }}</dd></div>
              <div class="col-span-2 sm:col-span-3"><dt class="text-xs text-muted">Last checked (Manila)</dt><dd class="mt-1">{{ formatChecked(report.generatedAt) }}</dd></div>
            </dl>
            <section class="space-y-1"><h3 class="text-sm font-semibold text-highlighted">What is checked</h3><p class="text-sm text-muted">{{ scope(selectedCheck) }}</p></section>
            <section class="space-y-1"><h3 class="text-sm font-semibold text-highlighted">Result</h3><p class="text-sm text-highlighted">{{ interpretation(selectedCheck) }}</p><p class="text-sm text-muted">{{ selectedCheck.detail }}</p></section>
            <section v-if="selectedCheck.samples.length" class="space-y-2">
              <h3 class="text-sm font-semibold text-highlighted">Record details</h3>
              <p class="text-xs text-muted">Showing {{ selectedCheck.samples.length }} example(s) from the last scan (limit {{ report.sampleLimit }}). Counts may refer to documents, rows or groups.</p>
              <div class="overflow-x-auto rounded-md border border-default">
                <table class="w-full text-left text-sm"><thead class="bg-elevated/50"><tr><th scope="col" class="p-2 font-medium">{{ referenceHeading(selectedCheck) }}</th><th v-if="hasSecondColumn(selectedCheck)" scope="col" class="p-2 font-medium">{{ detailHeading(selectedCheck) }}</th></tr></thead><tbody><tr v-for="(sample,i) in selectedCheck.samples" :key="i" class="border-t border-default"><td class="p-2 break-all">{{ sample.reference ?? '—' }}</td><td v-if="hasSecondColumn(selectedCheck)" class="p-2 break-all">{{ sample.document_id ?? '—' }}</td></tr></tbody></table>
              </div>
            </section>
            <section v-else class="rounded-md border border-default p-3 text-sm text-muted">
              {{ selectedCheck.status === 'PASS' && selectedCheck.affected === 0 ? 'No matching issues were found by this check.' : 'No individual record examples were included in this report. This check may return summary information only.' }}
            </section>
            <p class="text-xs text-muted">Read-only snapshot. Opening this view does not run another check or modify records.</p>
          </div>
        </template>
        <template #footer><div class="flex w-full justify-end"><UButton label="Close" color="neutral" variant="outline" @click="selectedId = null"/></div></template>
      </UModal>
      <p class="text-xs text-muted">Read-only snapshot. Review findings before repairing records. This is not a full operational or security audit.</p>
    </template>
  </div>
</template>
