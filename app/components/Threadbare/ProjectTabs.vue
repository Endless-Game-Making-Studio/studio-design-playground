<script setup lang="ts" generic="Summary extends ToolProjectSummary">
import type { ProjectTabsSource } from '~/composables/useToolProjects'
import { PROJECT_NAME_MAX } from '~/composables/toolProjects/store'
import type { ToolProjectSummary } from '~/composables/toolProjects/store'

/**
 * A tool's open projects, as tabs on the Void header (ThreadbareVoidHeader).
 *
 * Built by hand rather than with UTabs: each tab carries its own close button,
 * and UTabs' trigger is itself a button, so the close control would have to
 * nest a button inside a button. Here a tab is a pair of siblings — the tab
 * proper and its close — inside a plain wrapper.
 */
const props = defineProps<{
  projects: ProjectTabsSource<Summary>
  /** Where the strings live, with the key names of `pixelStitch.projects`. */
  i18nPrefix: string
  /**
   * A chip before the name: `text` is shown, `label` is read after the name
   * (`tabLabel`). A tool whose projects all look alike leaves it out, and the
   * tab is then named by the project's name alone.
   */
  badge?: (project: Summary) => { text: string, label: string }
}>()

const { t } = useI18n()
const text = (key: string, params?: Record<string, unknown>) => t(`${props.i18nPrefix}.${key}`, params ?? {})

const startShowing = computed(() => props.projects.activeId.value === null)

function tabLabel(project: Summary) {
  const badge = props.badge?.(project)
  return badge ? text('tabLabel', { name: project.name, size: badge.label }) : project.name
}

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
  const ids = props.projects.openIds.value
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
  props.projects.activate(next)
  nextTick(() => tabRefs.get(next)?.focus())
}

function focusTab(id: string) {
  tabRefs.get(id)?.focus()
}

defineExpose({ focusTab })

// ─── Rename ─────────────────────────────────────────────────────────────────

const renaming = ref<string | null>(null)
const draft = ref('')
// Set through a function ref: a plain `ref` inside the tabs' `v-for` holds an
// array, and the field would never get focus.
let renameInput: { inputRef?: HTMLInputElement } | null = null

function setRenameInput(element: unknown) {
  renameInput = element as { inputRef?: HTMLInputElement } | null
}

function startRename(id: string) {
  const project = props.projects.byId(id)
  if (!project) return
  props.projects.activate(id)
  draft.value = project.name
  renaming.value = id
  nextTick(() => {
    renameInput?.inputRef?.focus()
    renameInput?.inputRef?.select()
  })
}

// Enter and blur both commit, so the name ends where the person left it; an
// empty name is not a name, and keeps the old one.
function commitRename() {
  const id = renaming.value
  if (id === null) return
  renaming.value = null
  props.projects.rename(id, draft.value)
  nextTick(() => tabRefs.get(id)?.focus())
}

function cancelRename() {
  const id = renaming.value
  renaming.value = null
  if (id) nextTick(() => tabRefs.get(id)?.focus())
}
</script>

<template>
  <nav class="flex h-full min-w-0 items-end gap-1" :aria-label="text('tabsLabel')">
    <!-- Scrolls sideways rather than squashing the tabs, so a name stays
         readable however many are open. -->
    <div role="tablist" :aria-label="text('tabsLabel')" class="flex min-w-0 items-end gap-1 overflow-x-auto overflow-y-hidden">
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
          :ref="setRenameInput"
          v-model="draft"
          :maxlength="PROJECT_NAME_MAX"
          :aria-label="text('rename')"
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
            :aria-label="tabLabel(project)"
            class="tb:h-full tb:w-full tb:min-w-0 tb:gap-2 tb:rounded-none tb:rounded-tl-[5px] tb:pl-3.5 tb:pr-1 tb:text-left tb:text-[19px] tb:text-inherit tb:hover:bg-transparent tb:active:bg-transparent tb:focus-visible:outline-offset-[-4px]"
            @click="projects.activate(project.id)"
            @dblclick="startRename(project.id)"
            @keydown="onTabKeyDown($event, project.id)"
          >
            <span
              v-if="badge"
              class="shrink-0 rounded-[4px] px-[5px] py-[2px] font-sans text-[11px] leading-none font-semibold tabular-nums"
              :class="project.id === projects.activeId.value ? 'bg-tb-selected text-tb-ink' : 'bg-tb-track text-tb-muted'"
              aria-hidden="true"
            >{{ badge(project).text }}</span>
            <span class="truncate">{{ project.name }}</span>
          </UButton>
        </UTooltip>
        <UTooltip :text="text('closeTooltip')" :content="{ side: 'bottom' }">
          <UButton
            icon="lucide:x"
            color="neutral"
            variant="ghost"
            size="xs"
            :aria-label="text('close', { name: project.name })"
            class="tb:my-auto tb:mr-2 tb:size-5 tb:shrink-0 tb:justify-center tb:p-0 tb:text-current"
            @click="projects.close(project.id)"
          />
        </UTooltip>
      </div>

      <!-- While the start screen is up it is the tab in front, so the strip
           says where the person is instead of showing no tab selected. -->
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
          <span class="truncate">{{ text('newTab') }}</span>
        </span>
        <UButton
          v-if="projects.openIds.value.length"
          icon="lucide:x"
          color="neutral"
          variant="ghost"
          size="xs"
          :aria-label="text('closeNewTab')"
          class="tb:my-auto tb:mr-2 tb:size-5 tb:shrink-0 tb:justify-center tb:p-0"
          @click="projects.closeStart()"
        />
        <span v-else class="w-2" />
      </div>
    </div>

    <!-- On the start screen there is no other project to start: the start tab
         already is the new one. -->
    <UTooltip v-if="!startShowing" :text="text('new')" :content="{ side: 'bottom' }">
      <UButton
        icon="lucide:plus"
        color="neutral"
        variant="ghost"
        :aria-label="text('new')"
        class="tb:size-[42px] tb:shrink-0 tb:justify-center tb:rounded-none tb:rounded-t-[5px] tb:bg-tb-tab tb:p-0 tb:focus-visible:outline-offset-[-4px]"
        @click="projects.showStart()"
      />
    </UTooltip>
  </nav>
</template>
