<script setup lang="ts">
import AppPageLoadingSkeleton from "~/components/shared/AppPageLoadingSkeleton.vue";
import AppSkipLink from "~/components/shared/AppSkipLink.vue";
const { isNavigating: pageLoading } = usePageExperience();
</script>

<template>
  <AppSkipLink />
  <div class="sncbt-public-default-layout relative min-h-dvh bg-[var(--sncbt-canvas)] text-default">
    <AppPageLoadingSkeleton v-if="pageLoading" />
    <div :inert="pageLoading ? true : undefined" :aria-busy="pageLoading" class="libis-route-content" :class="{ 'sncbt-route-content-pending': pageLoading }"><slot /></div>
  </div>
</template>
