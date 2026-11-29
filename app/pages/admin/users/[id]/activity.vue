<script setup lang="ts">
definePageMeta({ layout: false, middleware: ["admin"] });
const route = useRoute();
await navigateTo(`/admin/users/${encodeURIComponent(String(route.params.id))}`, { replace: true, redirectCode: 301 });
</script>
<template><div /></template>
