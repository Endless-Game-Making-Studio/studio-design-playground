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
 * Brings the start screen to the front: from an editor, through the "+" tab.
 * A first visit opens straight into a new project, so tests that want the
 * start screen ask for it.
 */
export async function showStartScreen(page: Page) {
  const field = page.getByTestId('project-name')
  if (!await field.isVisible()) await page.getByRole('button', { name: 'New project', exact: true }).click()
  await expect(field).toBeVisible()
}

/**
 * Creates a project from the start screen, showing it first when an editor is
 * in front, and waits for its editor. Without a name it keeps the suggested one.
 */
export async function createProject(page: Page, name?: string) {
  await showStartScreen(page)
  const field = page.getByTestId('project-name')
  if (name !== undefined) await field.fill(name)
  const created = name ?? await field.inputValue()
  await page.getByRole('button', { name: 'Create project', exact: true }).click()
  await expect(tab(page, created)).toHaveAttribute('aria-selected', 'true')
  await expect(panel(page).getByLabel('PatchWorkShop composition canvas')).toBeVisible()
}

/**
 * Puts these entries in localStorage before the page's own scripts run on the
 * next load, and only on that load, so a reload sees what the tool wrote.
 * Seeding after a visit instead would race the project a first visit creates.
 */
export async function seedStorage(page: Page, entries: Record<string, unknown>) {
  await page.addInitScript((items) => {
    if (sessionStorage.getItem('e2e-seeded')) return
    sessionStorage.setItem('e2e-seeded', '1')
    for (const [key, value] of Object.entries(items)) localStorage.setItem(key, JSON.stringify(value))
  }, entries)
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
 * Opens PatchWorkShop with an editor in front. On a first visit that is the
 * project the tool creates by itself, "Untitled 1".
 */
export async function openEditor(page: Page) {
  await openTool(page)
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
