<script setup lang="ts">
withDefaults(defineProps<{ variant?: "public" | "portal" }>(), { variant: "public" });

const copyrightYear = new Intl.DateTimeFormat("en-PH", {
  year: "numeric",
  timeZone: "Asia/Manila",
}).format(new Date());
</script>

<template>
  <footer class="libis-footer" :class="{ 'libis-footer--portal': variant === 'portal' }">
    <p class="libis-footer__copyright">© {{ copyrightYear }} St. Nicolas College of Business and Technology</p>
  </footer>
</template>
