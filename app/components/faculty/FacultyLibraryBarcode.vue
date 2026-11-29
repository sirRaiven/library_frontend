<script setup lang="ts">
const props = defineProps<{ barcode: string; name: string; status: string }>();
const image = ref("");
const error = ref(false);
let revision = 0;
async function render() {
  const current = ++revision;
  image.value = "";
  error.value = false;
  const value = props.barcode;
  if (!import.meta.client || !value || value === "Not provided") return;
  try {
    const { default: JsBarcode } = await import("jsbarcode");
    if (current !== revision) return;
    const canvas = document.createElement("canvas");
    JsBarcode(canvas, value, { format: "CODE128", width: 2, height: 72, margin: 12, displayValue: true, fontSize: 14, background: "#ffffff", lineColor: "#111827" });
    image.value = canvas.toDataURL("image/png");
  } catch { if (current === revision) error.value = true; }
}
onMounted(render);
watch(() => props.barcode, render);
onBeforeUnmount(() => { revision++; });
</script>
<template>
  <UCard :ui="{ body: 'p-4 sm:p-6' }">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="font-semibold text-highlighted">Digital library barcode</h2>
      <UBadge :label="status" :color="status === 'Active' ? 'success' : 'warning'" variant="soft" />
    </div>
    <p class="mt-1 text-sm text-muted">Present this barcode to the librarian for library services. Your profile status and circulation rules still apply.</p>
    <div v-if="image" class="mt-4 rounded-lg border border-default bg-white p-3 text-center text-gray-900">
      <p class="mb-2 text-sm font-semibold">{{ name }}</p>
      <img :src="image" :alt="`Library barcode ${barcode}`" class="mx-auto block h-auto max-w-full" />
    </div>
    <UAlert v-else-if="error || !barcode || barcode === 'Not provided'" class="mt-4" color="warning" variant="soft" title="Barcode unavailable" description="Contact the librarian to verify your library credential." />
    <USkeleton v-else class="mt-4 h-24" />
  </UCard>
</template>
