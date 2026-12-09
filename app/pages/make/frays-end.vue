<script setup lang="ts">
// Beside the tool's own address, as its second screen; a file of its own
// rather than a child route, so the editor's page stays as it is.
definePageMeta({ layout: 'tool', path: '/make/patchworkshop/frays-end' })

const { t } = useI18n()
useHead({ title: () => `${t('patchworkshop.fraysEnd.title')} · ${t('patchworkshop.title')}` })
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col overflow-hidden bg-slate-50">
    <PatchWorkShopFraysEnd />
  </div>
</template>
