<script setup lang="ts">
import MemberProfilePhoto from "~/components/shared/MemberProfilePhoto.vue";
const open = defineModel<boolean>("open", {
  default: false,
});

const props = withDefaults(
  defineProps<{
    loading?: boolean;
    title?: string;
    description: string;
    accountName?: string;
    accountDetail?: string;
    accountPhoto?: string | null;
    confirmLabel?: string;
    cancelLabel?: string;
  }>(),
  {
    loading: false,
    title: "Sign out of SNC-LIBIS?",
    accountName: "",
    accountDetail: "",
    confirmLabel: "Sign Out",
    cancelLabel: "Stay Signed In",
  },
);

const emit = defineEmits<{
  confirm: [];
}>();

const accountInitials = computed(() => {
  const source = props.accountName.trim();

  if (!source) {
    return "S";
  }

  return (
    source
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "S"
  );
});

function closeModal() {
  if (props.loading) {
    return;
  }

  open.value = false;
}

function confirmSignOut() {
  if (props.loading) {
    return;
  }

  emit("confirm");
}
</script>

<template>
  <UModal
    v-model:open="open"
    :dismissible="!loading"
    :title="title"
    :description="description"
    :ui="{
      content: 'sncbt-signout-modal overflow-hidden sm:max-w-[28rem]',
    }"
  >
    <template #content>
      <section
        class="sncbt-signout-modal__surface relative isolate overflow-hidden"
        aria-labelledby="sncbt-signout-title"
        aria-describedby="sncbt-signout-description"
      >

        <div class="relative z-10 p-5 sm:p-7">
          <div class="flex items-start gap-4">
            <div
              class="flex size-12 shrink-0 items-center justify-center rounded-lg bg-error/10 text-error"
              aria-hidden="true"
            >
              <UIcon
                name="i-lucide-log-out"
                class="size-5.5"
              />
            </div>

            <div class="min-w-0 flex-1">
              <h2
                id="sncbt-signout-title"
                class="text-xl font-semibold tracking-tight text-highlighted sm:text-2xl"
              >
                {{ title }}
              </h2>
              <p
                id="sncbt-signout-description"
                class="mt-2 text-sm leading-6 text-muted"
              >
                {{ description }}
              </p>
            </div>

            <UButton
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              square
              size="sm"
              class="-mr-1 -mt-1 shrink-0"
              aria-label="Close sign out confirmation"
              :disabled="loading"
              @click="closeModal"
            />
          </div>

          <div
            v-if="accountName"
            class="mt-5 flex min-w-0 items-center gap-3 rounded-lg border border-default bg-elevated/35 p-3.5"
          >
            <MemberProfilePhoto v-if="accountPhoto" :photo-url="accountPhoto" :name="accountName" size="avatar-md" class="ring-2 ring-primary/10" />
            <UAvatar v-else
              :alt="accountName"
              :text="accountInitials"
              size="md"
              class="shrink-0 ring-2 ring-primary/10"
            />

            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-semibold text-highlighted">
                {{ accountName }}
              </p>
              <p
                v-if="accountDetail"
                class="mt-0.5 truncate text-xs text-muted"
              >
                {{ accountDetail }}
              </p>
            </div>
          </div>

          <div
            class="mt-4 flex items-start gap-2.5 px-0 py-2 text-sm text-muted"
          >
            <UIcon
              name="i-lucide-info"
              class="mt-0.5 size-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <p class="leading-5">
              You can sign in again at any time. This only closes the current portal session on this browser.
            </p>
          </div>

          <div
            class="mt-6 grid gap-2.5 sm:grid-cols-2"
          >
            <UButton
              :label="cancelLabel"
              color="primary"
              variant="soft"
              size="lg"
              block
              autofocus
              :disabled="loading"
              @click="closeModal"
            />
            <UButton
              :label="confirmLabel"
              icon="i-lucide-log-out"
              color="error"
              size="lg"
              block
              :loading="loading"
              @click="confirmSignOut"
            />
          </div>
        </div>
      </section>
    </template>
  </UModal>
</template>

<style scoped>
.sncbt-signout-modal__surface { background: var(--ui-bg); }
</style>
