<template>
  <!-- The Threadbare look reaches only what sits inside this scope; the
       platform bar above it keeps the platform's. No `--tb-tool` here: every
       tool takes the default colour for now. -->
  <ThreadbareScope class="flex min-h-0 flex-1 flex-col bg-tb-panel">
    <!-- The default slot is where project tabs go once PatchWorkShop has
         several files. -->
    <ThreadbareVoidHeader tool-name="PatchWorkShop" />
    <PatchWorkShopWorkspace />
  </ThreadbareScope>
</template>
