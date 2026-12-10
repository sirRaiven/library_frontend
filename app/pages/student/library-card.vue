<script setup lang="ts">
import { memberMessage } from "~/utils/member-friendly-copy";

import MemberProfilePhoto from "~/components/shared/MemberProfilePhoto.vue";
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
    <UAlert color="info" variant="soft" icon="i-lucide-id-card" title="Printed library card" description="Bring the library card given to you by the librarian when you borrow or return books." />
    <UAlert v-if="dashboard.error.value" color="error" variant="soft" title="Couldn’t load your membership" :description="memberMessage(dashboard.error.value)" />
    <UButton v-if="dashboard.error.value" label="Retry" icon="i-lucide-refresh-cw" :loading="dashboard.loading.value" @click="refresh" />
    <USkeleton v-else-if="dashboard.loading.value" class="h-48 rounded-lg" />
    <UCard v-else-if="student" :ui="{ body: 'p-4 sm:p-6' }">
      <div class="mb-5 flex items-center gap-3 border-b border-default pb-4">
        <MemberProfilePhoto :photo-url="student.photoUrl" :name="student.fullName" />
        <div class="min-w-0"><h2 class="break-words text-lg font-semibold text-highlighted">{{ student.fullName }}</h2><p class="text-sm text-muted">{{ student.studentNo }}</p></div>
      </div>
      <dl class="grid gap-4 sm:grid-cols-2">
        <div><dt class="text-sm text-muted">Membership status</dt><dd class="mt-1"><StudentStatusBadge :status="member.status" /></dd></div>
        <div><dt class="text-sm text-muted">Library card</dt><dd class="mt-1"><StudentStatusBadge :status="student.libraryCardStatus || 'Not issued'" /></dd></div>
        <div><dt class="text-sm text-muted">Academic year</dt><dd class="mt-1">{{ member.academicYear || 'Not recorded' }}</dd></div>
        <div><dt class="text-sm text-muted">Semester</dt><dd class="mt-1">{{ member.semester || 'Not recorded' }}</dd></div>
        <div><dt class="text-sm text-muted">Enrollment confirmed</dt><dd class="mt-1">{{ member.enrollmentVerified ? 'Yes' : 'Not yet' }}</dd></div>
        <div><dt class="text-sm text-muted">Valid until</dt><dd class="mt-1">{{ date(member.expiryDate) }}</dd></div>
      </dl>
      <p class="mt-5 text-sm text-muted">Visit the Library if you need a new card, a replacement card, or to renew your membership.</p>
    </UCard>
  </div>
</template>
