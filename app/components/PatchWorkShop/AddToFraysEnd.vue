<script setup lang="ts">
import { usePatchWorkShopContext } from '~/composables/usePatchWorkShopContext'
import { exportCompositionToPng } from '~/composables/patchWorkShop/pngExport'
import { FRAYS_END_ROUTE } from '~/composables/patchWorkShop/fraysEnd'
import { useFraysEnd } from '~/composables/patchWorkShop/useFraysEnd'

/**
 * Add to Fray's End in the action bar (Figma 6029:5446): asks for the group's
 * access code, then puts the composition as it looks now on the town map and
 * goes there. Hidden while the board is empty, since there is no house yet.
 * Its label gives way to the icon below `lg`, so the zoom stays centred on a
 * tablet; on a phone the button gives way to an item in the Save menu, which
 * calls `start`.
 */
const editor = usePatchWorkShopContext()
const town = useFraysEnd()
const { t } = useI18n()

const open = ref(false)
const busy = ref(false)
const error = ref<string | null>(null)

watch(open, () => {
  error.value = null
})

function start() {
  open.value = true
}

defineExpose({ start })

async function addHouse(code: string) {
  busy.value = true
  error.value = null
  try {
    if (!await town.verifyAccessCode(code)) {
      error.value = t('patchworkshop.fraysEnd.codeWrong')
      return
    }
    const house = await exportCompositionToPng(editor.layers.value, 1)
    await town.uploadSprite(house, code)
    open.value = false
    await navigateTo(FRAYS_END_ROUTE)
  } catch {
    error.value = t('patchworkshop.fraysEnd.addFailed')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <template v-if="editor.layers.value.length > 0">
    <UButton
      :label="t('patchworkshop.fraysEnd.add')"
      icon="lucide:map-pin"
      color="neutral"
      variant="outline"
      class="h-[34px] gap-1.5 rounded-md px-2.5 text-[13px] max-md:hidden"
      :ui="{ label: 'max-lg:sr-only' }"
      @click="start"
    />
    <PatchWorkShopCodeWindow
      v-model:open="open"
      :title="t('patchworkshop.fraysEnd.codeTitle')"
      :description="t('patchworkshop.fraysEnd.codeDescription')"
      :placeholder="t('patchworkshop.fraysEnd.codePlaceholder')"
      :confirm-label="t('patchworkshop.fraysEnd.enter')"
      :error="error"
      :loading="busy"
      @input="error = null"
      @submit="addHouse"
    />
  </template>
</template>
