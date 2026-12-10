<script setup lang="ts">
import { useAuth } from "~/composables/useAuth";
type Target = { documentId: string; label: string; copy_status: string; condition?: string | null };
const props = defineProps<{ open: boolean; target: Target | null }>();
const emit = defineEmits<{ "update:open": [value: boolean]; saved: [] }>();
const auth = useAuth();
const toast = useToast();
const status = ref("Available");
const condition = ref("Good");
const remarks = ref("");
const saving = ref(false);
const error = ref("");
watch(() => props.open, open => {
  if (!open) return;
  status.value = props.target?.copy_status ?? "Available";
  condition.value = ["New", "Good", "Fair"].includes(props.target?.condition ?? "") ? props.target!.condition! : "Good";
  remarks.value = ""; error.value = "";
});
function close(value: boolean) { if (!saving.value) emit("update:open", value); }
async function submit() {
  if (!props.target || !remarks.value.trim() || saving.value) return;
  saving.value = true; error.value = "";
  try {
    await auth.authFetch(`/api/book-copies/${encodeURIComponent(props.target.documentId)}/condition`, {
      method: "PUT", body: { data: { copy_status: status.value, condition: status.value === "Damaged" ? "Damaged" : condition.value, remarks: remarks.value, expected_status: props.target.copy_status, expected_condition: props.target.condition ?? null } },
    });
    emit("update:open", false); emit("saved");
    toast.add({ title: "Physical copy updated", color: "success", icon: "i-lucide-check-circle" });
  } catch (e) { error.value = auth.getErrorMessage(e); }
  finally { saving.value = false; }
}
</script>
<template>
  <UModal :open="open" title="Update copy condition" :dismissible="!saving" @update:open="close">
    <template #body>
      <div class="space-y-4">
        <p class="font-medium text-highlighted">{{ target?.label }}</p>
        <UFormField label="Copy status" required><USelect v-model="status" :items="['Available', 'Damaged', 'Lost']" class="w-full" :disabled="saving" /></UFormField>
        <UFormField v-if="status === 'Available'" label="Physical condition" required><USelect v-model="condition" :items="['New', 'Good', 'Fair']" class="w-full" :disabled="saving" /></UFormField>
        <p v-else class="text-sm text-muted">{{ status === 'Lost' ? 'The last known condition is retained.' : 'Damaged copies cannot be borrowed.' }}</p>
        <UFormField label="Condition note" required><UTextarea v-model="remarks" :maxlength="1000" :rows="3" placeholder="Describe the change, repair, or recovery" class="w-full" :disabled="saving" /></UFormField>
        <p class="text-xs text-muted">Active loans and reservations must be completed before changing a copy. A replacement must use its own accession number.</p>
        <UAlert v-if="error" color="error" variant="soft" title="Unable to update copy" :description="error" />
      </div>
    </template>
    <template #footer><div class="flex w-full justify-end gap-2"><UButton label="Cancel" color="neutral" variant="outline" :disabled="saving" @click="close(false)" /><UButton label="Save changes" :disabled="!remarks.trim() || saving" :loading="saving" @click="submit" /></div></template>
  </UModal>
</template>
