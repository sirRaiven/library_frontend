<script setup lang="ts">
import AppViewportSplash from "~/components/shared/AppViewportSplash.vue";
const splashVisible = useState<boolean>("snclibis-viewport-loading", () => true);
const mounted = ref(false);
onMounted(() => { mounted.value = true; });
</script>

<template>
  <UApp>
    <div class="snclibis-app-content" :inert="mounted && splashVisible ? true : undefined" :aria-busy="mounted && splashVisible ? true : undefined">
      <NuxtLayout>
        <NuxtPage />
      </NuxtLayout>
    </div>
    <AppViewportSplash :visible="splashVisible" :booting="!mounted" />
  </UApp>
</template>

<style>
.snclibis-app-content { display: contents; }
</style>
