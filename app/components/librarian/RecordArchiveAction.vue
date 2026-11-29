<script setup lang="ts">
const props = defineProps<{ domain: "borrowings" | "returns" | "reservations" | "fines" | "memberships" | "visits" | "faculty-reports" | "registration-requests" | "notifications"; documentId: string; title: string; subtitle?: string; eligible?: boolean }>();
const emit = defineEmits<{ archived: [] }>();
const auth = useAuth();
const toast = useToast();
const open = ref(false);
const saving = ref(false);
const error = ref("");
function show() { error.value = ""; open.value = true; }
async function submit() {
  if (saving.value || !props.documentId || props.eligible === false) return;
  saving.value = true; error.value = "";
  try {
    const response = await auth.authFetch<{ data: { success: boolean } }>(`/api/librarian-archive/${props.domain}/${encodeURIComponent(props.documentId)}/archive`, { method: "POST", body: { data: {} } });
    if (!response.data?.success) throw new Error("Archive was not confirmed by the server.");
    open.value = false;
    toast.add({ title: "Record archived", color: "success", icon: "i-lucide-archive" });
    emit("archived");
  } catch (e) { error.value = auth.getErrorMessage(e); }
  finally { saving.value = false; }
}
</script>
<template>
  <template v-if="documentId && eligible !== false">
    <UDropdownMenu :items="[[{ label: 'Archive record', icon: 'i-lucide-archive', onSelect: show }]]"><UButton icon="i-lucide-ellipsis" color="neutral" variant="ghost" size="sm" square aria-label="Record archive actions" title="Record archive actions" /></UDropdownMenu>
    <UModal v-if="open" :open="open" title="Archive record" :dismissible="!saving" @update:open="value => { if (!saving) open = value; }">
      <template #body>
        <div class="space-y-4">
          <div><p class="font-medium text-highlighted">{{ title }}</p><p v-if="subtitle" class="text-sm text-muted">{{ subtitle }}</p></div>
          <p class="text-sm text-muted">This record will be moved to Archive. Existing library history will be kept.</p>
          <UAlert v-if="error" color="error" variant="soft" title="Could not archive" :description="error" />
        </div>
      </template>
      <template #footer><div class="flex w-full justify-end gap-2"><UButton label="Cancel" color="neutral" variant="outline" :disabled="saving" @click="open = false" /><UButton label="Archive record" icon="i-lucide-archive" :loading="saving" :disabled="saving" @click="submit" /></div></template>
    </UModal>
  </template>
</template>
