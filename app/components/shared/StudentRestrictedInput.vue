<script setup lang="ts">
import { filterStudentInput, type StudentInputKind } from '~/utils/student-input-rules';
defineOptions({ inheritAttrs: false });
const props = defineProps<{ modelValue?: string | null; kind: StudentInputKind; multiline?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
const inputMode = computed(() => props.kind === 'contactNo' ? 'numeric' : props.kind === 'studentNo' ? 'tel' : props.kind === 'email' ? 'email' : 'text');
function onValue(value: unknown) {
  emit('update:modelValue', filterStudentInput(props.kind, value));
}
// Capture the real input event before Nuxt UI reads the value. This also fixes
// invalid keystrokes that leave the model unchanged, and sanitizes pasted text.
function onNativeInput(event: Event) {
  if ((event as InputEvent).isComposing) return;
  const target = event.target;
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
  const before = target.value;
  const after = filterStudentInput(props.kind, before);
  if (before === after) return;
  const start = target.selectionStart;
  const end = target.selectionEnd;
  target.value = after;
  if (start !== null && end !== null) {
    try {
      target.setSelectionRange(filterStudentInput(props.kind, before.slice(0, start)).length, filterStudentInput(props.kind, before.slice(0, end)).length);
    } catch { /* Email inputs do not support selection ranges. */ }
  }
}
</script>
<template>
  <div class="w-full min-w-0" @input.capture="onNativeInput" @compositionend.capture="onNativeInput">
    <UTextarea v-if="multiline" v-bind="$attrs" :model-value="modelValue ?? ''" @update:model-value="onValue" />
    <UInput v-else v-bind="$attrs" :model-value="modelValue ?? ''" :inputmode="inputMode" @update:model-value="onValue" />
  </div>
</template>
