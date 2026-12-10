<script setup lang="ts">
import LibraryBookCover from "~/components/shared/LibraryBookCover.vue";
import { bookCoverTheme } from "~/utils/book-cover-theme";
const props = defineProps<{
  title: string;
  author: string;
  documentId: string;
  to: string;
  isbn?: string | null;
  category?: string | null;
  callNumber?: string | null;
  cover?: { url: string; alternativeText?: string | null } | null;
  status: string;
  totalCopies: number;
  availableCopies: number;
}>();
const theme = computed(() => bookCoverTheme(null, props.callNumber, props.category));
const availabilityLabel = computed(() => {
  if (props.totalCopies === 0) return "No physical copies";
  if (props.availableCopies === 0) return "No copies available";
  return `${props.availableCopies} of ${props.totalCopies} ${props.totalCopies === 1 ? "copy" : "copies"} available`;
});
</script>

<template>
  <NuxtLink :to="to" class="libis-catalog-card group" :aria-label="`View ${title}, ${availabilityLabel}`">
    <div class="libis-catalog-card__stage" :class="`libis-book-cover--${theme}`">
      <LibraryBookCover :title="title" :author="author" :call-number="callNumber" :category="category" :cover-url="cover?.url" :cover-alt="cover?.alternativeText" />
    </div>
    <div class="libis-catalog-card__content">
      <p v-if="category" class="libis-catalog-card__category">{{ category }}</p>
      <h2 class="libis-catalog-card__title">{{ title }}</h2>
      <p class="libis-catalog-card__author">{{ author }}</p>
      <dl v-if="callNumber || isbn" class="libis-catalog-card__meta">
        <div v-if="callNumber"><dt>Call number</dt><dd>{{ callNumber }}</dd></div>
        <div v-if="isbn"><dt>ISBN</dt><dd>{{ isbn }}</dd></div>
      </dl>
      <div class="libis-catalog-card__footer">
        <span class="libis-catalog-card__availability" :class="availableCopies > 0 ? 'text-success' : totalCopies > 0 ? 'text-warning' : 'text-muted'">
          <UIcon :name="availableCopies > 0 ? 'i-lucide-circle-check' : totalCopies > 0 ? 'i-lucide-clock-3' : 'i-lucide-circle-minus'" class="size-4 shrink-0" />
          {{ availabilityLabel }}
        </span>
        <span class="libis-catalog-card__arrow text-primary" aria-hidden="true"><UIcon name="i-lucide-arrow-right" class="size-5" /></span>
      </div>
    </div>
  </NuxtLink>
</template>
