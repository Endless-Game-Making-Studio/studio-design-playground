<script setup lang="ts">
/**
 * The top of a part on the library's second level: "‹ All parts › Part" and
 * the part's piece count on the right. Going back is the caller's (`back`).
 */
defineProps<{
  part: string
  count: number
}>()

const emit = defineEmits<{
  back: []
}>()

const { t } = useI18n()

const backButton = useTemplateRef<{ $el: HTMLElement }>('backButton')
defineExpose({ focus: () => backButton.value?.$el.focus() })
</script>

<template>
  <div class="flex items-center justify-between gap-2 border-b border-tb-divider bg-tb-panel px-0.5 py-1.5 drop-shadow-[0_4px_3px_rgb(22_28_46/0.08)]">
    <div class="flex min-w-0 items-center gap-2">
      <!-- The visible text is "All parts"; the accessible name says where it
           goes and still contains it. Inter, not the buttons' Jersey: this is
           a trail, not a control label. -->
      <UButton
        ref="backButton"
        icon="lucide:chevron-left"
        :label="t('patchworkshop.library.allParts')"
        :aria-label="t('patchworkshop.library.backToParts')"
        color="neutral"
        variant="ghost"
        size="xs"
        class="tb:h-auto tb:gap-2 tb:p-0.5 tb:font-sans tb:text-[13px] tb:font-medium tb:leading-normal tb:text-tb-muted"
        @click="emit('back')"
      />
      <span class="text-[13px] font-medium text-tb-muted" aria-hidden="true">›</span>
      <span class="truncate font-jersey text-[20px] leading-none">{{ part }}</span>
    </div>
    <span class="shrink-0 text-xs font-semibold text-tb-muted tabular-nums">{{ count }}</span>
  </div>
</template>
