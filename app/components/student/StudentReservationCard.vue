<script setup lang="ts">
import { memberLabel } from "~/utils/member-friendly-copy";

import LibraryBookCover from "~/components/shared/LibraryBookCover.vue";
import type { StudentReservationRecord } from "~/composables/useStudentReservations";

const props = defineProps<{
  reservation: StudentReservationRecord;
  cancelling?: boolean;
}>();

const emit = defineEmits<{
  cancel: [reservation: StudentReservationRecord];
}>();

const statusColor = computed<
  "warning" | "info" | "success" | "error" | "neutral"
>(() => {
  const colors = {
    Pending: "warning",
    Approved: "info",
    "Ready for Pickup": "success",
    Completed: "success",
    Cancelled: "neutral",
    Expired: "error",
  } as const;
  return colors[props.reservation.status] ?? "neutral";
});

function formatDate(value?: string | null) {
  if (!value) return "Not available";
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(`${value.slice(0, 10)}T00:00:00+08:00`));
}
</script>

<template>
  <UCard :ui="{ body: 'p-0 sm:p-0' }" class="sncbt-card-interactive overflow-hidden">
    <div class="libis-member-record-layout p-4 sm:p-6">
      <div class="libis-member-record-cover">
        <LibraryBookCover :title="reservation.book.title" :author="reservation.book.author" :call-number="reservation.book.callNumber" :category="reservation.book.category" :cover-url="reservation.book.cover?.url" :cover-alt="reservation.book.cover?.alternativeText" />
      </div>

      <div class="min-w-0 flex-1">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <UBadge :label="memberLabel(reservation.status)" :color="statusColor" variant="soft" />
              <UBadge
                v-if="reservation.isExpiringSoon"
                label="Expiring soon"
                color="warning"
                variant="soft"
                icon="i-lucide-timer"
              />
            </div>
            <NuxtLink
              v-if="reservation.book.documentId"
              :to="`/student/books/${encodeURIComponent(reservation.book.documentId)}`"
              class="mt-3 block break-words rounded-sm text-base font-bold text-highlighted outline-none ring-primary hover:text-primary focus-visible:ring-2"
              :aria-label="`View book details for ${reservation.book.title}`"
            >
              {{ reservation.book.title }}
            </NuxtLink>
            <h2 v-else class="mt-3 break-words text-base font-bold text-highlighted">
              {{ reservation.book.title }}
            </h2>
            <p class="mt-1 text-sm text-muted">{{ reservation.book.author }}</p>
          </div>

          <UButton
            v-if="reservation.canCancel"
            label="Cancel Reservation"
            icon="i-lucide-x-circle"
            color="error"
            variant="outline"
            size="sm"
            :loading="cancelling"
            @click="emit('cancel', reservation)"
          />
        </div>

        <dl class="mt-4 grid grid-cols-2 gap-3 text-xs xl:grid-cols-4">
          <div>
            <dt class="text-muted">Reservation number</dt>
            <dd class="mt-1 font-mono font-semibold text-highlighted">
              {{ reservation.reservationNo || 'Not assigned yet' }}
            </dd>
          </div>
          <div>
            <dt class="text-muted">Reserved on</dt>
            <dd class="mt-1 font-medium text-highlighted">{{ formatDate(reservation.reservationDate) }}</dd>
          </div>
          <div>
            <dt class="text-muted">Expires on</dt>
            <dd class="mt-1 font-medium text-highlighted">{{ formatDate(reservation.expirationDate) }}</dd>
          </div>
          <div>
            <dt class="text-muted">Available copies now</dt>
            <dd class="mt-1 font-medium text-highlighted">
              {{ reservation.book.availability.availableCopies }} of {{ reservation.book.availability.totalCopies }}
            </dd>
          </div>
        </dl>

        <UAlert
          v-if="reservation.status === 'Ready for Pickup'"
          class="mt-4"
          color="success"
          variant="soft"
          icon="i-lucide-package-check"
          title="Ready for pickup"
          description="Pick up your book before the deadline and bring your library card."
        />
      </div>
    </div>
  </UCard>
</template>
