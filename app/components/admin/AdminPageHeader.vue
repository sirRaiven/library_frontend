<script setup lang="ts">
import LibrarianReportExport from "~/components/librarian/LibrarianReportExport.vue";
import type { LibrarianExportChoice, ReportPeriod } from "~/utils/librarian-export-choices";
import AppPageHeader from "~/components/shared/AppPageHeader.vue";

const route = useRoute();
const exportPage = computed(() => route.path === "/admin/dashboard" ? "dashboard" : route.path === "/admin/operations" ? "admin-operations" : undefined);
defineProps<{
  eyebrow?: string;
  title: string;
  description?: string;
  icon?: string;
  reportChoices?: LibrarianExportChoice[];
  reportPeriod?: Partial<ReportPeriod>;
  reportDisabled?: boolean;
}>();
</script>

<template>
  <AppPageHeader
    :eyebrow="eyebrow"
    :title="title"
    :description="description"
    :icon="icon || 'i-lucide-shield-check'"
  >
    <template v-if="$slots.actions || exportPage || reportChoices?.length" #actions>
      <LibrarianReportExport v-if="exportPage || reportChoices?.length" :page="exportPage || 'admin-custom'" :choices="reportChoices" :period="reportPeriod" :disabled="reportDisabled" />
      <slot name="actions" />
    </template>
  </AppPageHeader>
</template>
