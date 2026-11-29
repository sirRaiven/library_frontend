<script setup lang="ts">
definePageMeta({ layout: false, middleware: ["admin"] });
await navigateTo("/admin/dashboard", { replace: true, redirectCode: 301 });
</script>
<template><div /></template>
