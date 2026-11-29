<script setup lang="ts">
withDefaults(defineProps<{ newTab?: boolean }>(), { newTab: false });
const links = [
  { label: 'About', to: '/about' },
  { label: 'Terms of Use', to: '/terms' },
  { label: 'Privacy Notice', to: '/privacy' },
];
</script>

<template>
  <nav aria-label="Library information" class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
    <NuxtLink
      v-for="link in links"
      :key="link.to"
      :to="link.to"
      :target="newTab ? '_blank' : undefined"
      :rel="newTab ? 'noopener noreferrer' : undefined"
      :aria-current="$route.path === link.to ? 'page' : undefined"
      class="rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
      exact-active-class="font-semibold text-primary underline"
    >{{ link.label }}</NuxtLink>
    <span v-if="newTab" class="text-xs text-muted">(opens in a new tab)</span>
  </nav>
</template>
