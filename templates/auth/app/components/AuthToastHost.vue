<script setup lang="ts">
const { toasts, dismiss } = useAppToast()
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed bottom-4 right-4 z-[100] flex max-w-sm flex-col gap-2 pointer-events-none"
      aria-live="polite"
    >
      <div
        v-for="t in toasts"
        :key="t.id"
        class="pointer-events-auto rounded-lg border px-4 py-3 text-sm shadow-lg"
        :class="
          t.kind === 'error'
            ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100'
            : 'border-zinc-200 bg-white text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
        "
      >
        <div class="flex justify-between gap-3">
          <p class="leading-snug">{{ t.message }}</p>
          <button
            type="button"
            class="shrink-0 rounded p-0.5 text-current opacity-60 hover:opacity-100"
            aria-label="Dismiss"
            @click="dismiss(t.id)"
          >
            ×
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
