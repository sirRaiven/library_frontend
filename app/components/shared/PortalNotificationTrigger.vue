<script setup lang="ts">
import { displayText } from "~/utils/display-text";
import { memberMessage } from "~/utils/member-friendly-copy";

import { notificationPreviewAction, type PreviewNotification, type PreviewFilter } from '~/utils/notification-preview';
const props = withDefaults(defineProps<{
  to: string;
  count: number;
  active?: boolean;
  label?: string;
  loadPreview: (view: PreviewFilter) => Promise<PreviewNotification[]>;
  markRead: (id: string, isRead: boolean) => Promise<unknown>;
  markAllRead: () => Promise<unknown>;
}>(), { active: false, label: 'Notifications' });
const route = useRoute();
const auth = useAuth();
const maintenance = useSystemMaintenance();
const open = ref(false);
const filter = ref<PreviewFilter>('active');
const records = ref<PreviewNotification[]>([]);
const expanded = ref<string | null>(null);
const loading = ref(false);
const error = ref('');
const actionError = ref('');
const acting = ref(false);
let sequence = 0;
const revision = useState<number>(`notification-preview-revision:${props.to}`, () => 0);
const normalizedCount = computed(() => Math.max(0, Number.isFinite(props.count) ? Math.floor(props.count) : 0));
const displayCount = computed(() => normalizedCount.value > 99 ? '99+' : String(normalizedCount.value));
const notificationLabel = computed(() => normalizedCount.value ? `${props.label}, ${normalizedCount.value} unread` : props.label);
const icons: Record<string, string> = { Circulation: 'i-lucide-book-open', Reservation: 'i-lucide-bookmark-check', Membership: 'i-lucide-id-card', 'Library Card': 'i-lucide-id-card', Announcement: 'i-lucide-megaphone', Security: 'i-lucide-shield-check', Inventory: 'i-lucide-library-big', System: 'i-lucide-info' };
function dateLabel(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
}
async function refresh() {
  const request = ++sequence;
  loading.value = true;
  error.value = '';
  try {
    const data = await props.loadPreview(filter.value);
    if (!Array.isArray(data)) throw new Error("Notifications are unavailable.");
    if (request === sequence && open.value) records.value = data.slice(0, 8);
  } catch {
    if (request === sequence && open.value) { records.value = []; error.value = 'Could not load notifications. Please try again.'; }
  } finally {
    if (request === sequence) loading.value = false;
  }
}
function close() { open.value = false; }
function relatedAction(item: PreviewNotification) { return notificationPreviewAction(item, props.to); }
watch([open, filter], ([visible]) => {
  expanded.value = null;
  records.value = [];
  actionError.value = '';
  if (visible) void refresh();
  else { sequence++; loading.value = false; error.value = ''; }
}, { flush: 'sync' });
watch(() => route.fullPath, close);
watch(() => auth.user.value?.id, close, { flush: 'sync' });
onBeforeUnmount(() => { sequence++; });
async function mark(item?: PreviewNotification) {
  if (acting.value || maintenance.enabled.value || (item && item.isRead)) return;
  const accountId = auth.user.value?.id;
  acting.value = true;
  actionError.value = '';
  try {
    if (item) await props.markRead(item.documentId, true);
    else await props.markAllRead();
    if (auth.user.value?.id !== accountId) return;
    revision.value++;
    if (open.value) await refresh();
  } catch {
    if (auth.user.value?.id === accountId && open.value) actionError.value = 'Could not mark notifications as read. Please try again.';
  } finally { acting.value = false; }
}
</script>

<template>
  <UPopover v-model:open="open" :content="{ side: 'bottom', align: 'end', sideOffset: 8, collisionPadding: 8 }" :ui="{ content: 'z-[60] rounded-xl ring ring-default shadow-lg' }">
    <UButton color="neutral" :variant="open || active ? 'soft' : 'ghost'" size="lg" square class="relative size-11 overflow-visible rounded-xl" :aria-label="notificationLabel" :aria-expanded="open" aria-haspopup="dialog" title="Notifications">
      <UIcon :name="normalizedCount ? 'i-lucide-bell-ring' : 'i-lucide-bell'" class="size-5" aria-hidden="true" />
      <span v-if="normalizedCount" class="pointer-events-none absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-white ring-2 ring-[var(--ui-bg)]" aria-hidden="true">{{ displayCount }}</span>
    </UButton>
    <template #content>
      <section class="notification-panel" aria-label="Notifications">
        <header class="shrink-0 border-b border-default px-4 pb-3 pt-2">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-lg font-semibold text-highlighted">Notifications</h2>
            <UButton icon="i-lucide-x" color="neutral" variant="ghost" square class="size-11" aria-label="Close notifications" @click="close" />
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-1" role="group" aria-label="Filter notifications">
              <UButton size="sm" class="min-h-11" :color="filter === 'active' ? 'primary' : 'neutral'" :variant="filter === 'active' ? 'soft' : 'ghost'" :aria-pressed="filter === 'active'" :disabled="acting" @click="filter = 'active'">All</UButton>
              <UButton size="sm" class="min-h-11" :color="filter === 'unread' ? 'primary' : 'neutral'" :variant="filter === 'unread' ? 'soft' : 'ghost'" :aria-pressed="filter === 'unread'" :disabled="acting" @click="filter = 'unread'">Unread<span v-if="normalizedCount" class="text-xs">({{ displayCount }})</span></UButton>
            </div>
            <UButton size="sm" color="neutral" variant="ghost" class="min-h-11" :disabled="!normalizedCount || acting || maintenance.enabled.value || loading" @click="mark()">Mark all as read</UButton>
          </div>
        </header>
        <div class="min-h-0 overflow-y-auto overscroll-contain" :aria-busy="loading">
          <p v-if="actionError" class="px-4 pt-3 text-sm text-error" role="alert">{{ actionError }}</p>
          <div v-if="loading" class="space-y-4 p-4" role="status" aria-label="Loading notifications">
            <div v-for="i in 3" :key="i" class="flex gap-3"><USkeleton aria-hidden="true" class="size-10 shrink-0 rounded-full" /><div class="flex-1 space-y-2"><USkeleton aria-hidden="true" class="h-4 w-3/4" /><USkeleton aria-hidden="true" class="h-3 w-full" /></div></div>
          </div>
          <div v-else-if="error" class="space-y-2 p-5 text-center" role="alert"><p class="text-sm text-muted">{{ error }}</p><UButton color="neutral" variant="outline" size="sm" @click="refresh">Try again</UButton></div>
          <div v-else-if="!records.length" class="flex flex-col items-center gap-2 px-4 py-8 text-center" role="status">
            <UIcon name="i-lucide-bell" class="size-7 text-muted" />
            <p class="text-sm font-medium text-highlighted">{{ filter === 'unread' ? 'You’re all caught up' : 'No current notifications' }}</p>
            <p class="text-xs text-muted">{{ filter === 'unread' ? 'You have no unread notices.' : 'New notices will appear here.' }}</p>
          </div>
          <ul v-else class="divide-y divide-default">
            <li v-for="item in records" :key="item.documentId" class="min-w-0 px-2 py-1" :class="!item.isRead ? 'bg-primary/5' : ''">
              <div class="flex min-w-0 items-start gap-1">
              <button type="button" class="flex min-w-0 flex-1 items-start gap-3 rounded-md p-2 text-left hover:bg-elevated focus-visible:outline-2 focus-visible:outline-primary" :aria-expanded="expanded === item.documentId" @click="expanded = expanded === item.documentId ? null : item.documentId">
                <span class="flex size-10 shrink-0 items-center justify-center rounded-full bg-elevated text-primary"><UIcon :name="icons[item.category] || 'i-lucide-bell'" class="size-5" aria-hidden="true" /></span>
                <span class="min-w-0 flex-1 space-y-1">
                  <span class="flex items-start gap-2"><span class="min-w-0 flex-1 break-words text-sm" :class="item.isRead ? 'font-medium' : 'font-semibold'">{{ to.startsWith('/student/') ? memberMessage(item.title) : displayText(item.title) }}<span v-if="!item.isRead" class="sr-only"> (Unread)</span></span><span v-if="!item.isRead" class="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden="true" /></span>
                  <span class="block whitespace-pre-line break-words text-xs leading-relaxed text-muted" :class="expanded === item.documentId ? '' : 'line-clamp-2'">{{ to.startsWith('/student/') ? memberMessage(item.message) : displayText(item.message) }}</span>
                  <span v-if="dateLabel(item.occurredAt)" class="block text-xs text-muted">{{ dateLabel(item.occurredAt) }}</span>
                </span>
              </button>
              <UButton v-if="!item.isRead" icon="i-lucide-check" color="neutral" variant="ghost" square size="sm" class="mt-1 size-11 shrink-0" :disabled="acting || maintenance.enabled.value" :aria-label="`Mark ${item.title} as read`" title="Mark as read" @click="mark(item)" />
              </div>
              <NuxtLink v-if="expanded === item.documentId && relatedAction(item)" :to="relatedAction(item) || to" class="ml-14 mb-1 inline-flex min-h-10 items-center gap-1 rounded-md px-2 text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary" @click="close">Open related page <UIcon name="i-lucide-arrow-right" class="size-4" /></NuxtLink>
            </li>
          </ul>
        </div>
        <footer class="shrink-0 border-t border-default p-2">
          <UButton :to="to" color="primary" variant="ghost" class="min-h-11 w-full justify-center" @click="close">View all notifications <UIcon name="i-lucide-arrow-right" class="size-4" /></UButton>
        </footer>
      </section>
    </template>
  </UPopover>
</template>

<style scoped>
.notification-panel {
  display: flex;
  flex-direction: column;
  width: min(25rem, calc(100vw - 24px));
  max-height: min(34rem, calc(100dvh - 5.5rem - env(safe-area-inset-bottom)), var(--reka-popover-content-available-height, 100dvh));
  min-width: 0;
  overflow: hidden;
  overflow-wrap: anywhere;
}
</style>
