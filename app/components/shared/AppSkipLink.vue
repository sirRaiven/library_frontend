<script setup lang="ts">
function skipToMain(event: MouseEvent) {
  const main = document.getElementById("main-content");
  if (!main || main.closest("[inert]")) return;
  event.preventDefault();
  main.focus({ preventScroll: true });
  main.scrollIntoView({ block: "start", behavior: "instant" });
}
</script>

<template>
  <a href="#main-content" @click="skipToMain" class="sncbt-skip-link">
    Skip to main content
  </a>
</template>
