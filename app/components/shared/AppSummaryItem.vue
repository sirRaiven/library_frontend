<script setup lang="ts">
import { NuxtLink } from "#components";

withDefaults(defineProps<{
  label: string;
  value: string | number;
  description?: string;
  icon?: string;
  tone?: "primary" | "success" | "warning" | "error" | "info" | "neutral";
  loading?: boolean;
  to?: string;
}>(), { description: "", tone: "neutral", loading: false });
</script>

<template>
  <component :is="to ? NuxtLink : 'div'" :to="to" class="snclibis-summary-item" :class="to ? 'snclibis-summary-link focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40' : ''" :aria-busy="loading || undefined">
    <p class="snclibis-summary-label">{{ label }}</p>
    <USkeleton v-if="loading" aria-hidden="true" class="mt-1 h-5 w-12" />
    <p v-else class="snclibis-summary-value" :class="tone === 'error' ? 'text-error' : tone === 'warning' ? 'text-warning' : tone === 'success' ? 'text-success' : 'text-highlighted'">
      {{ value }} <UIcon v-if="to" name="i-lucide-arrow-up-right" class="size-3.5 align-middle text-muted" aria-hidden="true" />
    </p>
    <p v-if="description" class="snclibis-summary-note">{{ description }}</p>
  </component>
</template>
