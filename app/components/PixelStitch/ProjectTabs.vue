<script setup lang="ts">
import { usePixelStitchProjectsContext } from '~/composables/usePixelStitchProjects'
import type { ProjectSummary } from '~/composables/pixelStitch/types'

/**
 * Pixel Stitch's project tabs: the shared strip with each tab's board size as
 * its chip ("32" shown, "32×32" read after the name).
 */
const projects = usePixelStitchProjectsContext()

const sizeBadge = (project: ProjectSummary) => ({
  text: String(project.canvasSize),
  label: `${project.canvasSize}×${project.canvasSize}`
})
</script>

<template>
  <ThreadbareProjectTabs :projects="projects" i18n-prefix="pixelStitch.projects" :badge="sizeBadge" />
</template>
