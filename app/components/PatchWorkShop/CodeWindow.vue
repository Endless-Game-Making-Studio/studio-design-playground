<script setup lang="ts">
/**
 * A window that asks for a code before going on (Figma 6029:5446): the
 * access code before a house goes to Fray's End, and the admin code before
 * the map is cleared. The caller checks the code and says what went wrong.
 */
const props = withDefaults(defineProps<{
  title: string
  description: string
  placeholder: string
  confirmLabel: string
  color?: 'primary' | 'error'
  /** Why the last code didn't work; cleared as soon as the code changes. */
  error?: string | null
  /** While the code is checked and what it unlocks is done. */
  loading?: boolean
}>(), {
  color: 'primary',
  error: null,
  loading: false
})

const open = defineModel<boolean>('open', { required: true })

const emit = defineEmits<{
  submit: [code: string]
  input: []
}>()

const { t } = useI18n()

const code = ref('')

// A code typed for one attempt doesn't wait in the field for the next.
watch(open, (isOpen) => {
  if (!isOpen) code.value = ''
})

const emptyError = ref(false)

watch(code, () => {
  emptyError.value = false
  if (props.error) emit('input')
})

function submit() {
  if (props.loading) return
  emptyError.value = code.value.trim() === ''
  if (emptyError.value) return
  emit('submit', code.value)
}

const shownError = computed(() => emptyError.value ? t('patchworkshop.fraysEnd.codeEmpty') : props.error)

// The confirm button sits in the footer, outside the form it submits.
const formId = useId()
</script>

<template>
  <UModal
    v-model:open="open"
    :title="title"
    :close="{ color: 'neutral', variant: 'outline' }"
    :dismissible="!loading"
  >
    <template #body>
      <form :id="formId" class="flex flex-col gap-3" @submit.prevent="submit">
        <p class="text-[13px] text-tb-ink">
          {{ description }}
        </p>
        <UFormField :error="shownError ?? false" name="code">
          <UInput
            v-model="code"
            :placeholder="placeholder"
            :aria-label="placeholder"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck="false"
            autofocus
            class="w-full"
          />
        </UFormField>
      </form>
    </template>

    <template #footer>
      <div class="flex w-full flex-wrap justify-end gap-3">
        <UButton
          :label="t('patchworkshop.fraysEnd.cancel')"
          color="neutral"
          variant="outline"
          :disabled="loading"
          @click="open = false"
        />
        <UButton
          type="submit"
          :form="formId"
          :label="confirmLabel"
          :color="color"
          :loading="loading"
        />
      </div>
    </template>
  </UModal>
</template>
