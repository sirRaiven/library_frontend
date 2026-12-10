<script setup lang="ts">
import type { MobileMenuGroup } from '~/utils/mobile-menu-groups';
const props = withDefaults(defineProps<{ groups: MobileMenuGroup[]; placement?: 'top' | 'bottom'; active?: boolean; label?: string }>(), { placement: 'bottom', active: false, label: 'More' });
const open = ref(false);
const route = useRoute();
const colorMode = useColorMode();
watch(() => route.fullPath, () => { open.value = false; });
let desktop: MediaQueryList | undefined;
function onDesktop(event: MediaQueryListEvent) { if (event.matches) open.value = false; }
onMounted(() => { desktop = window.matchMedia('(min-width: 1024px)'); desktop.addEventListener('change', onDesktop); });
onBeforeUnmount(() => desktop?.removeEventListener('change', onDesktop));
function changeTheme() { colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark'; }
</script>

<template>
  <UPopover v-model:open="open" :content="{ side: placement === 'bottom' ? 'top' : 'bottom', align: placement === 'bottom' ? 'end' : 'start', sideOffset: 8, collisionPadding: 8 }" :ui="{ content: 'z-[60] rounded-xl ring ring-default shadow-lg' }">
    <button v-if="placement === 'bottom'" type="button" class="sncbt-mobile-bottom-nav__item" :class="{ 'sncbt-mobile-bottom-nav__item--active': active || open }" :aria-label="label" :aria-expanded="open" aria-haspopup="dialog">
      <UIcon :name="open ? 'i-lucide-x' : 'i-lucide-menu'" class="size-5" aria-hidden="true" />
      <span class="sncbt-mobile-bottom-nav__label">{{ label }}</span>
    </button>
    <UButton v-else class="lg:hidden size-11" :icon="open ? 'i-lucide-x' : 'i-lucide-menu'" color="neutral" :variant="open ? 'soft' : 'ghost'" square aria-label="Menu" :aria-expanded="open" aria-haspopup="dialog" />
    <template #content>
      <section class="mobile-menu-panel" aria-label="Navigation menu">
        <header class="flex shrink-0 items-center justify-between border-b border-default px-4 py-2">
          <h2 class="text-base font-semibold text-highlighted">Menu</h2>
          <UButton icon="i-lucide-x" color="neutral" variant="ghost" square class="size-11" aria-label="Close menu" @click="open = false" />
        </header>
        <nav class="min-h-0 overflow-y-auto overscroll-contain px-3 py-2" aria-label="More navigation">
          <div v-for="group in groups" :key="group.label" class="mb-3 last:mb-0">
            <h3 class="px-2 pb-1 text-xs font-medium text-muted">{{ group.label }}</h3>
            <div class="grid grid-cols-1 gap-0.5 min-[480px]:grid-cols-2">
              <NuxtLink v-for="item in group.items" :key="item.to" :to="item.to" class="flex min-h-11 min-w-0 items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-elevated focus-visible:outline-2 focus-visible:outline-primary" :class="item.active ? 'bg-primary/10 text-primary font-semibold' : 'text-default'" :aria-current="item.active ? (route.path === item.to ? 'page' : 'location') : undefined" @click="open = false">
                <UIcon :name="item.icon" class="size-5 shrink-0" aria-hidden="true" />
                <span class="min-w-0 flex-1 break-words">{{ item.label }}</span>
                <UIcon v-if="item.active" name="i-lucide-check" class="size-4 shrink-0" aria-hidden="true" />
              </NuxtLink>
            </div>
          </div>
        </nav>
        <footer class="shrink-0 border-t border-default px-3 py-1">
          <UButton :icon="colorMode.value === 'dark' ? 'i-lucide-sun' : 'i-lucide-moon'" color="neutral" variant="ghost" class="min-h-11 w-full justify-start" @click="changeTheme">Change appearance</UButton>
        </footer>
      </section>
    </template>
  </UPopover>
</template>

<style scoped>
.mobile-menu-panel {
  display: flex;
  flex-direction: column;
  width: min(30rem, calc(100vw - 24px));
  max-height: min(34rem, calc(100dvh - 7.5rem - env(safe-area-inset-bottom, 0px)), var(--reka-popover-content-available-height, 100dvh));
  min-width: 0;
  overflow: hidden;
}
</style>
