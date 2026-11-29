<script setup lang="ts">
import LibraryInformationLinks from '~/components/shared/LibraryInformationLinks.vue';

defineProps<{ title: string; introduction?: string }>();
</script>

<template>
  <div class="min-h-dvh bg-[var(--sncbt-canvas)] text-default">
    <div class="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 sm:px-8">
      <header class="flex flex-wrap items-center justify-between gap-4 border-b border-default py-5">
        <NuxtLink to="/" class="flex min-w-0 items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
          <img src="/sncbt-library-logo.png" alt="" width="48" height="48" class="size-12 shrink-0 rounded-lg bg-white object-contain p-1" />
          <div class="min-w-0">
            <p class="text-sm font-semibold text-highlighted">St. Nicolas College of Business and Technology</p>
            <p class="text-sm text-muted">Library Management System</p>
          </div>
        </NuxtLink>
        <div class="flex items-center gap-2">
          <UColorModeButton color="neutral" variant="ghost" aria-label="Change color theme" />
          <UButton to="/" color="neutral" variant="outline" icon="i-lucide-arrow-left" label="Back to Library" />
        </div>
      </header>
      <main id="main-content" tabindex="-1" class="w-full flex-1 py-7 sm:py-10">
        <LibraryInformationLinks class="mb-6 border-b border-default pb-4" />
        <article class="rounded-xl border border-default bg-default px-5 py-7 sm:px-10 sm:py-9">
          <h1 class="text-2xl font-semibold tracking-tight text-highlighted sm:text-3xl">{{ title }}</h1>
          <p v-if="introduction" class="mt-3 max-w-3xl text-sm leading-7 text-muted sm:text-base">{{ introduction }}</p>
          <div class="information-content mt-7 max-w-3xl space-y-7 text-sm leading-7 sm:text-base">
            <slot />
          </div>
        </article>
      </main>
      <footer class="flex flex-wrap items-center justify-between gap-3 border-t border-default py-5 text-xs text-muted">
        <span>St. Nicolas College of Business and Technology · Library Office</span>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.information-content :deep(h2) { font-size: 1.125rem; font-weight: 600; line-height: 1.5; color: var(--ui-text-highlighted); margin-bottom: .5rem; }
.information-content :deep(p + p) { margin-top: .65rem; }
.information-content :deep(ul) { list-style: disc; padding-inline-start: 1.35rem; }
.information-content :deep(li + li) { margin-top: .35rem; }
.information-content :deep(a) { color: var(--ui-primary); text-decoration: underline; text-underline-offset: .2em; overflow-wrap: anywhere; }
.information-content :deep(a:focus-visible) { outline: 2px solid var(--ui-primary); outline-offset: 3px; }
</style>
