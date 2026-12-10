<script setup lang="ts">
import { useAuth } from "~/composables/useAuth";
const props = defineProps<{ open: boolean; documentId: string; title: string; initialShelf?: string }>();
const emit = defineEmits<{ "update:open": [value: boolean]; saved: [] }>();
const auth = useAuth(); const toast = useToast(); const options = useLibraryOptions();
const form = reactive({ accession: "", quantity: 1, year: new Date().getFullYear(), shelf: "", condition: "Good", price: "0", remarks: "" });
const saving = ref(false); const error = ref("");
watch(() => props.open, async open => {
  if (!open) return;
  Object.assign(form, { accession: "", quantity: 1, year: new Date().getFullYear(), shelf: props.initialShelf ?? "", condition: "Good", price: "0", remarks: "" });
  error.value = "";
  try { await options.loadOperational(); } catch { error.value = "Unable to load shelf locations."; }
});
const shelves = computed(() => options.shelfLocations.value.filter(item => item.active !== false));
const ready = computed(() => Boolean(props.documentId && shelves.value.some(item => item.value === form.shelf) && Number.isInteger(Number(form.quantity)) && Number(form.quantity) >= 1 && Number(form.quantity) <= 100));
function close(value: boolean) { if (!saving.value) emit("update:open", value); }
async function submit() {
  if (!ready.value || saving.value) return;
  saving.value = true; error.value = "";
  try {
    const result = await auth.authFetch<{ data: unknown[] }>(`/api/books/${encodeURIComponent(props.documentId)}/add-copies`, { method: "POST", body: { data: { accession_number: form.accession.trim(), quantity: form.quantity, inventory_date: form.year, shelf_location: form.shelf, condition: form.condition, price: form.price, remarks: form.remarks } } });
    emit("update:open", false); emit("saved");
    toast.add({ title: "Physical copies added", description: `${result.data.length} copies registered.`, color: "success", icon: "i-lucide-check-circle" });
  } catch (e) { error.value = auth.getErrorMessage(e); }
  finally { saving.value = false; }
}
</script>
<template>
  <UModal :open="open" title="Add physical copies" :dismissible="!saving" @update:open="close">
    <template #body>
      <div class="space-y-4">
        <p class="font-medium text-highlighted">{{ title }}</p>
        <UFormField label="Starting accession number" hint="Optional"><UInput v-model="form.accession" inputmode="numeric" :maxlength="12" placeholder="Assigned automatically if blank" class="w-full" :disabled="saving" /></UFormField>
        <div class="grid grid-cols-2 gap-3">
          <UFormField label="Number of copies" required><UInput v-model.number="form.quantity" type="number" :min="1" :max="100" :disabled="saving" class="w-full" /></UFormField>
          <UFormField label="Inventory year" required><UInput v-model.number="form.year" type="number" :min="1900" :max="new Date().getFullYear() + 1" :disabled="saving" class="w-full" /></UFormField>
        </div>
        <UFormField label="Shelf location" required><USelect v-model="form.shelf" :items="shelves" :loading="options.loading.value" :disabled="saving" class="w-full" /></UFormField>
        <div class="grid grid-cols-2 gap-3">
          <UFormField label="Condition" required><USelect v-model="form.condition" :items="['New', 'Good', 'Fair', 'Damaged']" :disabled="saving" class="w-full" /></UFormField>
          <UFormField label="Price per copy"><UInput v-model="form.price" inputmode="decimal" :disabled="saving" class="w-full" /></UFormField>
        </div>
        <UFormField label="Acquisition note"><UTextarea v-model="form.remarks" :maxlength="1000" :rows="2" placeholder="Optional, including replacement details" :disabled="saving" class="w-full" /></UFormField>
        <p class="text-xs text-muted">New or replacement copies receive their own accession numbers. Existing copy history is not changed.</p>
        <UAlert v-if="error || options.error.value" color="error" variant="soft" title="Unable to add copies" :description="error || options.error.value" />
      </div>
    </template>
    <template #footer><div class="flex w-full justify-end gap-2"><UButton label="Cancel" variant="outline" color="neutral" :disabled="saving" @click="close(false)" /><UButton label="Add copies" :disabled="!ready || saving" :loading="saving" @click="submit" /></div></template>
  </UModal>
</template>
