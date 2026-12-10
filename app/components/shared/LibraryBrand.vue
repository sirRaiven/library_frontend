<script setup lang="ts">
withDefaults(defineProps<{ caption?: string; collapsed?: boolean }>(), {
  caption: 'Integrated library services',
  collapsed: false,
});
</script>

<template>
  <div class="snclibis-brand" :class="{ 'snclibis-brand--collapsed': collapsed }">
    <img src="/sncbt-library-logo.png" alt="" width="44" height="44" class="snclibis-brand__logo" decoding="async" draggable="false" />
    <div v-if="!collapsed" class="min-w-0">
      <p class="snclibis-brand__name">SNC-LIBIS</p>
      <p class="snclibis-brand__caption">{{ caption }}</p>
    </div>
    <span v-else class="sr-only">SNC-LIBIS — {{ caption }}</span>
  </div>
</template>
