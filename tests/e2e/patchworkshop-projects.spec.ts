import { expect, test, type Locator, type Page } from '@playwright/test'
import { addAsset, createProject, openTool, panel, seedStorage, storedProject, tab } from './patchworkshop.helpers'

// Several files (ticket #89): project tabs in the header, the start screen
// with every saved project, and autosave into `patchworkshop-project:<id>`.

const layerName = (page: Page, name: string) => panel(page).getByRole('button', { name: `Select ${name}`, exact: true })
const plus = (page: Page) => page.getByRole('button', { name: 'New project', exact: true })
const listRow = (page: Page, name: string) => page.getByTestId('project-list').getByRole('listitem').filter({ hasText: name })
const EMPTY_LIST = 'No projects yet. The ones you create show up here, even after you close their tab.'

async function hold(page: Page, button: Locator, done: () => Promise<void>) {
  await button.hover()
  await page.mouse.down()
  await done()
  await page.mouse.up()
}

async function storedLayerCount(page: Page, name: string) {
  return (await storedProject(page, name))?.layers.length ?? -1
}

async function updatedAt(page: Page, name: string) {
  return page.evaluate((projectName) => {
    const index = JSON.parse(localStorage.getItem('patchworkshop-projects') ?? '[]') as { name: string, updatedAt: number }[]
    return index.find(project => project.name === projectName)?.updatedAt ?? null
  }, name)
}

test('a first visit opens straight into a new project, without showing the start screen', async ({ page }) => {
  // Notes whether the start screen was ever added to the page. The added
  // nodes are read rather than the page, which catches one that was gone
  // again by the time the observer ran.
  await page.addInitScript(() => {
    const w = window as unknown as { sawStartScreen: boolean }
    w.sawStartScreen = false
    const isStart = (node: Node) => node instanceof Element
      && (node.id === 'patchworkshop-new-project' || !!node.querySelector('#patchworkshop-new-project'))
    new MutationObserver((records) => {
      if (records.some(record => [...record.addedNodes].some(isStart))) w.sawStartScreen = true
    }).observe(document, { childList: true, subtree: true })
  })
  await openTool(page)

  await expect(page.getByRole('tab')).toHaveCount(1)
  await expect(tab(page, 'Untitled 1')).toHaveAttribute('aria-selected', 'true')
  await expect(panel(page).getByLabel('PatchWorkShop composition canvas')).toBeVisible()
  await expect(panel(page).getByText('256 × 256 px · No layers')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { sawStartScreen: boolean }).sawStartScreen)).toBe(false)

  // Focus stays at the start of the page, as on any page load.
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true)

  // The project is stored like one made with Create, and a reload brings its tab back.
  await expect.poll(() => storedProject(page, 'Untitled 1')).toEqual({ version: 1, canvasSize: 256, layers: [] })
  await page.reload()
  await expect(tab(page, 'Untitled 1')).toHaveAttribute('aria-selected', 'true', { timeout: 30_000 })
  await expect(page.getByRole('tab')).toHaveCount(1)
})

test('saved projects with no tab open show the start screen with a suggested name', async ({ page }) => {
  await seedStorage(page, {
    'patchworkshop-projects': [{ id: 'kept', name: 'Blue Cottage', createdAt: 1, updatedAt: 1 }],
    'patchworkshop-project:kept': { version: 1, canvasSize: 256, layers: [] },
    'patchworkshop-workspace': { open: [], active: null }
  })
  await openTool(page)

  await expect(page.getByRole('tab', { name: 'New project', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(plus(page)).toHaveCount(0)
  await expect(listRow(page, 'Blue Cottage')).toBeVisible()
  await expect(tab(page, 'Untitled 1')).toHaveCount(0)

  const name = page.getByTestId('project-name')
  await expect(name).toHaveValue('Untitled 1')
  await expect(name).toBeFocused()
  expect(await name.evaluate((input: HTMLInputElement) => [input.selectionStart, input.selectionEnd])).toEqual([0, 'Untitled 1'.length])
})

test('a placed piece is saved with its asset id and comes back after a reload', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Blue Cottage')
  await expect(panel(page).getByText('256 × 256 px · No layers')).toBeVisible()

  await addAsset(page, 'Blue House')
  await expect.poll(() => storedProject(page, 'Blue Cottage')).toMatchObject({
    version: 1,
    canvasSize: 256,
    layers: [{ assetId: 'p1-3', name: 'Blue House', visible: true, opacity: 1, locked: false, position: { x: 0, y: 0 } }]
  })

  await page.reload()
  await expect(tab(page, 'Blue Cottage')).toHaveAttribute('aria-selected', 'true', { timeout: 30_000 })
  await expect(layerName(page, 'Blue House')).toBeVisible()
  await expect(panel(page).getByText('256 × 256 px · 1 layer')).toBeVisible()
})

test('"+" shows the start screen with the project open and just edited', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Blue Cottage')

  await plus(page).click()
  await expect(page.getByRole('tab', { name: 'New project', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(plus(page)).toHaveCount(0)
  await expect(listRow(page, 'Blue Cottage').getByTestId('project-meta')).toHaveText('Open · Edited just now')
  // "Untitled 1" is the project the first visit made.
  await expect(page.getByTestId('project-name')).toHaveValue('Untitled 2')

  // The new-project tab closes back to the tab "+" was pressed from.
  await page.getByRole('button', { name: 'Close the new project tab' }).click()
  await expect(tab(page, 'Blue Cottage')).toHaveAttribute('aria-selected', 'true')
})

test('two tabs keep their own layers and their own undo', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'House A')
  await addAsset(page, 'Blue House')

  await plus(page).click()
  await createProject(page, 'House B')
  await addAsset(page, 'Blue Door')
  await expect(layerName(page, 'Blue Door')).toBeVisible()
  await expect(layerName(page, 'Blue House')).toHaveCount(0)

  // Ctrl+Z answers only in the tab in front: House A's editor is mounted too.
  await page.keyboard.press('ControlOrMeta+z')
  await expect(layerName(page, 'Blue Door')).toHaveCount(0)

  await tab(page, 'House A').click()
  await expect(layerName(page, 'Blue House')).toBeVisible()
  await expect(layerName(page, 'Blue Door')).toHaveCount(0)
  await expect.poll(() => storedLayerCount(page, 'House A')).toBe(1)
  await expect.poll(() => storedLayerCount(page, 'House B')).toBe(0)
})

test('closing a tab keeps the project, and the list opens it again', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Blue Cottage')
  await addAsset(page, 'Blue House')

  // Closed straight away: the change still waiting on autosave is written as the tab goes.
  await page.getByRole('button', { name: 'Close Blue Cottage' }).click()
  await expect(tab(page, 'Blue Cottage')).toHaveCount(0)
  await plus(page).click()
  await expect(listRow(page, 'Blue Cottage').getByTestId('project-meta')).toHaveText('Edited just now')
  expect(await storedLayerCount(page, 'Blue Cottage')).toBe(1)

  await page.getByRole('button', { name: 'Open Blue Cottage', exact: true }).click()
  await expect(tab(page, 'Blue Cottage')).toHaveAttribute('aria-selected', 'true')
  await expect(layerName(page, 'Blue House')).toBeVisible()
})

test('a double-click renames the project, and holding the trash deletes it', async ({ page }) => {
  await openTool(page)

  await tab(page, 'Untitled 1').dblclick()
  const field = page.getByRole('textbox', { name: 'Project name' })
  await field.fill('Green Hut')
  await field.press('Enter')
  await expect(tab(page, 'Green Hut')).toHaveAttribute('aria-selected', 'true')

  await plus(page).click()
  await expect(listRow(page, 'Green Hut')).toBeVisible()
  const id = await page.evaluate(() => (JSON.parse(localStorage.getItem('patchworkshop-projects') ?? '[]') as { id: string }[])[0]?.id)
  expect(await page.evaluate(key => localStorage.getItem(key) !== null, `patchworkshop-project:${id}`)).toBe(true)

  await hold(page, page.getByRole('button', { name: 'Delete Green Hut' }), () => expect(listRow(page, 'Green Hut')).toHaveCount(0))
  await expect(tab(page, 'Green Hut')).toHaveCount(0)
  await expect(page.getByText(EMPTY_LIST)).toBeVisible()
  expect(await page.evaluate(key => localStorage.getItem(key), `patchworkshop-project:${id}`)).toBeNull()
})

test('deleting the last project from the start screen leaves the start screen empty', async ({ page }) => {
  await openTool(page)
  await page.getByRole('button', { name: 'Close Untitled 1' }).click()
  await expect(listRow(page, 'Untitled 1')).toBeVisible()

  await hold(page, page.getByRole('button', { name: 'Delete Untitled 1' }), () => expect(listRow(page, 'Untitled 1')).toHaveCount(0))
  await expect(page.getByText(EMPTY_LIST)).toBeVisible()
  // Past the autosave's one-second wait: nothing comes back on its own.
  await page.waitForTimeout(1500)
  await expect(page.getByText(EMPTY_LIST)).toBeVisible()
  await expect(page.getByRole('tab')).toHaveCount(1)
  await expect(page.getByRole('tab', { name: 'New project', exact: true })).toHaveAttribute('aria-selected', 'true')
  expect(await page.evaluate(() => localStorage.getItem('patchworkshop-projects'))).toBe('[]')
})

test('opening a project doesn\'t change when it was edited', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Blue Cottage')
  await addAsset(page, 'Blue House')
  await expect.poll(() => storedLayerCount(page, 'Blue Cottage')).toBe(1)
  const edited = await updatedAt(page, 'Blue Cottage')

  await page.getByRole('button', { name: 'Close Blue Cottage' }).click()
  await plus(page).click()
  await page.getByRole('button', { name: 'Open Blue Cottage', exact: true }).click()
  await expect(layerName(page, 'Blue House')).toBeVisible()
  await page.waitForTimeout(1500)
  expect(await updatedAt(page, 'Blue Cottage')).toBe(edited)

  await page.reload()
  await expect(layerName(page, 'Blue House')).toBeVisible({ timeout: 30_000 })
  await page.waitForTimeout(1500)
  expect(await updatedAt(page, 'Blue Cottage')).toBe(edited)
})

test('F2 and a double-click put the cursor in the name, and Escape keeps the old name', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Blue Cottage')
  const field = page.getByRole('textbox', { name: 'Project name' })

  await tab(page, 'Blue Cottage').focus()
  await page.keyboard.press('F2')
  await expect(field).toBeFocused()
  await page.keyboard.type('Scrap')
  await page.keyboard.press('Escape')
  await expect(field).toHaveCount(0)
  await expect(tab(page, 'Blue Cottage')).toBeFocused()

  // The name starts selected, so typing replaces it.
  await tab(page, 'Blue Cottage').dblclick()
  await expect(field).toBeFocused()
  await page.keyboard.type('Green Hut')
  await page.keyboard.press('Enter')
  await expect(tab(page, 'Green Hut')).toBeFocused()
})

test('restored tabs that share a piece all draw it once its image loads', async ({ page }) => {
  // Holds the piece's image back so both tabs' boards mount before it arrives.
  await page.route('**/assets/patchworkshop/patchwork-hut-blue.png', async (route) => {
    await new Promise(resolve => setTimeout(resolve, 2000))
    await route.continue()
  })
  const project = { version: 1, canvasSize: 256, layers: [{ id: 'a', assetId: 'p1-3', name: 'Blue House', visible: true, opacity: 1, locked: false, position: { x: 0, y: 0 } }] }
  await seedStorage(page, {
    'patchworkshop-projects': [
      { id: 'one', name: 'One', createdAt: 1, updatedAt: 1 },
      { id: 'two', name: 'Two', createdAt: 1, updatedAt: 1 }
    ],
    'patchworkshop-project:one': project,
    'patchworkshop-project:two': project,
    'patchworkshop-workspace': { open: ['one', 'two'], active: 'two' }
  })
  await openTool(page)
  await expect(tab(page, 'Two')).toHaveAttribute('aria-selected', 'true')

  // Painted pixels on each tab's board (the checkerboard is a CSS background, not canvas pixels).
  const painted = () => page.locator('canvas[aria-label="PatchWorkShop composition canvas"]').evaluateAll(canvases => canvases.map((canvas) => {
    const data = (canvas as HTMLCanvasElement).getContext('2d')!.getImageData(0, 0, 256, 256).data
    let count = 0
    for (let i = 3; i < data.length; i += 4) if (data[i]) count++
    return count > 0
  }))
  await expect.poll(painted, { timeout: 15_000 }).toEqual([true, true])
})

test('a save that lands after "+" refreshes that project\'s thumbnail', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Blue Cottage')
  await addAsset(page, 'Blue House')
  // Straight away, before the one-second autosave has written the piece.
  await plus(page).click()
  await expect(listRow(page, 'Blue Cottage').locator('img')).toHaveCount(1)
})
