<script setup lang="ts">
import { resolveStudentRecordPhotoUrl } from "~/utils/student-record-photo";
const props = defineProps<{ photoUrl?: string | null; name?: string | null; size?: "compact" | "profile" | "avatar" | "avatar-md" }>();
const config = useRuntimeConfig();
const source = computed(() => resolveStudentRecordPhotoUrl(props.photoUrl, String(config.public.strapiUrl)));
const failed = ref<string | null>(null);
watch(source, () => { failed.value = null; });
const initials = computed(() => (props.name || "Member").trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => Array.from(part)[0]?.toUpperCase()).join("") || "M");
function markUnavailable(event: Event) {
  const image = event.currentTarget as HTMLImageElement;
  if (image.getAttribute("src") === source.value) failed.value = source.value;
}
</script>
<template>
  <div class="libis-member-photo" :class="{ 'libis-member-photo--profile': size === 'profile', 'libis-member-photo--avatar': size === 'avatar' || size === 'avatar-md', 'libis-member-photo--avatar-md': size === 'avatar-md' }">
    <img v-if="source && failed !== source" :key="source" crossorigin="anonymous" :src="source" :alt="`Profile photo of ${name || 'member'}`" width="128" height="128" decoding="async" @error="markUnavailable" />
    <span v-else role="img" :aria-label="`Profile photo unavailable for ${name || 'member'}`">{{ initials }}</span>
  </div>
</template>

<style scoped>
.libis-member-photo.libis-member-photo--avatar {
  width: 1.75rem; height: 1.75rem; border-radius: 9999px;
  font-size: .75rem; line-height: 1; border: 0;
  background: var(--ui-bg-elevated); color: var(--ui-text-muted);
}
.libis-member-photo.libis-member-photo--avatar-md { width: 2rem; height: 2rem; }
.libis-member-photo--avatar img { border-radius: inherit; }
</style>
