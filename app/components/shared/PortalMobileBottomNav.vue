<script setup lang="ts">
import PortalMobileMenu from "~/components/shared/PortalMobileMenu.vue";
import type { MobileMenuGroup } from "~/utils/mobile-menu-groups";
export interface PortalMobileNavItem {
  label: string;
  icon: string;
  to: string;
  active?: boolean;
  badge?: string | number;
}

const props = withDefaults(
  defineProps<{
    items: PortalMobileNavItem[];
    moreActive?: boolean;
    groups: MobileMenuGroup[];
    moreLabel?: string;
  }>(),
  {
    moreActive: false,
    moreLabel: "More",
  },
);

const route = useRoute();

</script>

<template>
  <nav
    class="sncbt-mobile-bottom-nav lg:hidden"
    aria-label="Primary mobile navigation"
  >
    <div class="sncbt-mobile-bottom-nav__inner"
      :style="{ gridTemplateColumns: `repeat(${props.items.length + 1}, minmax(0, 1fr))` }">
      <NuxtLink
        v-for="item in props.items"
        :key="item.to"
        :to="item.to"
        class="sncbt-mobile-bottom-nav__item"
        :class="{ 'sncbt-mobile-bottom-nav__item--active': item.active }"
        :aria-label="item.badge !== undefined && String(item.badge) !== '0' ? `${item.label}, ${item.badge}` : item.label"
        :aria-current="item.active ? (route.path === item.to ? 'page' : 'location') : undefined"
      >
        <span class="relative inline-flex">
          <UIcon :name="item.icon" class="size-5" aria-hidden="true" />
          <span
            v-if="item.badge !== undefined && String(item.badge) !== '0'"
            class="sncbt-mobile-bottom-nav__badge"
            aria-hidden="true"
          >
            {{ item.badge }}
          </span>
        </span>
        <span class="sncbt-mobile-bottom-nav__label">{{ item.label }}</span>
      </NuxtLink>

      <PortalMobileMenu :groups="props.groups" :active="props.moreActive" :label="props.moreLabel" placement="bottom" />
    </div>
  </nav>
</template>
