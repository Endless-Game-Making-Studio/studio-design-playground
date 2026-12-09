import { expect, test, type Page } from '@playwright/test'
import { addAsset, createProject, openTool, storedProject, tab } from './patchworkshop.helpers'

// The start screen's form and list (ticket #89), checked against projects
// seeded straight into storage, so their edit times can lie in the past.

const DAY = 24 * 60 * 60 * 1000
const plus = (page: Page) => page.getByRole('button', { name: 'New project', exact: true })
const list = (page: Page) => page.getByTestId('project-list')
const listRow = (page: Page, name: string) => list(page).getByRole('listitem').filter({ hasText: name })

interface Seed {
  id: string
  name: string
  daysAgo: number
  layers?: { id: string, assetId: string, name: string }[]
}

async function seed(page: Page, projects: Seed[], workspace: { open: string[], active: string | null } = { open: [], active: null }) {
  const now = Date.now()
  const index = projects.map(project => ({ id: project.id, name: project.name, createdAt: now - project.daysAgo * DAY, updatedAt: now - project.daysAgo * DAY }))
  const data = Object.fromEntries(projects.map(project => [project.id, {
    version: 1,
    canvasSize: 256,
    layers: (project.layers ?? []).map(layer => ({ ...layer, visible: true, opacity: 1, locked: false, position: { x: 0, y: 0 } }))
  }]))
  // Only on the first load: a reload must see what the app wrote since.
  await page.addInitScript(({ index, data, workspace }) => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    localStorage.setItem('patchworkshop-projects', JSON.stringify(index))
    localStorage.setItem('patchworkshop-workspace', JSON.stringify(workspace))
    for (const [id, project] of Object.entries(data)) localStorage.setItem(`patchworkshop-project:${id}`, JSON.stringify(project))
  }, { index, data, workspace })
}

// A first visit opens a new "Untitled 1", and only a delete in that visit
// leaves the list empty: an empty list on load gets a new project again.
async function deleteFirstVisitProject(page: Page) {
  await page.getByRole('button', { name: 'Close Untitled 1' }).click()
  await page.getByRole('button', { name: 'Delete Untitled 1' }).hover()
  await page.mouse.down()
  await expect(listRow(page, 'Untitled 1')).toHaveCount(0)
  await page.mouse.up()
}

test('the name field suggests the next free name, selected, with a 40-character counter', async ({ page }) => {
  await seed(page, [{ id: 'a', name: 'Untitled 3', daysAgo: 1 }, { id: 'b', name: 'Barn', daysAgo: 2 }])
  await openTool(page)

  const name = page.getByTestId('project-name')
  await expect(name).toHaveValue('Untitled 4')
  await expect(name).toBeFocused()
  expect(await name.evaluate((input: HTMLInputElement) => [input.selectionStart, input.selectionEnd])).toEqual([0, 'Untitled 4'.length])
  await expect(page.getByText('10/40', { exact: true })).toBeVisible()
  await expect(name).toHaveAttribute('maxlength', '40')

  await name.fill('Hut')
  await expect(page.getByText('3/40', { exact: true })).toBeVisible()
  await name.fill('')
  await expect(page.getByText('0/40', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Create project', exact: true })).toBeDisabled()
})

test('creating a project opens it as a tab and lists it', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Red Mill')

  await expect(tab(page, 'Red Mill')).toHaveAttribute('aria-selected', 'true')
  await expect.poll(() => storedProject(page, 'Red Mill')).toMatchObject({ version: 1, canvasSize: 256, layers: [] })
  await plus(page).click()
  await expect(listRow(page, 'Red Mill').getByTestId('project-meta')).toHaveText('Open · Edited just now')
  // "Untitled 1" is the project the first visit made.
  await expect(page.getByTestId('project-name')).toHaveValue('Untitled 2')
})

test('the list shows the most recently edited first, with how long ago', async ({ page }) => {
  await seed(page, [
    { id: 'old', name: 'Old Barn', daysAgo: 9 },
    { id: 'new', name: 'New Hut', daysAgo: 0 },
    { id: 'mid', name: 'Mid Tower', daysAgo: 3 }
  ])
  await openTool(page)

  await expect(page.getByRole('heading', { name: 'Your projects' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Your projects' }).getByText('3', { exact: true })).toBeVisible()
  await expect(list(page).getByRole('listitem')).toHaveText([/New Hut/, /Mid Tower/, /Old Barn/])
  await expect(listRow(page, 'New Hut').getByTestId('project-meta')).toHaveText('Edited just now')
  await expect(listRow(page, 'Mid Tower').getByTestId('project-meta')).toHaveText('Edited 3 days ago')
  await expect(listRow(page, 'Old Barn').getByTestId('project-meta')).toHaveText('Edited 9 days ago')
})

test('a project open in a tab says so, and its row switches to that tab', async ({ page }) => {
  await seed(page, [{ id: 'open', name: 'Open Shed', daysAgo: 3 }, { id: 'shut', name: 'Shut Shed', daysAgo: 3 }], { open: ['open'], active: null })
  await openTool(page)

  await expect(listRow(page, 'Open Shed').getByTestId('project-meta')).toHaveText('Open · Edited 3 days ago')
  await expect(listRow(page, 'Shut Shed').getByTestId('project-meta')).toHaveText('Edited 3 days ago')

  await page.getByRole('button', { name: 'Switch to Open Shed', exact: true }).click()
  await expect(tab(page, 'Open Shed')).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tab')).toHaveCount(1)
})

test('each row draws its composition as a thumbnail', async ({ page }) => {
  await seed(page, [
    { id: 'full', name: 'Blue Cottage', daysAgo: 1, layers: [{ id: 'l1', assetId: 'p1-3', name: 'Blue House' }] },
    { id: 'none', name: 'Bare Plot', daysAgo: 2 }
  ])
  await openTool(page)

  const image = listRow(page, 'Blue Cottage').locator('img')
  await expect(image).toHaveAttribute('src', /^blob:/)
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(256)
  // The drawing has ink in it, not only an empty canvas.
  expect(await image.evaluate((img: HTMLImageElement) => {
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const context = canvas.getContext('2d')!
    context.drawImage(img, 0, 0)
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
    let opaque = 0
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i]! > 0) opaque++
    return opaque
  })).toBeGreaterThan(0)
  await expect(listRow(page, 'Bare Plot').locator('img')).toHaveCount(0)
})

test('deleting an open project closes its tab before its storage goes', async ({ page }) => {
  // The tab's editor saves on its way out, so its storage must go only once
  // the tab has: note, at each removal, whether the tab was still there.
  await page.addInitScript(() => {
    const removals: { key: string, tabShown: boolean }[] = []
    ;(window as unknown as { removals: typeof removals }).removals = removals
    const removeItem = Storage.prototype.removeItem
    Storage.prototype.removeItem = function (key: string) {
      const tabShown = [...document.querySelectorAll('[role="tab"]')].some(tab => tab.textContent?.includes('Doomed Hut'))
      removals.push({ key, tabShown })
      return removeItem.call(this, key)
    }
  })
  // Without the first-visit project, Doomed Hut is the only one there is.
  await openTool(page)
  await deleteFirstVisitProject(page)
  await createProject(page, 'Doomed Hut')
  const id = await page.evaluate(() => (JSON.parse(localStorage.getItem('patchworkshop-projects') ?? '[]') as { id: string }[])[0]!.id)

  await addAsset(page, 'Blue House')
  await plus(page).click()
  const trash = page.getByRole('button', { name: 'Delete Doomed Hut' })
  await trash.hover()
  await page.mouse.down()
  await expect(listRow(page, 'Doomed Hut')).toHaveCount(0)
  await page.mouse.up()

  await expect(tab(page, 'Doomed Hut')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => (window as unknown as { removals: { key: string, tabShown: boolean }[] }).removals))
    .toContainEqual({ key: `patchworkshop-project:${id}`, tabShown: false })
  await page.waitForTimeout(1500)
  expect(await page.evaluate(key => localStorage.getItem(key), `patchworkshop-project:${id}`)).toBeNull()
  expect(await page.evaluate(() => localStorage.getItem('patchworkshop-projects'))).toBe('[]')
  await expect(page.getByText('No projects yet. The ones you create show up here, even after you close their tab.')).toBeVisible()
})

test('with no projects, the list says so', async ({ page }) => {
  await openTool(page)
  await deleteFirstVisitProject(page)

  await expect(page.getByTestId('project-list')).toHaveCount(0)
  await expect(page.getByText('No projects yet. The ones you create show up here, even after you close their tab.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Your projects' }).getByText('0', { exact: true })).toBeVisible()
})
