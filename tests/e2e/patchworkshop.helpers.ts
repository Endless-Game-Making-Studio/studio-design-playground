import { expect, type Locator, type Page } from '@playwright/test'

export const TOOL = '/make/patchworkshop'

/**
 * The tab panel in front. Every open project keeps its editor mounted, hidden
 * while another tab is in front, so editor lookups go through this one.
 */
export function panel(page: Page): Locator {
  return page.locator('[role="tabpanel"]:visible')
}

/** A project's tab in the header, by the project's name. */
export function tab(page: Page, name: string): Locator {
  return page.getByRole('tab', { name, exact: true })
}

/**
 * Creates a project from the start screen, which must be showing, and waits
 * for its editor. Without a name it keeps the suggested one.
 */
export async function createProject(page: Page, name?: string) {
  const field = page.getByTestId('project-name')
  if (name !== undefined) await field.fill(name)
  const created = name ?? await field.inputValue()
  await page.getByRole('button', { name: 'Create project', exact: true }).click()
  await expect(tab(page, created)).toHaveAttribute('aria-selected', 'true')
  await expect(panel(page).getByLabel('PatchWorkShop composition canvas')).toBeVisible()
}

/**
 * Opens PatchWorkShop and waits until it answers: the tab strip renders only
 * on the client, once storage has been read, and the page has hydrated.
 */
export async function openTool(page: Page) {
  await page.goto(TOOL)
  await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })
  // The web page is server-rendered: a click or a typed letter before Vue
  // has hydrated is lost.
  await page.waitForFunction(() => {
    const app = (document.querySelector('#__nuxt') as { __vue_app__?: { $nuxt?: { isHydrating?: boolean } } } | null)?.__vue_app__
    return app?.$nuxt?.isHydrating === false
  })
}

/**
 * Opens PatchWorkShop with an editor in front, creating a project when the
 * start screen shows.
 */
export async function openEditor(page: Page) {
  await openTool(page)
  if (await page.getByRole('button', { name: 'Create project', exact: true }).isVisible()) await createProject(page)
  await expect(panel(page).getByLabel('PatchWorkShop composition canvas')).toBeVisible()
}

/** Adds the first piece with this name, found through the library's search. */
export async function addAsset(page: Page, name: string) {
  const front = panel(page)
  await front.getByRole('textbox', { name: 'Search assets…' }).fill(name)
  await front.getByRole('button', { name: `Add ${name} to canvas`, exact: true }).first().click()
}

interface StoredProject {
  version: number
  canvasSize: number
  layers: { id: string, assetId: string, name: string, visible: boolean, opacity: number, locked: boolean, position: { x: number, y: number } }[]
}

/**
 * The project named `name` as autosave wrote it (`patchworkshop-project:<id>`,
 * found through the `patchworkshop-projects` index), or null. Autosave waits a
 * second after the last change, so poll it.
 */
export function storedProject(page: Page, name: string): Promise<StoredProject | null> {
  return page.evaluate((projectName) => {
    const index = JSON.parse(localStorage.getItem('patchworkshop-projects') ?? '[]') as { id: string, name: string }[]
    const entry = index.find(project => project.name === projectName)
    if (!entry) return null
    const raw = localStorage.getItem(`patchworkshop-project:${entry.id}`)
    return raw ? JSON.parse(raw) : null
  }, name)
}
