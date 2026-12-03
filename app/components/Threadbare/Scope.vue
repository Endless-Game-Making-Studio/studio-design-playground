<script setup lang="ts">
import { portalTargetInjectionKey } from '#ui/composables/usePortal'

/**
 * The root of a Threadbare tool. Everything inside takes the Threadbare tokens
 * and the light theme, and Nuxt UI components take the Threadbare look (the
 * `tb:` classes in app/theme/threadbare). Set `--tb-tool` on this element to
 * give a tool its own colour.
 */

// Menus, tooltips and modals opened inside the tool render into the tool's own
// root instead of <body>, so they carry its tokens and its look. Until the
// root exists they fall back to <body>, which nothing opens before mount.
const portal = useTemplateRef<HTMLElement>('portal')
provide(portalTargetInjectionKey, computed(() => portal.value ?? 'body'))

// The web leaves <html lang> alone, so the tool says its own language: screen
// readers switch voice, and threadbare.css picks the Arabic typefaces by it.
const { locale } = useI18n()
</script>

<template>
  <div class="threadbare light" :lang="locale">
    <!-- `light` is Nuxt UI's own class for its light colour values; the tool
         keeps them whatever mode the platform is in. -->
    <slot />
    <!-- Above the tool's own raised bars (the action bar is z-10), so a menu
         that opens over one is not cut by it. -->
    <div ref="portal" class="relative z-50" />
  </div>
</template>
