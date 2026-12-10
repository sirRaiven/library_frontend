<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    title: string;
    author?: string | null;
    callNumber?: string | null;
    classification?: string | null;
    category?: string | null;
    coverUrl?: string | null;
    coverAlt?: string | null;
    size?: "card" | "detail";
  }>(),
  {
    author: null,
    callNumber: null,
    classification: null,
    category: null,
    coverUrl: null,
    coverAlt: null,
    size: "card",
  },
);

const primaryLabel = computed(() => {
  const classification = props.classification?.trim();
  if (classification) return classification;

  const callNumber = props.callNumber?.trim();
  if (callNumber) return callNumber.split(/\s+/)[0] || callNumber;

  return props.category?.trim() || "Library Book";
});

const secondaryLabel = computed(() => {
  const callNumber = props.callNumber?.trim();
  if (callNumber && callNumber !== primaryLabel.value) return callNumber;

  return props.author?.trim() || "SNCBT Collection";
});

const detail = computed(() => props.size === "detail");
</script>

<template>
  <div
    class="relative flex overflow-hidden rounded-lg border border-default bg-elevated text-muted"
  >
    <img
      v-if="coverUrl"
      :src="coverUrl"
      :alt="coverAlt || `Cover of ${title}`"
      class="absolute inset-0 size-full object-cover"
      loading="lazy"
      decoding="async"
    >

    <template v-else>
      <div
        class="relative flex h-full w-full flex-col text-left"
        :class="detail ? 'p-6 sm:p-7' : 'p-4 sm:p-5'"
      >
        <div
          class="flex items-center justify-center rounded-lg bg-default border border-default text-primary"
          :class="detail ? 'size-14' : 'size-11'"
        >
          <UIcon
            name="i-lucide-book-open"
            :class="detail ? 'size-7' : 'size-5.5'"
          />
        </div>

        <div class="mt-auto min-w-0">
          <span
            class="block font-medium opacity-90"
            :class="detail ? 'text-[11px] tracking-[0.22em]' : 'text-[9px] tracking-[0.18em]'"
          >
            SNCBT Library
          </span>
          <span
            class="mt-2 block break-words font-bold leading-tight tracking-tight"
            :class="detail ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-xl'"
          >
            {{ primaryLabel }}
          </span>
          <span
            class="mt-2 block line-clamp-2 font-medium opacity-90"
            :class="detail ? 'text-xs tracking-[0.16em]' : 'text-[10px] tracking-[0.13em]'"
          >
            {{ secondaryLabel }}
          </span>
        </div>
      </div>
    </template>
  </div>
</template>
