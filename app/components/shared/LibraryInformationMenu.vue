<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui';

const items: DropdownMenuItem[] = [
  { label: 'About', icon: 'i-lucide-info', to: '/about', target: '_blank', rel: 'noopener noreferrer' },
  { label: 'Terms of Use', icon: 'i-lucide-file-text', to: '/terms', target: '_blank', rel: 'noopener noreferrer' },
  { label: 'Privacy Notice', icon: 'i-lucide-shield-check', to: '/privacy', target: '_blank', rel: 'noopener noreferrer' },
];
</script>

<template>
  <UDropdownMenu :items="items" :content="{ align: 'end', sideOffset: 8 }" :ui="{ content: 'min-w-48' }">
    <UButton
      icon="i-lucide-info"
      color="neutral"
      variant="ghost"
      square
      aria-label="Library information (links open in a new tab)"
      title="Library information"
    />
  </UDropdownMenu>
</template>
