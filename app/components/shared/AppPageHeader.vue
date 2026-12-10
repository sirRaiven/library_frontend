<script setup lang="ts">
withDefaults(
  defineProps<{
    eyebrow?: string;
    title: string;
    description?: string;
    icon?: string;
  }>(),
  {
    eyebrow: "",
    description: "",
    icon: "i-lucide-library",
  },
);
</script>

<template>
  <header class="sncbt-page-header snclibis-page-heading">
    <div class="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div class="snclibis-page-heading__copy min-w-0">
        <p v-if="eyebrow" class="mb-1 text-xs font-medium text-muted">{{ eyebrow }}</p>
        <h1 class="text-2xl font-semibold tracking-tight text-highlighted sm:text-[1.75rem]">{{ title }}</h1>
        <p v-if="description" class="mt-1.5 max-w-3xl text-sm leading-5 text-muted">{{ description }}</p>
      </div>
      <div v-if="$slots.actions" class="snclibis-page-heading__actions sncbt-action-row sncbt-mobile-stack-actions min-w-0 lg:max-w-[55%] lg:justify-end">
        <slot name="actions" />
      </div>
    </div>
  </header>
</template>
