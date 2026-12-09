import { readFile } from 'node:fs/promises'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { addAsset, createProject, openEditor } from './patchworkshop.helpers'

// The Threadbare editor shell (ticket #87): the Void header, the zoom stepper
// that opens at 200%, the size line under the board, holding to delete, and
// the Save menu with the PNG sizes.

const sizeLine = (page: Page) => page.getByText(/^256 × 256 px · /)
const layerName = (page: Page, name: string) => page.getByRole('button', { name: `Select ${name}`, exact: true })
const zoomReadout = (page: Page) => page.getByTestId('zoom-readout')

// Holding is the confirmation: press, wait until the thing is gone, release.
async function hold(page: Page, button: Locator, done: () => Promise<void>) {
  await button.hover()
  await page.mouse.down()
  await done()
  await page.mouse.up()
}

async function openSaveMenu(page: Page) {
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('menu')).toBeVisible()
}

/** Width and height from a PNG's IHDR chunk. */
function pngSize(bytes: Buffer) {
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}

test('the header names the tool', async ({ page }) => {
  await openEditor(page)
  await expect(page.locator('header').getByText('PatchWorkShop', { exact: true })).toBeVisible()
})

test('the board opens at 200% and the stepper walks the presets', async ({ page }) => {
  await openEditor(page)
  await expect(zoomReadout(page)).toHaveText('200%')

  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(zoomReadout(page)).toHaveText('300%')

  await page.getByRole('button', { name: 'Zoom out' }).click()
  await page.getByRole('button', { name: 'Zoom out' }).click()
  await expect(zoomReadout(page)).toHaveText('150%')
})

test('adding a piece adds a selected layer and the size line counts it', async ({ page }) => {
  await openEditor(page)
  await expect(sizeLine(page)).toHaveText('256 × 256 px · No layers')

  await addAsset(page, 'Blue House')
  await expect(layerName(page, 'Blue House')).toHaveAttribute('aria-pressed', 'true')
  await expect(sizeLine(page)).toHaveText('256 × 256 px · 1 layer')

  await addAsset(page, 'Blue Door')
  await expect(sizeLine(page)).toHaveText('256 × 256 px · 2 layers')
  await expect(layerName(page, 'Blue Door')).toHaveAttribute('aria-pressed', 'true')
  await expect(layerName(page, 'Blue House')).toHaveAttribute('aria-pressed', 'false')
})

test('holding a layer\'s delete removes it, and Undo brings it back', async ({ page }) => {
  await openEditor(page)
  await addAsset(page, 'Blue House')
  await expect(layerName(page, 'Blue House')).toBeVisible()

  await hold(page, page.getByRole('button', { name: 'Delete Blue House', exact: true }), () => expect(layerName(page, 'Blue House')).toHaveCount(0))
  await expect(sizeLine(page)).toHaveText('256 × 256 px · No layers')

  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(layerName(page, 'Blue House')).toBeVisible()
  await expect(sizeLine(page)).toHaveText('256 × 256 px · 1 layer')
})

// A click on a hold-to-delete button teaches the hold instead of doing
// nothing: a bubble says so and the polite live region reads it once.
const holdHint = (page: Page) => page.locator('[data-slot="content"]').filter({ hasText: 'Hold to delete' })

test('a quick click on a layer\'s delete shows the hold hint and deletes nothing', async ({ page }) => {
  await openEditor(page)
  await addAsset(page, 'Blue House')
  const remove = page.getByRole('button', { name: 'Delete Blue House', exact: true })

  await remove.click()
  await expect(holdHint(page)).toBeVisible()
  await expect(remove.locator('[role="status"]')).toHaveText('Hold to delete')
  await page.waitForTimeout(1200)
  await expect(layerName(page, 'Blue House')).toBeVisible()
  await expect(holdHint(page)).toBeHidden({ timeout: 3000 })

  await hold(page, remove, () => expect(layerName(page, 'Blue House')).toHaveCount(0))
})

test('a quick Enter on a layer\'s delete shows the hold hint and deletes nothing', async ({ page }) => {
  await openEditor(page)
  await addAsset(page, 'Blue House')
  const remove = page.getByRole('button', { name: 'Delete Blue House', exact: true })

  await remove.focus()
  await page.keyboard.press('Enter')
  await expect(holdHint(page)).toBeVisible()
  await expect(remove).toBeFocused()
  await page.waitForTimeout(1200)
  await expect(layerName(page, 'Blue House')).toBeVisible()
})

test('Clear all only clears after a hold', async ({ page }) => {
  await openEditor(page)
  await addAsset(page, 'Blue House')
  await addAsset(page, 'Blue Door')
  const clearAll = page.getByRole('button', { name: 'Clear all' })

  await clearAll.click()
  await page.waitForTimeout(1500)
  await expect(sizeLine(page)).toHaveText('256 × 256 px · 2 layers')

  await hold(page, clearAll, () => expect(sizeLine(page)).toHaveText('256 × 256 px · No layers'))
  await expect(page.getByText('No layers yet — add an asset to get started.')).toBeVisible()
})

test('the Save menu lists the PNG sizes, disabled with no layers', async ({ page }) => {
  await openEditor(page)
  await openSaveMenu(page)
  const sizes = [['1×', '256 × 256 px'], ['2×', '512 × 512 px'], ['4×', '1024 × 1024 px'], ['8×', '2048 × 2048 px']]
  for (const [scale, size] of sizes) {
    const item = page.getByRole('menuitem').filter({ hasText: scale! })
    await expect(item).toContainText(size!)
    await expect(item).toBeDisabled()
  }
  await page.keyboard.press('Escape')

  await addAsset(page, 'Blue House')
  await openSaveMenu(page)
  for (const [scale] of sizes) await expect(page.getByRole('menuitem').filter({ hasText: scale! })).toBeEnabled()
})

test('2× downloads a 512 × 512 PNG', async ({ page }) => {
  await openEditor(page)
  await addAsset(page, 'Blue House')
  await openSaveMenu(page)

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('menuitem').filter({ hasText: '2×' }).click()
  ])
  expect(download.suggestedFilename()).toMatch(/\.png$/)
  const bytes = await readFile(await download.path())
  expect(pngSize(bytes)).toEqual({ width: 512, height: 512 })
})

test('Create project puts focus in the editor, on the asset search', async ({ page }) => {
  await openEditor(page)
  await createProject(page)
  await expect(page.getByRole('textbox', { name: 'Search assets…' })).toBeFocused()
})

/** Whether the board fits its area: the stage around it doesn't scroll. */
function boardFits(page: Page) {
  return page.getByLabel('PatchWorkShop composition canvas').evaluate((canvas) => {
    let area = canvas.parentElement
    while (area && getComputedStyle(area).overflow !== 'auto') area = area.parentElement
    return !!area && area.clientWidth > 0 && area.scrollWidth <= area.clientWidth && area.scrollHeight <= area.clientHeight
  })
}

for (const viewport of [{ width: 768, height: 1024 }, { width: 1024, height: 768 }]) {
  test(`at ${viewport.width} × ${viewport.height} the board opens at a zoom that fits`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await openEditor(page)
    await expect.poll(() => boardFits(page)).toBe(true)
  })
}

test('at 1440 the board still opens at 200% and fits', async ({ page }) => {
  await openEditor(page)
  await expect(zoomReadout(page)).toHaveText('200%')
  expect(await boardFits(page)).toBe(true)
})

test('on a phone, Open and Save fit on screen and the PNG can be exported', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openEditor(page)
  const open = page.getByRole('button', { name: 'Open', exact: true })
  const save = page.getByRole('button', { name: 'Save', exact: true })
  for (const button of [open, save]) {
    const box = (await button.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(390)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)

  await page.getByRole('button', { name: 'Assets', exact: true }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('textbox', { name: 'Search assets…' }).fill('Blue House')
  await sheet.getByRole('button', { name: 'Add Blue House to canvas', exact: true }).first().click()
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await expect(sizeLine(page)).toHaveText('256 × 256 px · 1 layer')

  await save.click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('menuitem').filter({ hasText: '1×' }).click()
  ])
  expect(download.suggestedFilename()).toBe('Untitled 1.png')
})
