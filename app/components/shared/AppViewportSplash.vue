<script setup lang="ts">
defineProps<{ visible: boolean; booting: boolean }>();
</script>

<template>
  <Transition name="libis-splash">
    <div v-if="visible" class="libis-splash" :data-booting="booting" role="status" aria-live="polite" aria-label="Loading SNC-LIBIS">
      <div class="libis-splash-inner">
        <img class="libis-splash-logo" src="/sncbt-library-logo.png" width="96" height="96" alt="" decoding="async" fetchpriority="high" />
        <span class="libis-splash-title">SNC-LIBIS</span>
        <span class="libis-splash-caption">Library Integrated Services and Information System</span>
        <div class="libis-splash-track" aria-hidden="true"><span /></div>
        <span class="libis-splash-label">Loading…</span>
      </div>
    </div>
  </Transition>
</template>

<style>
.libis-splash {
  position: fixed;
  inset: 0;
  z-index: 2147483000;
  display: grid;
  place-items: center;
  padding: 24px;
  overflow: hidden;
  /* Near-opaque fallback for browsers without backdrop-filter. */
  background: rgba(244, 245, 248, .97);
  color: #131a2a;
  font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
.dark .libis-splash { background: rgba(19, 23, 35, .97); color: #f4f5f8; }
/* Blur only the page underneath, not the logo, text or progress indicator. */
@supports ((backdrop-filter: blur(10px)) or (-webkit-backdrop-filter: blur(10px))) {
  .libis-splash {
    background: rgba(244, 245, 248, .84);
    -webkit-backdrop-filter: blur(10px);
    backdrop-filter: blur(10px);
  }
  .dark .libis-splash { background: rgba(19, 23, 35, .84); }
}
.libis-splash-inner { display: flex; flex-direction: column; align-items: center; text-align: center; width: min(100%, 320px); }
.libis-splash-logo { width: 96px; height: 96px; object-fit: contain; margin-bottom: 22px; border-radius: 50%; background: transparent; }
.libis-splash-title { font-size: 1.625rem; line-height: 1.2; font-weight: 700; letter-spacing: .025em; }
.libis-splash-caption { font-size: .8125rem; line-height: 1.55; max-width: 275px; margin-top: 7px; color: #526075; }
.dark .libis-splash-caption, .dark .libis-splash-label { color: #c0c9d8; }
.libis-splash-track { height: 3px; width: 104px; margin-top: 28px; overflow: hidden; border-radius: 999px; background: #dce0ec; }
.dark .libis-splash-track { background: #344057; }
.libis-splash-track span { display: block; width: 42%; height: 100%; border-radius: inherit; background: #303a96; animation: libis-splash-progress 1.15s ease-in-out infinite; }
.dark .libis-splash-track span { background: #85c226; }
.libis-splash-label { font-size: .75rem; color: #526075; margin-top: 10px; }
@keyframes libis-splash-progress { 0% { transform: translateX(-105%); } 100% { transform: translateX(345%); } }
.libis-splash-enter-active, .libis-splash-leave-active { transition: opacity 180ms ease; }
.libis-splash-enter-from, .libis-splash-leave-to { opacity: 0; }
.libis-splash-leave-active { pointer-events: none; }
/* SSR public pages must remain usable even if the client bundle never mounts. */
.libis-splash[data-booting="true"] { animation: libis-splash-fail-open 1ms 15s forwards; }
@keyframes libis-splash-fail-open { to { visibility: hidden; pointer-events: none; opacity: 0; } }
@media (scripting: none) { .libis-splash[data-booting="true"] { display: none; } }
@media (prefers-reduced-motion: reduce) {
  .libis-splash-track span { animation: none; transform: translateX(70%); }
  .libis-splash-enter-active, .libis-splash-leave-active { transition: none; }
}
@media print { .libis-splash { display: none !important; } }
</style>
