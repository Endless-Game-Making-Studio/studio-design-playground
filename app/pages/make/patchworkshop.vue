<script setup lang="ts">
definePageMeta({ layout: 'tool' })

const { t } = useI18n()
useHead({ title: () => t('patchworkshop.title') })
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col overflow-hidden bg-slate-50">
    <PatchWorkShopTool />
  </div>
</template>
