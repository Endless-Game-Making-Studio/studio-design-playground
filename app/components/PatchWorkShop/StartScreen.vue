<script setup lang="ts">
import type { PatchWorkShopProjectData } from '~/composables/patchWorkShop/types'
import { emptyProjectData, handOffNewProject, loadProject, openProjectFileInNewTab, preloadProject } from '~/composables/patchWorkShop/persistence'
import { PROJECT_NAME_MAX } from '~/composables/toolProjects/store'
import { useFocusOpenedProject, usePatchWorkShopProjectsContext } from '~/composables/usePatchWorkShopProjects'
import { useNoticeLine } from '~/composables/usePatchWorkShop'

/**
 * What PatchWorkShop shows when no project tab is in front: a form to start a
 * new project, and every saved project below it, so a closed tab is always one
 * click from coming back. Built like Pixel Stitch's, without the board sizes
 * (every composition is 256 × 256) and without examples.
 */
const projects = usePatchWorkShopProjectsContext()
const { t, locale } = useI18n()

// Pre-filled so a project can be made without stopping to think of a name, and
// refreshed each time the screen comes back so the suggestion is never taken.
const name = ref(projects.suggestName())
const nameValid = computed(() => name.value.trim().length > 0)

const nameInput = ref<{ inputRef?: HTMLInputElement } | null>(null)

onMounted(() => {
  nameInput.value?.inputRef?.focus()
  nameInput.value?.inputRef?.select()
})

const emit = defineEmits<{
  created: [id: string]
}>()

// The new tab's editor says when storage refused the project, as it does for
// a file that opened.
function create() {
  if (!nameValid.value) return
  const created = projects.create(name.value)
  if (!created) return
  handOffNewProject(created.id, { data: emptyProjectData(), skipped: 0, saved: created.saved })
  emit('created', created.id)
}

// No editor here, so the screen keeps a notice line of its own for a file
// that couldn't be read, or a project list storage refused. A file that
// opens leaves this screen for its tab.
const { notice, notify } = useNoticeLine()
const focusOpened = useFocusOpenedProject()

watch(projects.listSaveFailures, () => notify('storageFull', 'error'))

// By the time a file has opened this screen is gone, its tab in front: an emit
// from an unmounted component is dropped, so the tool's focus is called instead.
async function openFile() {
  const result = await openProjectFileInNewTab(projects, t)
  if (result === 'failed') notify('failedToOpenFile', 'error')
  else if (result === 'opened') focusOpened()
}

// ─── List ───────────────────────────────────────────────────────────────────

// Each row's thumbnail is drawn from the stored project. The screen is mounted
// afresh every time it shows, so reading once here sees every save made
// before; a save still waiting in an open tab lands later and bumps that
// project's `updatedAt`, which reads it again.
const stored = ref<Record<string, PatchWorkShopProjectData | null>>({})

onMounted(async () => {
  if (!projects.persist) return
  for (const project of projects.recentProjects.value) {
    await preloadProject(project.id)
    stored.value[project.id] = loadProject(project.id)
  }
})

watch(() => projects.projects.value.map(project => [project.id, project.updatedAt] as const), (now, before) => {
  if (!projects.persist) return
  const was = new Map(before)
  for (const [id, updatedAt] of now) {
    if (was.has(id) && was.get(id) !== updatedAt) stored.value[id] = loadProject(id)
  }
})

// Western digits in every language: numbers in the tool stay in Inter, which
// has no Arabic-Indic digits.
const relative = computed(() => new Intl.RelativeTimeFormat(`${locale.value}-u-nu-latn`, { numeric: 'auto' }))

function editedAgo(timestamp: number) {
  const minutes = Math.round((Date.now() - timestamp) / 60000)
  const format = relative.value
  if (minutes < 1) return t('patchworkshop.projects.editedJustNow')
  if (minutes < 60) return t('patchworkshop.projects.edited', { when: format.format(-minutes, 'minute') })
  const hours = Math.round(minutes / 60)
  if (hours < 24) return t('patchworkshop.projects.edited', { when: format.format(-hours, 'hour') })
  return t('patchworkshop.projects.edited', { when: format.format(-Math.round(hours / 24), 'day') })
}

const isOpen = (id: string) => projects.openIds.value.includes(id)

function meta(id: string, updatedAt: number) {
  const edited = editedAgo(updatedAt)
  return isOpen(id) ? `${t('patchworkshop.projects.openBadge')} · ${edited}` : edited
}

// ─── Look ───────────────────────────────────────────────────────────────────

// Panels keep a solid ink edge in Figma; only controls take the dotted one.
const panel = 'stitch rounded-[6px] border-2 border-solid border-tb-ink bg-tb-panel shadow-[0_3px_0_var(--tb-shadow)] [--tb-stitch-color:var(--tb-stitch-light)]'
const fieldLabel = 'text-[13px] font-medium text-tb-ink'
const tag = 'rounded-[4px] bg-tb-track py-0.5 font-semibold text-tb-ink ring-0'
</script>

<template>
  <!-- The knit ground stays put while the column scrolls over it. The column
       sits in the middle of the screen while it fits, as Figma draws it. -->
  <ThreadbareStage class="grow">
    <div class="min-h-0 grow overflow-y-auto px-4 py-10 sm:px-6">
      <div class="mx-auto flex min-h-full max-w-[760px] flex-col justify-center gap-10">
        <!-- The notice hangs in the gap under the card, so the list below
             doesn't move when one comes and goes. -->
        <div class="relative">
          <!-- UPageCard, the platform's card primitive (DESIGN.md), drawn as a
               Threadbare panel: solid ink edge, hard shadow, the light stitch. -->
          <UPageCard
            variant="naked"
            :ui="{ root: panel, container: 'p-5 sm:p-8' }"
            aria-labelledby="patchworkshop-new-project"
          >
            <template #body>
              <h1 id="patchworkshop-new-project" class="font-jersey text-[32px] leading-none font-normal text-tb-ink">
                {{ t('patchworkshop.projects.newTitle') }}
              </h1>
              <p class="mt-1.5 text-sm text-tb-muted">{{ t('patchworkshop.projects.newSubtitle') }}</p>

              <form class="mt-6 flex flex-col gap-6" @submit.prevent="create">
                <UFormField
                  :label="t('patchworkshop.projects.nameLabel')"
                  :hint="`${name.length}/${PROJECT_NAME_MAX}`"
                  :ui="{ label: fieldLabel, hint: 'text-xs text-tb-muted tabular-nums', container: 'mt-2' }"
                >
                  <UInput
                    ref="nameInput"
                    v-model="name"
                    :maxlength="PROJECT_NAME_MAX"
                    class="w-full"
                    autocomplete="off"
                    data-testid="project-name"
                  />
                </UFormField>

                <div class="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-center">
                  <p class="max-w-[380px] text-xs text-tb-muted">{{ t('patchworkshop.projects.saveHint') }}</p>
                  <div class="flex items-center justify-end gap-2.5">
                    <UButton
                      :label="t('patchworkshop.files.openFile')"
                      icon="lucide:folder"
                      color="neutral"
                      variant="outline"
                      class="justify-center"
                      @click="openFile"
                    />
                    <!-- The one primary action on this screen: the tool colour. -->
                    <UButton
                      type="submit"
                      :label="t('patchworkshop.projects.create')"
                      icon="lucide:plus"
                      color="primary"
                      :disabled="!nameValid"
                      class="justify-center"
                    />
                  </div>
                </div>
              </form>
            </template>
          </UPageCard>
          <PatchWorkShopNoticeBar :notice="notice" class="absolute inset-x-0 top-full" />
        </div>

        <section :aria-label="t('patchworkshop.projects.listTitle')" class="flex flex-col gap-4">
          <div class="flex items-center justify-between gap-3">
            <h2 class="font-jersey text-[32px] leading-none font-normal text-tb-ink">
              {{ t('patchworkshop.projects.listTitle') }}
            </h2>
            <UBadge :label="String(projects.projects.value.length)" color="neutral" variant="soft" :class="tag" class="px-2 text-xs" />
          </div>

          <ul v-if="projects.recentProjects.value.length" class="flex flex-col gap-2" data-testid="project-list">
            <!-- The open button stretches over the whole row; the delete
                 button comes later in the row, so it stays on top of that and
                 keeps its own clicks. -->
            <ThreadbareListRow
              v-for="project in projects.recentProjects.value"
              :key="project.id"
              as="li"
            >
              <button
                type="button"
                class="flex min-w-0 grow items-center gap-2.5 text-left outline-none after:absolute after:inset-[-2px] after:rounded-[6px] focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-tb-focus focus-visible:after:outline-solid"
                :aria-label="t(isOpen(project.id) ? 'patchworkshop.projects.switchTo' : 'patchworkshop.projects.open', { name: project.name })"
                @click="projects.open(project.id)"
              >
                <PatchWorkShopProjectThumbnail :data="stored[project.id] ?? null" />
                <span class="min-w-0 truncate font-jersey text-[20px] leading-none">{{ project.name }}</span>
                <!-- On a narrow screen the date gives way before the name does. -->
                <span class="ml-auto min-w-0 shrink-[4] truncate text-[13px] text-tb-muted tabular-nums" data-testid="project-meta">
                  {{ meta(project.id, project.updatedAt) }}
                </span>
              </button>
              <template #trailing>
                <HoldToConfirm
                  :label="t('patchworkshop.projects.delete', { name: project.name })"
                  class="text-tb-ink"
                  @confirm="projects.remove(project.id)"
                />
              </template>
            </ThreadbareListRow>
          </ul>
          <UPageCard v-else variant="naked" :ui="{ root: panel, container: 'p-1.5 sm:p-1.5' }">
            <template #body>
              <UEmpty
                :description="t('patchworkshop.projects.empty')"
                variant="naked"
                :ui="{ description: 'text-sm text-tb-muted' }"
              />
            </template>
          </UPageCard>
        </section>
      </div>
    </div>
  </ThreadbareStage>
</template>
