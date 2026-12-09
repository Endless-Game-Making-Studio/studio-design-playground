<script setup lang="ts">
import { provideFocusOpenedProject, providePatchWorkShopProjects, usePatchWorkShopProjects } from '~/composables/usePatchWorkShopProjects'

const projects = usePatchWorkShopProjects()
providePatchWorkShopProjects(projects)

// A file opens in a new tab and leaves the control that asked for it behind,
// hidden with the tab it was on or gone with the start screen. Focus moves to
// the new tab, so a screen reader names the project that just opened.
const tabs = useTemplateRef<{ focusTab: (id: string) => void }>('tabs')

provideFocusOpenedProject(async () => {
  await nextTick()
  const id = projects.activeId.value
  if (id) tabs.value?.focusTab(id)
})

// Create project takes its button away with the start screen, so focus goes
// into the new project's editor once that has rendered.
const workspaces = useTemplateRef<{ projectId: string, focusEditor: () => void }[]>('workspaces')

async function focusEditor(id: string) {
  await nextTick()
  workspaces.value?.find(workspace => workspace.projectId === id)?.focusEditor()
}
</script>

<template>
  <!-- The Threadbare look reaches only what sits inside this scope; the
       platform bar above it keeps the platform's. No `--tb-tool` here: every
       tool takes the default colour for now. -->
  <ThreadbareScope class="flex min-h-0 flex-1 flex-col bg-tb-panel">
    <!-- Nothing renders until storage has been read: showing the start screen
         first would flash it at someone whose tabs are about to come back. -->
    <ClientOnly>
      <template v-if="projects.ready.value">
        <!-- No size chip on the tabs: every composition is 256 × 256. -->
        <ThreadbareVoidHeader tool-name="PatchWorkShop">
          <ThreadbareProjectTabs ref="tabs" :projects="projects" i18n-prefix="patchworkshop.projects" />
        </ThreadbareVoidHeader>

        <PatchWorkShopStartScreen
          v-if="projects.activeId.value === null"
          role="tabpanel"
          @created="focusEditor"
        />

        <!-- Every open tab stays mounted, hidden while another is in front, so
             its undo history, zoom and selection survive a switch. -->
        <PatchWorkShopWorkspace
          v-for="id in projects.openIds.value"
          v-show="id === projects.activeId.value"
          ref="workspaces"
          :key="id"
          :project-id="id"
          :active="id === projects.activeId.value"
          role="tabpanel"
        />
      </template>
    </ClientOnly>
  </ThreadbareScope>
</template>
