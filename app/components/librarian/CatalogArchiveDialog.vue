<script setup lang="ts">
import { useAuth } from "~/composables/useAuth";

type ArchiveTarget = { domain: "books" | "book-copies"; documentId: string; title: string; subtitle?: string };
const props = defineProps<{ open: boolean; target: ArchiveTarget | null }>();
const emit = defineEmits<{
  "update:open": [value: boolean];
  archived: [target: ArchiveTarget];
}>();
const auth = useAuth();
const toast = useToast();
const saving = ref(false);
const error = ref("");
const isBook = computed(() => props.target?.domain === "books");
const title = computed(() => isBook.value ? "Archive book" : "Archive copy");
watch(() => props.open, (value) => { if (value) error.value = ""; });
function updateOpen(value: boolean) { if (!saving.value) emit("update:open", value); }
async function submit() {
  const target = props.target;
  if (!target || saving.value) return;
  saving.value = true;
  error.value = "";
  try {
    const result = await auth.authFetch<{ data: { success: boolean; copyCount?: number } }>(
      `/api/librarian-archive/${target.domain}/${encodeURIComponent(target.documentId)}/archive`,
      { method: "POST", body: { data: {} } },
    );
    if (!result.data?.success) throw new Error("The record could not be archived.");
    emit("update:open", false);
    toast.add({ title: target.domain === "books" ? "Book archived" : "Copy archived", color: "success", icon: "i-lucide-archive", ...(target.domain === "books" && result.data.copyCount ? { description: `${result.data.copyCount} physical copies archived.` } : {}) });
    emit("archived", target);
  } catch (e) { error.value = auth.getErrorMessage(e); }
  finally { saving.value = false; }
}
</script>

<template>
  <UModal :open="open" :title="title" :dismissible="!saving" @update:open="updateOpen">
    <template #body>
      <div class="space-y-4">
        <div><p class="font-medium text-highlighted">{{ target?.title }}</p><p v-if="target?.subtitle" class="text-sm text-muted">{{ target.subtitle }}</p></div>
        <p class="text-sm text-muted">{{ isBook ? 'This book and its physical copies will be moved to Archive. Existing library history will be kept.' : 'This copy will be moved to Archive. Existing library history will be kept.' }}</p>
        <UAlert v-if="error" color="error" variant="soft" title="Could not archive" :description="error" />
      </div>
    </template>
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton label="Cancel" color="neutral" variant="outline" :disabled="saving" @click="updateOpen(false)" />
        <UButton :label="title" icon="i-lucide-archive" color="primary" :loading="saving" :disabled="!target || saving" @click="submit" />
      </div>
    </template>
  </UModal>
</template>
