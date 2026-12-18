<script setup lang="ts">
import { NuxtLink } from "#components";

const props = withDefaults(
  defineProps<{
    label: string;
    value: string | number;
    description?: string;
    icon: string;
    tone?: "primary" | "success" | "warning" | "error" | "info" | "neutral";
    loading?: boolean;
    to?: string;
  }>(),
  {
    description: "",
    tone: "neutral",
    loading: false,
    to: undefined,
  },
);

const toneClasses = computed(() => {
  const map = {
    primary: "bg-primary/10 text-primary ring-primary/15",
    success: "bg-success/10 text-success ring-success/15",
    warning: "bg-warning/10 text-warning ring-warning/15",
    error: "bg-error/10 text-error ring-error/15",
    info: "bg-info/10 text-info ring-info/15",
    neutral: "bg-elevated text-muted ring-default",
  };

  return map[props.tone];
});
</script>

<template>
  <component
    :is="to ? NuxtLink : 'div'"
    :to="to"
    class="sncbt-metric-card group block h-full"
    :class="to ? 'sncbt-card-interactive cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40' : ''"
    :aria-busy="loading || undefined"
  >
    <div class="snclibis-metric-layout flex items-start gap-3">
      <div class="sncbt-icon-tile flex size-10 shrink-0 items-center justify-center rounded-lg" :class="toneClasses" aria-hidden="true">
        <UIcon :name="icon" class="size-5" />
      </div>
      <div class="min-w-0 flex-1">
        <p class="text-sm font-medium leading-5 text-muted">{{ label }}</p>
        <USkeleton v-if="loading" aria-hidden="true" class="mt-2 h-8 w-20" />
        <p v-else class="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-highlighted sm:text-[1.75rem]">{{ value }}</p>
        <p v-if="description" class="mt-1.5 text-xs leading-5 text-muted">{{ description }}</p>
      </div>
      <UIcon v-if="to" name="i-lucide-chevron-right" class="mt-0.5 size-4 shrink-0 text-muted" aria-hidden="true" />
    </div>
  </component>
</template>
