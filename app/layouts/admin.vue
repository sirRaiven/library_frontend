<script setup lang="ts">
import PortalMobileBottomNav from "~/components/shared/PortalMobileBottomNav.vue";
import PortalRelatedTasks from "~/components/shared/PortalRelatedTasks.vue";
import { mobileNavigation } from "~/utils/portal-task-navigation";
import LibraryInformationMenu from '~/components/shared/LibraryInformationMenu.vue';
import AppPageLoadingSkeleton from "~/components/shared/AppPageLoadingSkeleton.vue";
import PortalBreadcrumbs from "~/components/shared/PortalBreadcrumbs.vue";
import AppSkipLink from "~/components/shared/AppSkipLink.vue";
import AppSignOutModal from "~/components/shared/AppSignOutModal.vue";
import SystemMaintenanceBanner from "~/components/shared/SystemMaintenanceBanner.vue";
import { appLogger } from "~/utils/app-logger";
import type {
  DropdownMenuItem,
  NavigationMenuItem,
} from "@nuxt/ui";

const route = useRoute();
const mobileNavigationItems = computed(() => mobileNavigation("admin", route.path));
const mobileMoreActive = computed(() => !mobileNavigationItems.value.some(item => item.active));
const { isNavigating: pageLoading } = usePageExperience();
const auth = useAuth();
const maintenance = useSystemMaintenance();
const monitoring = usePortalMonitoring();


const { sidebarOpen, sidebarMenu, openSidebar, onSidebarLinkClick } =
  usePortalSidebar();
const sidebarCollapsed = ref(false);
const logoutOpen = ref(false);
const loggingOut = ref(false);

const userName = computed(() =>
  auth.user.value?.username || "Administrator",
);
const userEmail = computed(() =>
  auth.user.value?.email || "System administration account",
);
const userRole = computed(() =>
  auth.role.value === "super-administrator"
    ? "Super Administrator"
    : "Administrator",
);
const userInitials = computed(() => {
  const parts = userName.value.trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map(part => part[0]?.toUpperCase()).join("") || "A";
});

function active(path: string, exact = false) {
  return exact
    ? route.path === path
    : route.path === path || route.path.startsWith(`${path}/`);
}

const navigationItems = computed<NavigationMenuItem[][]>(() => [
  [
    { label: "Overview", type: "label" },
    { label: "Dashboard", icon: "i-lucide-layout-dashboard", to: "/admin/dashboard", active: active("/admin/dashboard", true) },
  ],
  [
    { label: "Accounts", type: "label" },
    {
      label: "Users",
      icon: "i-lucide-users",
      to: "/admin/users",
      exact: true,
      class: active("/admin/users") && !active("/admin/users", true)
        ? "sncbt-navigation-current-section"
        : undefined,
    },
    {
      label: "Librarians",
      icon: "i-lucide-user-round-cog",
      to: "/admin/librarians",
      exact: true,
      class: active("/admin/librarians") && !active("/admin/librarians", true)
        ? "sncbt-navigation-current-section"
        : undefined,
    },
    { label: "Account Review", icon: "i-lucide-list-checks", to: "/admin/accounts-review", active: active("/admin/accounts-review") },
    {
      label: "Roles & Permissions",
      icon: "i-lucide-shield-check",
      to: "/admin/roles",
      exact: true,
      class: active("/admin/roles") && !active("/admin/roles", true)
        ? "sncbt-navigation-current-section"
        : undefined,
    },
  ],
  [
    { label: "Library", type: "label" },
    { label: "Library Operations", icon: "i-lucide-chart-no-axes-combined", to: "/admin/operations", active: active("/admin/operations") },
    { label: "Manage records", icon: "i-lucide-database-zap", to: "/admin/data-management", active: active("/admin/data-management") },
    { label: "Library Settings", icon: "i-lucide-settings-2", to: "/admin/settings", active: active("/admin/settings") },
  ],
  [
    { label: "Records & History", type: "label" },
    { label: "Audit Trail", icon: "i-lucide-scroll-text", to: "/admin/audit-logs", active: active("/admin/audit-logs") },
    { label: "Archive", icon: "i-lucide-archive", to: "/admin/archive", active: active("/admin/archive") },
  ],
  [
    { label: "System & Security", type: "label" },
    { label: "Sign-ins", icon: "i-lucide-monitor-dot", to: "/admin/sessions", active: active("/admin/sessions") },
    { label: "Devices", icon: "i-lucide-monitor-smartphone", to: "/admin/devices", active: active("/admin/devices") },
    { label: "System & Maintenance", icon: "i-lucide-server-cog", to: "/admin/system-health", active: active("/admin/system-health") || active("/admin/data-integrity") },
  ],
]);

function pageInformation() {
  const path = route.path;

  if (/^\/admin\/users\/[^/]+\/sessions/.test(path)) {
    return { title: "Account Sessions", icon: "i-lucide-monitor-dot" };
  }
  if (/^\/admin\/users\/[^/]+\/devices/.test(path)) {
    return { title: "Account Devices", icon: "i-lucide-monitor-smartphone" };
  }
  if (/^\/admin\/users\/[^/]+$/.test(path)) {
    return { title: "User Details", icon: "i-lucide-user-round-cog" };
  }
  if (path.startsWith("/admin/users")) {
    return { title: "Users", icon: "i-lucide-users" };
  }
  if (path.startsWith("/admin/librarians")) {
    return { title: "Librarians", icon: "i-lucide-user-round-cog" };
  }
  if (path.startsWith("/admin/accounts-review")) {
    return { title: "Account Review", icon: "i-lucide-list-checks" };
  }
  if (path.startsWith("/admin/roles")) {
    return { title: "Roles & Permissions", icon: "i-lucide-shield-check" };
  }
  if (path.startsWith("/admin/settings")) {
    return { title: "Library Settings", icon: "i-lucide-settings-2" };
  }
  if (path.startsWith("/admin/data-integrity")) {
    return { title: "Record checks", icon: "i-lucide-shield-check" };
  }
  if (path.startsWith("/admin/data-management")) {
    return { title: "Data Management", icon: "i-lucide-database-zap" };
  }
  if (path.startsWith("/admin/archive")) {
    return { title: "Archive", icon: "i-lucide-archive" };
  }
  if (path.startsWith("/admin/system-health")) {
    return { title: "System & Maintenance", icon: "i-lucide-server-cog" };
  }
  if (path.startsWith("/admin/operations")) {
    return { title: "Library Operations", icon: "i-lucide-chart-no-axes-combined" };
  }
  if (path.startsWith("/admin/reports")) {
    return { title: "Reports", icon: "i-lucide-file-chart-column-increasing" };
  }
  if (path.startsWith("/admin/sessions")) {
    return { title: "Sign-ins", icon: "i-lucide-monitor-dot" };
  }
  if (path.startsWith("/admin/devices")) {
    return { title: "Devices", icon: "i-lucide-monitor-smartphone" };
  }
  if (path.startsWith("/admin/monitoring-reports")) {
    return { title: "Reports", icon: "i-lucide-file-chart-column-increasing" };
  }
  if (path.startsWith("/admin/audit-logs")) {
    return { title: "Audit Trail", icon: "i-lucide-scroll-text" };
  }

  return { title: "Dashboard", icon: "i-lucide-layout-dashboard" };
}

const pageTitle = computed(() =>
  String(route.meta.title || pageInformation().title),
);
const pageIcon = computed(() => pageInformation().icon);

const accountItems = computed<DropdownMenuItem[][]>(() => [
  [
    {
      label: userName.value,
      description: userRole.value,
      type: "label",
      avatar: { text: userInitials.value },
    },
  ],
  [
    {
      label: "Audit Trail",
      icon: "i-lucide-shield-check",
      to: "/admin/audit-logs",
    },
    {
      label: "Change color mode",
      icon: "i-lucide-sun-moon",
      onSelect: () => {
        const colorMode = useColorMode();
        colorMode.preference = colorMode.value === "dark" ? "light" : "dark";
      },
    },
  ],
  [
    {
      label: "Sign Out",
      icon: "i-lucide-log-out",
      color: "error",
      onSelect: () => {
        logoutOpen.value = true;
      },
    },
  ],
]);

async function signOut() {
  if (loggingOut.value) return;
  loggingOut.value = true;

  try {
    await monitoring.end();
    await auth.logout();
    await navigateTo("/");
  } finally {
    loggingOut.value = false;
    logoutOpen.value = false;
  }
}

onMounted(async () => {
  await maintenance.refresh().catch(() => undefined);
  await auth.initialize();
  try {
    await monitoring.start();
  } catch (error) {
    appLogger.warn("Unable to initialize Administrator portal monitoring.", error);
  }

});

onBeforeUnmount(() => {
});

</script>

<template>
  <AppSkipLink />
  <UDashboardGroup
    storage="local"
    storage-key="sncbt-admin-dashboard"
    unit="rem"
    class="sncbt-has-mobile-bottom-nav sncbt-density-compact min-h-dvh bg-[var(--sncbt-canvas)] text-default"
  >
    <UDashboardSidebar
      id="admin-main-navigation"
      v-model:open="sidebarOpen"
      v-model:collapsed="sidebarCollapsed"
      collapsible
      :collapsed-size="4.5"
      :default-size="17"
      :min-size="16"
      :max-size="21"
      mode="slideover"
      :auto-close="false"
      :menu="sidebarMenu"
      :toggle="{
        color: 'neutral',
        variant: 'ghost',
        icon: 'i-lucide-x',
      }"
      :ui="{
        root: 'sncbt-sidebar-surface sncbt-app-sidebar overflow-hidden border-e lg:transition-[width] lg:duration-150 lg:ease-out motion-reduce:transition-none data-[dragging=true]:transition-none',
        header: 'border-b border-default/70 bg-transparent px-3 py-3',
        body: 'gap-2 overflow-y-auto overscroll-contain px-2 py-3 ps-4 [scrollbar-gutter:stable]',
        footer: 'border-t border-default/70 bg-transparent px-2 py-3',
        content: 'sncbt-sidebar-surface sncbt-sidebar-mobile-content w-[min(90vw,21rem)] max-w-none',
        overlay: 'bg-black/35',
      }"
    >
      <template #header="{ collapsed }">
        <NuxtLink
          to="/admin/dashboard"
          class="flex min-w-0 flex-1 items-center rounded-xl py-1 outline-none ring-primary transition-[gap,padding,background-color] duration-300 hover:bg-elevated/60 focus-visible:ring-2"
          :class="collapsed ? 'justify-center gap-0 px-0' : 'gap-3 px-1.5'"
          aria-label="Open administrator dashboard"
        >
          <div class="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-default bg-white p-1 shadow-sm">
            <img
              src="/sncbt-library-logo.png"
              alt="SNCBT Library logo"
              width="40"
              height="40"
              class="size-full object-contain"
              decoding="async"
              draggable="false"
            >
          </div>

          <div
            class="min-w-0 overflow-hidden transition-[max-width,opacity,transform] duration-200"
            :class="collapsed ? 'pointer-events-none max-w-0 -translate-x-1 opacity-0' : 'max-w-52 opacity-100'"
            :aria-hidden="collapsed"
          >
            <p class="truncate text-sm font-bold text-highlighted">
              SNCBT Library
            </p>
            <p class="truncate text-xs text-muted">
              System Administration
            </p>
          </div>
        </NuxtLink>
      </template>

      <template #default="{ collapsed }">
        <UNavigationMenu
          aria-label="Administrator portal navigation"
          :items="navigationItems"
          orientation="vertical"
          :collapsed="collapsed"
          :tooltip="{
            delayDuration: 150,
            content: { side: 'right', align: 'center', sideOffset: 10 },
            arrow: true,
          }"
          color="primary"
          variant="pill"
          highlight
          class="sncbt-navigation w-full"
          :ui="{
            root: 'w-full gap-1',
            list: 'w-full gap-1',
            item: 'w-full',
            link: collapsed
              ? 'min-h-10 justify-center rounded-lg px-0 transition-colors duration-150'
              : 'min-h-10 rounded-lg px-3 transition-colors duration-150',
            linkLeadingIcon: 'size-5',
            linkLabel: 'text-sm font-medium',
            label: 'px-2 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted',
          }"
          @click="onSidebarLinkClick"
        />
      </template>

      <template #footer="{ collapsed }">
        <UDropdownMenu
          :items="accountItems"
          :content="{ align: 'start', side: 'top', sideOffset: 8 }"
          :ui="{ content: 'w-64' }"
        >
          <UButton
            color="neutral"
            variant="ghost"
            :block="!collapsed"
            :square="collapsed"
            class="w-full rounded-xl"
            :aria-label="collapsed ? `Open account menu for ${userName}` : 'Open administrator account menu'"
            :ui="{ base: collapsed ? 'justify-center' : 'justify-start' }"
          >
            <UAvatar :alt="userName" :text="userInitials" size="sm" class="shrink-0" />
            <div
              class="min-w-0 overflow-hidden text-left transition-[max-width,opacity] duration-200"
              :class="collapsed ? 'pointer-events-none max-w-0 opacity-0' : 'max-w-44 flex-1 opacity-100'"
            >
              <p class="truncate text-sm font-semibold text-highlighted">
                {{ userName }}
              </p>
              <p class="truncate text-xs text-muted">
                {{ userRole }}
              </p>
            </div>
          </UButton>
        </UDropdownMenu>
      </template>
    </UDashboardSidebar>

    <UDashboardPanel
      id="admin-main"
      :ui="{ root: 'min-w-0 bg-[var(--sncbt-canvas)]', body: 'sncbt-dashboard-canvas sncbt-mobile-nav-scrollport p-0 sm:p-0' }"
    >
      <template #header>
        <UDashboardNavbar
          :title="pageTitle"
          :icon="pageIcon"
          :toggle="false"
          :ui="{
            root: 'sncbt-navbar-surface sncbt-app-navbar border-b px-2 sm:px-4 lg:px-6',
            left: 'min-w-0 gap-1 sm:gap-1.5',
            icon: 'hidden size-5 sm:block',
            title: 'max-w-[12rem] truncate text-sm font-semibold sm:hidden',
            right: 'gap-1',
          }"
        >
          <template #toggle>
            <UTooltip :text="sidebarOpen ? 'Close navigation menu' : 'Open navigation menu'">
              <UButton
                @click="openSidebar"
                class="lg:hidden"
                icon="i-lucide-panel-left"
                color="neutral"
                :variant="sidebarOpen ? 'soft' : 'ghost'"
                square
                :aria-expanded="sidebarOpen"
                :aria-label="sidebarOpen ? 'Close navigation menu' : 'Open navigation menu'"
                aria-haspopup="dialog"
              />
            </UTooltip>
            <UTooltip :text="sidebarCollapsed ? 'Expand navigation sidebar' : 'Collapse navigation sidebar'">
              <UDashboardSidebarCollapse
                class="hidden lg:inline-flex"
                icon="i-lucide-panel-left"
                color="neutral"
                :variant="sidebarCollapsed ? 'soft' : 'ghost'"
                square
                :aria-expanded="!sidebarCollapsed"
                :aria-label="sidebarCollapsed ? 'Expand navigation sidebar' : 'Collapse navigation sidebar'"
                aria-controls="sncbt-admin-dashboard-sidebar-admin-main-navigation"
              />
            </UTooltip>
          </template>

          <template #right>
            <UColorModeButton class="hidden sm:inline-flex" color="neutral" variant="ghost" />
            <LibraryInformationMenu />
            <UDropdownMenu
              :items="accountItems"
              :content="{ align: 'end', sideOffset: 8 }"
              :ui="{ content: 'w-64' }"
            >
              <UButton color="neutral" variant="ghost" square :aria-label="`${userInitials} · Administrator account menu`">
                <UAvatar :alt="userName" :text="userInitials" size="sm" />
              </UButton>
            </UDropdownMenu>
          </template>
        </UDashboardNavbar>
      </template>

      <template #body>
        <main id="main-content" tabindex="-1" class="sncbt-mobile-bottom-nav-spacer min-h-[calc(100dvh-var(--ui-header-height))] text-default transition-colors">
          <div class="sncbt-portal-frame">
            <SystemMaintenanceBanner admin />
            <PortalBreadcrumbs />
            <PortalRelatedTasks role="admin" />
            <div class="sncbt-portal-view sncbt-admin-view sncbt-staff-view">
              <AppPageLoadingSkeleton v-if="pageLoading" />
              <div :inert="pageLoading ? true : undefined" :aria-busy="pageLoading" class="min-w-0">
                <slot />
              </div>
            </div>
          </div>
        </main>
      </template>
    </UDashboardPanel>
    <PortalMobileBottomNav :items="mobileNavigationItems" :more-active="mobileMoreActive" :more-open="sidebarOpen" @more="openSidebar" />
  </UDashboardGroup>

  <AppSignOutModal
    v-model:open="logoutOpen"
    :loading="loggingOut"
    description="Your Administrator session will be closed. You will need to sign in again before accessing protected administrative pages."
    :account-name="userName"
    :account-detail="`${userRole} · ${userEmail}`"
    @confirm="signOut"
  />
</template>
