<script setup lang="ts">
import { usePixelStitchProjectsContext } from '~/composables/usePixelStitchProjects'
import { PROJECT_NAME_MAX } from '~/composables/pixelStitch/types'

/**
 * The open projects, as tabs on the Void header (ThreadbareVoidHeader).
 *
 * Built by hand rather than with UTabs: each tab carries its own close button,
 * and UTabs' trigger is itself a button, so the close control would have to
 * nest a button inside a button. Here a tab is a pair of siblings — the tab
 * proper and its close — inside a plain wrapper.
 */
const projects = usePixelStitchProjectsContext()
const { t } = useI18n()

const startShowing = computed(() => projects.activeId.value === null)

// ─── Keyboard ───────────────────────────────────────────────────────────────

// Roving focus, as a tablist expects: only the selected tab sits in the Tab
// order, and the arrow keys move between tabs (and select them as they go).
const tabRefs = new Map<string, HTMLElement>()

function setTabRef(id: string, element: unknown) {
  const el = (element as { $el?: HTMLElement } | null)?.$el ?? element
  if (el instanceof HTMLElement) tabRefs.set(id, el)
  else tabRefs.delete(id)
}

function onTabKeyDown(event: KeyboardEvent, id: string) {
  const ids = projects.openIds.value
  const index = ids.indexOf(id)
  let next: string | undefined
  if (event.key === 'ArrowRight') next = ids[(index + 1) % ids.length]
  else if (event.key === 'ArrowLeft') next = ids[(index - 1 + ids.length) % ids.length]
  else if (event.key === 'Home') next = ids[0]
  else if (event.key === 'End') next = ids.at(-1)
  else if (event.key === 'F2') {
    event.preventDefault()
    startRename(id)
    return
  }
  if (!next) return
  event.preventDefault()
  projects.activate(next)
  nextTick(() => tabRefs.get(next)?.focus())
}

// ─── Rename ─────────────────────────────────────────────────────────────────

const renaming = ref<string | null>(null)
const draft = ref('')
const renameInput = ref<{ inputRef?: HTMLInputElement } | null>(null)

function startRename(id: string) {
  const project = projects.byId(id)
  if (!project) return
  projects.activate(id)
  draft.value = project.name
  renaming.value = id
  nextTick(() => {
    renameInput.value?.inputRef?.focus()
    renameInput.value?.inputRef?.select()
  })
}

// Enter and blur both commit, so the name ends where the artist left it; an
// empty name is not a name, and keeps the old one.
function commitRename() {
  const id = renaming.value
  if (id === null) return
  renaming.value = null
  projects.rename(id, draft.value)
  nextTick(() => tabRefs.get(id)?.focus())
}

function cancelRename() {
  const id = renaming.value
  renaming.value = null
  if (id) nextTick(() => tabRefs.get(id)?.focus())
}
</script>

<template>
  <nav class="flex h-full min-w-0 items-end gap-1" :aria-label="t('pixelStitch.projects.tabsLabel')">
    <!-- Scrolls sideways rather than squashing the tabs, so a name stays
         readable however many are open. -->
    <div role="tablist" :aria-label="t('pixelStitch.projects.tabsLabel')" class="flex min-w-0 items-end gap-1 overflow-x-auto overflow-y-hidden">
      <div
        v-for="project in projects.openProjects.value"
        :key="project.id"
        class="relative flex h-[42px] max-w-[240px] min-w-[120px] shrink-0 rounded-t-[5px] transition-colors"
        :class="project.id === projects.activeId.value
          ? 'bg-tb-panel text-tb-ink'
          : 'bg-tb-tab text-tb-muted hover:bg-tb-hover'"
      >
        <UInput
          v-if="renaming === project.id"
          ref="renameInput"
          v-model="draft"
          :maxlength="PROJECT_NAME_MAX"
          :aria-label="t('pixelStitch.projects.rename')"
          size="xs"
          class="my-auto ml-2 mr-1 min-w-0 grow"
          :ui="{ base: 'tb:px-2 tb:text-[14px] tb:shadow-none' }"
          @blur="commitRename"
          @keydown.enter.prevent="commitRename"
          @keydown.esc.prevent="cancelRename"
        />
        <UTooltip v-else :text="project.name" :content="{ side: 'bottom' }" class="min-w-0 grow">
          <!-- The wrapper paints the tab's hover and selected state, so the
               button's own fills are cleared rather than stacked on it. Its
               focus ring is drawn inside: the strip clips anything outside. -->
          <UButton
            :ref="element => setTabRef(project.id, element)"
            role="tab"
            color="neutral"
            variant="ghost"
            :aria-selected="project.id === projects.activeId.value"
            :tabindex="project.id === projects.activeId.value ? 0 : -1"
            :aria-label="t('pixelStitch.projects.tabLabel', { name: project.name, size: `${project.canvasSize}×${project.canvasSize}` })"
            class="tb:h-full tb:w-full tb:min-w-0 tb:gap-2 tb:rounded-none tb:rounded-tl-[5px] tb:pl-3.5 tb:pr-1 tb:text-left tb:text-[19px] tb:text-inherit tb:hover:bg-transparent tb:active:bg-transparent tb:focus-visible:outline-offset-[-4px]"
            @click="projects.activate(project.id)"
            @dblclick="startRename(project.id)"
            @keydown="onTabKeyDown($event, project.id)"
          >
            <span
              class="shrink-0 rounded-[4px] px-[5px] py-[2px] font-sans text-[11px] leading-none font-semibold tabular-nums"
              :class="project.id === projects.activeId.value ? 'bg-tb-selected text-tb-ink' : 'bg-tb-track text-tb-muted'"
              aria-hidden="true"
            >{{ project.canvasSize }}</span>
            <span class="truncate">{{ project.name }}</span>
          </UButton>
        </UTooltip>
        <UTooltip :text="t('pixelStitch.projects.closeTooltip')" :content="{ side: 'bottom' }">
          <UButton
            icon="lucide:x"
            color="neutral"
            variant="ghost"
            size="xs"
            :aria-label="t('pixelStitch.projects.close', { name: project.name })"
            class="tb:my-auto tb:mr-2 tb:size-5 tb:shrink-0 tb:justify-center tb:p-0 tb:text-current"
            @click="projects.close(project.id)"
          />
        </UTooltip>
      </div>

      <!-- While the start screen is up it is the tab in front, so the strip
           says where the artist is instead of showing no tab selected. -->
      <div
        v-if="startShowing"
        class="relative flex h-[42px] shrink-0 items-center rounded-t-[5px] bg-tb-panel text-tb-ink"
      >
        <span
          role="tab"
          aria-selected="true"
          tabindex="0"
          class="flex min-w-0 grow items-center gap-2 pl-3.5 pr-1 font-jersey text-[19px] leading-none outline-tb-focus focus-visible:outline-2 focus-visible:-outline-offset-4"
        >
          <UIcon name="lucide:sparkles" class="size-3.5 shrink-0" />
          <span class="truncate">{{ t('pixelStitch.projects.newTab') }}</span>
        </span>
        <UButton
          v-if="projects.openIds.value.length"
          icon="lucide:x"
          color="neutral"
          variant="ghost"
          size="xs"
          :aria-label="t('pixelStitch.projects.closeNewTab')"
          class="tb:my-auto tb:mr-2 tb:size-5 tb:shrink-0 tb:justify-center tb:p-0"
          @click="projects.closeStart()"
        />
        <span v-else class="w-2" />
      </div>
    </div>

    <!-- On the start screen there is no other project to start: the start tab
         already is the new one. -->
    <UTooltip v-if="!startShowing" :text="t('pixelStitch.projects.new')" :content="{ side: 'bottom' }">
      <UButton
        icon="lucide:plus"
        color="neutral"
        variant="ghost"
        :aria-label="t('pixelStitch.projects.new')"
        class="tb:size-[42px] tb:shrink-0 tb:justify-center tb:rounded-none tb:rounded-t-[5px] tb:bg-tb-tab tb:p-0 tb:focus-visible:outline-offset-[-4px]"
        @click="projects.showStart()"
      />
    </UTooltip>
  </nav>
</template>
