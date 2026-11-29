<script setup lang="ts">
definePageMeta({ layout: "student", middleware: ["student"], title: "Membership", roleTitle: "Student" });
const dashboard = useStudentDashboard();
const member = dashboard.membership;
const student = dashboard.student;
function refresh() { void dashboard.refresh().catch(() => {}); }
function date(value: string | null) {
  if (!value) return "Not recorded";
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00+08:00`);
  return Number.isNaN(parsed.getTime()) ? "Not recorded" : new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" }).format(parsed);
}
onMounted(refresh);
</script>
<template>
  <div class="sncbt-page-shell sncbt-member-page sncbt-page-shell-narrow space-y-5">
    <StudentPageHeader eyebrow="Account" title="Membership" description="Check your membership and printed library card status." icon="i-lucide-id-card" />
    <UAlert color="info" variant="soft" icon="i-lucide-id-card" title="Printed library card" description="Present your printed library card issued by the librarian when using library services. Digital student cards are not issued." />
    <UAlert v-if="dashboard.error.value" color="error" variant="soft" title="Membership details unavailable" :description="dashboard.error.value" />
    <UButton v-if="dashboard.error.value" label="Retry" icon="i-lucide-refresh-cw" :loading="dashboard.loading.value" @click="refresh" />
    <USkeleton v-else-if="dashboard.loading.value" class="h-48 rounded-lg" />
    <UCard v-else-if="student">
      <dl class="grid gap-4 sm:grid-cols-2">
        <div><dt class="text-sm text-muted">Membership status</dt><dd class="mt-1 font-semibold">{{ member.status }}</dd></div>
        <div><dt class="text-sm text-muted">Printed card status</dt><dd class="mt-1 font-semibold">{{ student.libraryCardStatus || 'Not issued' }}</dd></div>
        <div><dt class="text-sm text-muted">Academic year</dt><dd class="mt-1">{{ member.academicYear || 'Not recorded' }}</dd></div>
        <div><dt class="text-sm text-muted">Semester</dt><dd class="mt-1">{{ member.semester || 'Not recorded' }}</dd></div>
        <div><dt class="text-sm text-muted">Enrollment verification</dt><dd class="mt-1">{{ member.enrollmentVerified ? 'Verified' : 'Pending' }}</dd></div>
        <div><dt class="text-sm text-muted">Valid until</dt><dd class="mt-1">{{ date(member.expiryDate) }}</dd></div>
      </dl>
      <p class="mt-5 text-sm text-muted">Contact the library for card issuance, replacement, and membership renewal.</p>
    </UCard>
  </div>
</template>
