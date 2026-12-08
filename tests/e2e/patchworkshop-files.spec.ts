import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { addAsset, createProject, openEditor, openTool, panel, storedProject, tab } from './patchworkshop.helpers'

// Project files and notices (ticket #90): Save → Project writes a `.tpw`,
// Open and "Open a file" open one in a new tab, the PNG is named after the
// project, and the notice line reports what went wrong.

const STORAGE_FULL = 'Couldn\'t save: this browser\'s storage is full. Save the project as a file, or delete projects you don\'t need.'

const sizeLine = (page: Page) => panel(page).getByText(/^256 × 256 px · /)
const notice = (page: Page) => page.getByTestId('notice').filter({ visible: true })

async function openSaveMenu(page: Page) {
  await panel(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('menu')).toBeVisible()
}

async function saveProjectFile(page: Page, fileName: string) {
  await openSaveMenu(page)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('menuitem').filter({ hasText: fileName }).click()
  ])
  expect(download.suggestedFilename()).toBe(fileName)
  return readFile(await download.path())
}

async function chooseFile(page: Page, button: string, file: { name: string, text: string }) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: button, exact: true }).filter({ visible: true }).click()
  ])
  await chooser.setFiles({ name: file.name, mimeType: 'application/json', buffer: Buffer.from(file.text) })
}

/** The project in the tab in front, as autosave (or the open) stored it. */
function frontProject(page: Page) {
  return page.evaluate(() => {
    const workspace = JSON.parse(localStorage.getItem('patchworkshop-workspace') ?? 'null') as { active: string | null } | null
    const raw = workspace?.active ? localStorage.getItem(`patchworkshop-project:${workspace.active}`) : null
    return raw ? JSON.parse(raw) as { layers: { assetId: string, position: { x: number, y: number } }[] } : null
  })
}

const piece = (id: string, assetId: string) => ({
  id, assetId, name: 'Blue House', visible: true, opacity: 1, locked: false, position: { x: 4, y: -2 }
})

test('Save → Project downloads the project as a .tpw', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Blue Cottage')
  await addAsset(page, 'Blue House')

  await openSaveMenu(page)
  await expect(page.getByRole('menuitem').first()).toContainText('Project')
  await expect(page.getByRole('menuitem').first()).toContainText('Blue Cottage.tpw')
  await page.keyboard.press('Escape')

  const bytes = await saveProjectFile(page, 'Blue Cottage.tpw')
  const text = bytes.toString('utf8')
  expect(text).toContain('\n  "version": 1')
  const data = JSON.parse(text)
  expect(data.version).toBe(1)
  expect(data.canvasSize).toBe(256)
  expect(data.layers).toHaveLength(1)
  expect(data.layers[0]).toMatchObject({ assetId: 'p1-3', position: { x: 0, y: 0 }, opacity: 1, visible: true, locked: false })
  await expect(notice(page)).toHaveText('Project saved')
})

test('a saved file opens in a new tab with the same layers, from the editor and the start screen', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Blue Cottage')
  await addAsset(page, 'Blue House')
  await addAsset(page, 'Blue Door')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowUp')
  const text = (await saveProjectFile(page, 'Blue Cottage.tpw')).toString('utf8')
  const saved = JSON.parse(text) as { layers: { assetId: string, position: { x: number, y: number } }[] }
  const expected = saved.layers.map(layer => ({ assetId: layer.assetId, position: layer.position }))
  expect(expected[1]!.position).toEqual({ x: 2, y: -1 })

  // Open in the action bar: a second tab, the first one left as it was.
  await chooseFile(page, 'Open', { name: 'Blue Cottage.tpw', text })
  await expect(tab(page, 'Blue Cottage')).toHaveCount(2)
  await expect(tab(page, 'Blue Cottage').last()).toHaveAttribute('aria-selected', 'true')
  await expect(sizeLine(page)).toHaveText('256 × 256 px · 2 layers')
  // The panel lists the top layer first.
  const rows = panel(page).getByRole('button', { name: /^Select / })
  expect(await rows.evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label')))).toEqual(['Select Blue Door', 'Select Blue House'])
  await expect.poll(async () => (await frontProject(page))?.layers.map(layer => ({ assetId: layer.assetId, position: layer.position }))).toEqual(expected)
  await expect.poll(async () => (await storedProject(page, 'Blue Cottage'))?.layers.length).toBe(2)

  // "Open a file" on the start screen does the same.
  await page.getByRole('button', { name: 'New project', exact: true }).click()
  await chooseFile(page, 'Open a file', { name: 'Blue Cottage.tpw', text })
  await expect(tab(page, 'Blue Cottage')).toHaveCount(3)
  await expect(tab(page, 'Blue Cottage').last()).toHaveAttribute('aria-selected', 'true')
  await expect(sizeLine(page)).toHaveText('256 × 256 px · 2 layers')
})

test('a file that isn\'t a project says so and opens nothing', async ({ page }) => {
  await openTool(page)
  await chooseFile(page, 'Open a file', { name: 'notes.tpw', text: 'shopping list' })
  await expect(notice(page)).toHaveText('Couldn\'t open that file')
  await expect(page.getByRole('tab', { name: 'New project', exact: true })).toHaveAttribute('aria-selected', 'true')

  await createProject(page, 'Blue Cottage')
  const tabs = await page.getByRole('tab').count()
  await chooseFile(page, 'Open', { name: 'notes.tpw', text: JSON.stringify({ version: 2, canvasSize: 256, layers: [] }) })
  await expect(notice(page)).toHaveText('Couldn\'t open that file')
  await expect(page.getByRole('tab')).toHaveCount(tabs)
  await expect(tab(page, 'Blue Cottage')).toHaveAttribute('aria-selected', 'true')
})

test('a piece the library doesn\'t have is left out, and the notice says so', async ({ page }) => {
  await openEditor(page)
  const file = { version: 1, canvasSize: 256, layers: [piece('a', 'p1-3'), piece('b', 'no-such-asset')] }
  await chooseFile(page, 'Open', { name: 'Two Pieces.tpw', text: JSON.stringify(file) })

  await expect(tab(page, 'Two Pieces')).toHaveAttribute('aria-selected', 'true')
  await expect(sizeLine(page)).toHaveText('256 × 256 px · 1 layer')
  await expect(notice(page)).toHaveText('Opened without 1 piece that isn\'t in the library')
  expect((await storedProject(page, 'Two Pieces'))?.layers.map(layer => layer.assetId)).toEqual(['p1-3'])
})

test('a full storage is reported once, until a save lands again', async ({ page }) => {
  await openEditor(page)
  // Counts every time the storage-full notice appears (a new notice is a new
  // element), and makes storage refuse writes until told otherwise.
  await page.evaluate((text) => {
    const w = window as unknown as { refuse: boolean, shown: number }
    w.refuse = true
    w.shown = 0
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (key: string, value: string) {
      if (w.refuse) throw new DOMException('Quota exceeded', 'QuotaExceededError')
      setItem.call(this, key, value)
    }
    new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof HTMLElement && node.dataset.testid === 'notice' && node.textContent?.includes(text)) w.shown++
        }
      }
    }).observe(document.body, { childList: true, subtree: true })
  }, STORAGE_FULL)
  const shown = () => page.evaluate(() => (window as unknown as { shown: number }).shown)

  await addAsset(page, 'Blue House')
  await expect(notice(page)).toHaveText(STORAGE_FULL)
  await addAsset(page, 'Blue Door')
  // Past the second autosave's one-second wait.
  await page.waitForTimeout(2000)
  expect(await shown()).toBe(1)

  // A save that lands ends the run; the next failure is said again.
  await page.evaluate(() => { (window as unknown as { refuse: boolean }).refuse = false })
  await addAsset(page, 'Red Chimney')
  await expect.poll(async () => (await storedProject(page, 'Untitled 1'))?.layers.length).toBe(3)
  await page.evaluate(() => { (window as unknown as { refuse: boolean }).refuse = true })
  await addAsset(page, 'Yellow Window')
  await expect.poll(shown).toBe(2)
})

test('the PNG is named after the project', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Blue Cottage')
  await addAsset(page, 'Blue House')
  await openSaveMenu(page)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('menuitem').filter({ hasText: '1×' }).click()
  ])
  expect(download.suggestedFilename()).toBe('Blue Cottage.png')
})
