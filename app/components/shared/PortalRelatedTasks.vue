<script setup lang="ts">
import { relatedTasks, type PortalRole } from "~/utils/portal-task-navigation";
const props = defineProps<{ role: PortalRole }>();
const route = useRoute();
const group = computed(() => relatedTasks(props.role, route.path));
</script>
<template>
  <nav v-if="group" :aria-label="group.label" class="sncbt-related-tasks">
    <div class="sncbt-related-tasks__links">
      <NuxtLink v-for="item in group.items" :key="item.to" :to="item.to" :class="{ 'is-current': item.active }" :aria-current="item.active ? (route.path === item.to ? 'page' : 'location') : undefined">
        <UIcon :name="item.icon" class="size-4 shrink-0" aria-hidden="true" />
        {{ item.label }}
      </NuxtLink>
    </div>
  </nav>
</template>
