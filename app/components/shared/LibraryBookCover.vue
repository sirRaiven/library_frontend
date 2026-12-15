<script setup lang="ts">
import { bookCoverTheme } from "~/utils/book-cover-theme";
const props = withDefaults(defineProps<{
  title: string;
  author?: string | null;
  callNumber?: string | null;
  classification?: string | null;
  category?: string | null;
  coverUrl?: string | null;
  coverAlt?: string | null;
  anonymousCover?: boolean;
  size?: "card" | "detail";
}>(), { size: "card" });

const theme = computed(() => bookCoverTheme(props.classification, props.callNumber, props.category));
const shelfCode = computed(() => props.classification?.trim() || props.callNumber?.trim().split(/\s+/)[0] || "");
const failedUrl = ref<string | null>(null);
watch(() => props.coverUrl, () => { failedUrl.value = null; });
const hasCover = computed(() => Boolean(props.coverUrl && failedUrl.value !== props.coverUrl));
function onImageError(event: Event) {
  const image = event.currentTarget as HTMLImageElement | null;
  if (image?.getAttribute("src") === props.coverUrl) failedUrl.value = props.coverUrl ?? null;
}
</script>

<template>
  <div class="libis-book-cover" :class="[`libis-book-cover--${theme}`, { 'libis-book-cover--detail': size === 'detail', 'libis-book-cover--photo': hasCover }]">
    <img v-if="hasCover" :key="coverUrl || ''" :crossorigin="anonymousCover ? 'anonymous' : undefined" :src="coverUrl || undefined" :alt="coverAlt || `Cover of ${title}`" class="libis-book-cover__image" :loading="size === 'detail' ? 'eager' : 'lazy'" decoding="async" @error="onImageError">
    <div v-else class="libis-book-cover__jacket" aria-hidden="true">
      <div class="libis-book-cover__mark"><UIcon name="i-lucide-book-open" class="size-5" /><span>SNC-LIBIS</span></div>
      <div class="libis-book-cover__title">{{ title }}</div>
      <div class="libis-book-cover__label"><span v-if="shelfCode">{{ shelfCode }}</span><span v-else>Library collection</span></div>
    </div>
  </div>
</template>
