<script setup lang="ts">
import type { RadioGroupItem, SelectItem } from '@nuxt/ui'
import { usePixelStitchProjectsContext } from '~/composables/usePixelStitchProjects'
import { saveLocale, type PixelStitchLocale } from '~/composables/pixelStitch/locale'
import { CANVAS_SIZES, DEFAULT_CANVAS_SIZE, PROJECT_NAME_MAX } from '~/composables/pixelStitch/types'
import { EXAMPLE_PROJECTS, loadExampleProject, type ExampleProject } from '~/composables/pixelStitch/examples'

/**
 * What Pixel Stitch shows when no project tab is in front: a form to start a
 * new project, and every saved project below it, so a closed tab is always one
 * click from coming back.
 */
const projects = usePixelStitchProjectsContext()
const { t, locale, locales, setLocale } = useI18n()

// Pre-filled so a project can be made without stopping to think of a name, and
// refreshed each time the screen comes back so the suggestion is never taken.
const name = ref(projects.suggestName())
const size = ref<number>(DEFAULT_CANVAS_SIZE)
const nameValid = computed(() => name.value.trim().length > 0)

const nameInput = ref<{ inputRef?: HTMLInputElement } | null>(null)

onMounted(() => {
  nameInput.value?.inputRef?.focus()
  nameInput.value?.inputRef?.select()
})

// The hint is drawn by the size card, not as the radio's description, so the
// card can hold the picture, the size and the hint in one piece.
const sizeItems = computed<RadioGroupItem[]>(() =>
  CANVAS_SIZES.map(value => ({ value, label: `${value}×${value}` }))
)

const sizeOf = (item: RadioGroupItem) => Number((item as RadioGroupItem & { value: number }).value)

function create() {
  if (!nameValid.value) return
  projects.create(name.value, size.value)
}

// ─── Examples ───────────────────────────────────────────────────────────────

// Each opens as a new project, so the bundled example is never drawn over.
const opening = ref<string | null>(null)

async function openExample(example: ExampleProject) {
  if (opening.value) return
  opening.value = example.id
  try {
    projects.importProject(example.name, await loadExampleProject(example))
  } finally {
    opening.value = null
  }
}

// ─── List ───────────────────────────────────────────────────────────────────

// Western digits in every language: numbers in the tool stay in Inter, which
// has no Arabic-Indic digits (spec #59).
const relative = computed(() => new Intl.RelativeTimeFormat(`${locale.value}-u-nu-latn`, { numeric: 'auto' }))

function editedAgo(timestamp: number) {
  const minutes = Math.round((Date.now() - timestamp) / 60000)
  const format = relative.value
  if (minutes < 1) return t('pixelStitch.projects.editedJustNow')
  if (minutes < 60) return t('pixelStitch.projects.edited', { when: format.format(-minutes, 'minute') })
  const hours = Math.round(minutes / 60)
  if (hours < 24) return t('pixelStitch.projects.edited', { when: format.format(-hours, 'hour') })
  return t('pixelStitch.projects.edited', { when: format.format(-Math.round(hours / 24), 'day') })
}

const isOpen = (id: string) => projects.openIds.value.includes(id)

// ─── Look ───────────────────────────────────────────────────────────────────

// Panels keep a solid ink edge in Figma; only controls take the dotted one.
const panel = 'stitch rounded-[6px] border-2 border-solid border-tb-ink bg-tb-panel shadow-[0_3px_0_var(--tb-shadow)] [--tb-stitch-color:var(--tb-stitch-light)]'
const fieldLabel = 'text-[13px] font-medium text-tb-ink'
// The small grey tags: the project count and "Open".
const tag = 'rounded-[4px] bg-tb-track py-0.5 font-semibold text-tb-ink ring-0'

// ─── Desktop only: language and version ─────────────────────────────────────

// The web keeps its language control in the account menu, and its version is
// the platform's, so neither belongs on its start screen.
const { isDesktop, appVersion } = useRuntimeConfig().public

const languageItems = computed<SelectItem[]>(() =>
  locales.value.map(l => ({ label: l.name ?? l.code, value: l.code }))
)

const language = computed({
  get: () => locale.value,
  set: (value: PixelStitchLocale) => {
    saveLocale(value)
    setLocale(value)
  }
})
</script>

<template>
  <!-- The knit ground stays put while the column scrolls over it. -->
  <ThreadbareStage class="grow">
    <div class="min-h-0 grow overflow-y-auto px-4 py-10 sm:px-6">
      <div class="mx-auto flex max-w-[760px] flex-col gap-10">
        <!-- UPageCard, the platform's card primitive (DESIGN.md), drawn as a
             Threadbare panel: solid ink edge, hard shadow, the light stitch. -->
        <UPageCard
          variant="naked"
          :ui="{ root: panel, container: 'p-5 sm:p-8' }"
          aria-labelledby="pixel-stitch-new-project"
        >
          <template #body>
            <h1 id="pixel-stitch-new-project" class="font-jersey text-[32px] leading-none font-normal text-tb-ink">
              {{ t('pixelStitch.projects.newTitle') }}
            </h1>
            <p class="mt-1.5 text-sm text-tb-muted">{{ t('pixelStitch.projects.newSubtitle') }}</p>

            <form class="mt-6 flex flex-col gap-6" @submit.prevent="create">
              <UFormField
                :label="t('pixelStitch.projects.nameLabel')"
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

              <URadioGroup
                v-model="size"
                :items="sizeItems"
                :legend="t('pixelStitch.projects.sizeLabel')"
                variant="card"
                indicator="hidden"
                orientation="horizontal"
                :ui="{
                  legend: `mb-2 ${fieldLabel}`,
                  fieldset: 'grid grid-cols-2 gap-3 sm:grid-cols-4',
                  // The size card draws the whole item; the radio item keeps
                  // only the focus ring, since its hidden radio holds focus.
                  item: 'cursor-pointer rounded-[6px] border-0 p-0 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-tb-focus',
                  wrapper: 'w-full',
                  label: 'block'
                }"
              >
                <template #label="{ item }">
                  <ThreadbareSizeCard
                    :label="String(item.label)"
                    :hint="t(`pixelStitch.projects.sizeHint.${sizeOf(item)}`)"
                    :badge="sizeOf(item) === DEFAULT_CANVAS_SIZE ? t('pixelStitch.projects.sizeDefault') : undefined"
                    :selected="sizeOf(item) === size"
                  >
                    <template #preview>
                      <PixelStitchSizePreview :size="sizeOf(item)" class="size-14" />
                    </template>
                  </ThreadbareSizeCard>
                </template>
              </URadioGroup>

              <div class="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-center">
                <p class="max-w-[380px] text-xs text-tb-muted">{{ t('pixelStitch.projects.sizeLater') }}</p>
                <!-- The one primary action on this screen: the tool colour. -->
                <UButton
                  type="submit"
                  :label="t('pixelStitch.projects.create')"
                  icon="lucide:plus"
                  color="primary"
                  :disabled="!nameValid"
                  class="justify-center"
                />
              </div>
            </form>
          </template>
        </UPageCard>

        <section :aria-label="t('pixelStitch.projects.listTitle')" class="flex flex-col gap-4">
          <div class="flex items-center justify-between gap-3">
            <h2 class="font-jersey text-[32px] leading-none font-normal text-tb-ink">
              {{ t('pixelStitch.projects.listTitle') }}
            </h2>
            <UBadge :label="String(projects.projects.value.length)" color="neutral" variant="soft" :class="tag" class="px-2 text-xs" />
          </div>

          <ul v-if="projects.recentProjects.value.length" class="flex flex-col gap-2" data-testid="project-list">
            <!-- The same row as a layer. The open button stretches over the
                 whole row; the delete button comes later in the row, so it
                 stays on top of that and keeps its own clicks. -->
            <ThreadbareListRow
              v-for="project in projects.recentProjects.value"
              :key="project.id"
              as="li"
            >
              <button
                type="button"
                class="flex min-w-0 grow items-center gap-2.5 text-left outline-none after:absolute after:inset-[-2px] after:rounded-[6px] focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-tb-focus focus-visible:after:outline-solid"
                :aria-label="t(isOpen(project.id) ? 'pixelStitch.projects.switchTo' : 'pixelStitch.projects.open', { name: project.name })"
                @click="projects.open(project.id)"
              >
                <span class="grid size-7 shrink-0 place-items-center rounded-[3px] border border-tb-divider bg-tb-panel text-[10px] font-semibold text-tb-muted tabular-nums">
                  {{ project.canvasSize }}
                </span>
                <span class="min-w-0 truncate font-jersey text-[20px] leading-none">{{ project.name }}</span>
                <!-- On a narrow screen the date gives way before the name does. -->
                <span class="ml-auto min-w-0 shrink-[4] truncate text-[13px] text-tb-muted tabular-nums">
                  {{ project.canvasSize }}×{{ project.canvasSize }} · {{ editedAgo(project.updatedAt) }}
                </span>
                <UBadge
                  v-if="isOpen(project.id)"
                  :label="t('pixelStitch.projects.openBadge')"
                  color="neutral"
                  variant="soft"
                  :class="tag"
                  class="shrink-0 px-1.5 text-[10px]"
                />
              </button>
              <template #trailing>
                <HoldToConfirm
                  :label="t('pixelStitch.projects.delete', { name: project.name })"
                  class="text-tb-ink"
                  @confirm="projects.remove(project.id)"
                />
              </template>
            </ThreadbareListRow>
          </ul>
          <!-- Not drawn in Figma: the same panel as above around the message
               it had before. -->
          <UPageCard v-else variant="naked" :ui="{ root: panel, container: 'p-1.5 sm:p-1.5' }">
            <template #body>
              <UEmpty
                icon="lucide:layers"
                :description="t('pixelStitch.projects.empty')"
                variant="naked"
                :ui="{ description: 'text-sm text-tb-muted' }"
              />
            </template>
          </UPageCard>
        </section>

        <!-- Below the projects and quieter than them: a way in, not the work
             itself. Plain buttons rather than sewn rows, so they don't read as
             projects of one's own. -->
        <section aria-labelledby="pixel-stitch-examples" class="flex flex-col gap-2" data-testid="examples">
          <h2 id="pixel-stitch-examples" :class="fieldLabel">
            {{ t('pixelStitch.projects.examplesTitle') }}
          </h2>
          <ul class="flex flex-col">
            <li v-for="example in EXAMPLE_PROJECTS" :key="example.id">
              <UButton
                variant="ghost"
                color="neutral"
                block
                :loading="opening === example.id"
                :disabled="opening !== null"
                :aria-label="t('pixelStitch.projects.openExample', { name: example.name })"
                class="justify-start gap-2.5 px-2 text-tb-ink hover:bg-tb-hover"
                @click="openExample(example)"
              >
                <template #leading>
                  <img :src="example.thumbnail" alt="" class="size-7 shrink-0 rounded-[3px] border border-tb-divider bg-tb-panel [image-rendering:pixelated]">
                </template>
                <span class="font-sans text-sm font-normal">{{ example.name }}</span>
              </UButton>
            </li>
          </ul>
        </section>

        <footer v-if="isDesktop" class="flex flex-wrap items-center justify-between gap-4">
          <UFormField
            :label="t('pixelStitch.desktop.language')"
            orientation="horizontal"
            :ui="{ root: 'items-center gap-3', label: fieldLabel }"
          >
            <USelect
              v-model="language"
              :items="languageItems"
              icon="lucide:languages"
              class="w-44"
            />
          </UFormField>
          <p class="text-xs text-tb-muted tabular-nums">{{ t('pixelStitch.desktop.version', { version: appVersion }) }}</p>
        </footer>
      </div>
    </div>
  </ThreadbareStage>
</template>
