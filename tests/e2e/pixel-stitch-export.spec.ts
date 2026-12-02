import { readFile } from 'node:fs/promises'
import { expect, test, type Download, type Page } from '@playwright/test'

// The PNG export window (issue #60): a scale and a white background, written
// into the file and remembered per project, in storage and in the .tps.

// The web build has the tool on the Make page; the desktop build's config
// points this at the bundle's root.
const TOOL = process.env.PIXEL_STITCH_URL ?? '/make/pixel-stitch'

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(`^${escapeRegExp(name)}, `) })
const panel = (page: Page) => page.locator('[role="tabpanel"]:visible')
const pngWindow = (page: Page) => page.getByRole('dialog', { name: 'Export PNG' })

async function openTool(page: Page) {
  await page.goto(TOOL)
  await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })
}

async function createProject(page: Page, name: string) {
  if (await page.getByRole('button', { name: 'Create project' }).count() === 0) {
    await page.getByRole('button', { name: 'New project' }).click()
  }
  await page.getByRole('textbox', { name: 'Name' }).fill(name)
  await page.getByRole('radiogroup').getByText('32×32', { exact: true }).click()
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true')
}

async function chooseFromSave(page: Page, item: RegExp) {
  await panel(page).getByRole('button', { name: 'Save' }).click()
  await page.getByRole('menuitem', { name: item }).click()
}

async function openPngWindow(page: Page) {
  await chooseFromSave(page, /PNG/)
  await expect(pngWindow(page)).toBeVisible()
}

async function pickScale(page: Page, outputSize: string) {
  await pngWindow(page).getByRole('combobox', { name: 'Scale' }).click()
  await page.getByRole('option').filter({ hasText: outputSize }).click()
}

async function exportFromWindow(page: Page): Promise<Download> {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    pngWindow(page).getByRole('button', { name: 'Export' }).click()
  ])
  await expect(pngWindow(page)).toBeHidden()
  return download
}

/** The one painted pixel of a project's first frame, as stored. */
async function paintedPixel(page: Page, name: string) {
  let found: { x: number, y: number } | null = null
  await expect.poll(async () => {
    found = await page.evaluate((projectName) => {
      const index = JSON.parse(localStorage.getItem('pixel-stitch-projects') ?? '[]') as { id: string, name: string }[]
      const entry = index.find(project => project.name === projectName)
      const doc = entry && JSON.parse(localStorage.getItem(`pixel-stitch-project:${entry.id}`) ?? 'null')
      const data = doc?.frames[0].layers[0].data as string[][] | undefined
      if (!data) return null
      for (let y = 0; y < data.length; y++) {
        const x = data[y]!.findIndex(Boolean)
        if (x >= 0) return { x, y }
      }
      return null
    }, name)
    return found
  }).not.toBeNull()
  return found!
}

/** The PNG's size and the RGBA of the asked-for pixels, decoded by the browser. */
async function readPng(page: Page, download: Download, points: [number, number][]) {
  const bytes = await readFile((await download.path())!)
  expect([...bytes.subarray(1, 4)]).toEqual([0x50, 0x4E, 0x47])
  return page.evaluate(async ({ base64, points }) => {
    const image = new Image()
    image.src = `data:image/png;base64,${base64}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(image, 0, 0)
    return {
      width: image.width,
      height: image.height,
      pixels: points.map(([x, y]) => Array.from(ctx.getImageData(x, y, 1, 1).data))
    }
  }, { base64: bytes.toString('base64'), points })
}

const MAGENTA = [255, 0, 255, 255]
const TRANSPARENT = [0, 0, 0, 0]
const WHITE = [255, 255, 255, 255]

test('PNG opens the export window and writes the board at the scale, transparent or on white', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Button')
  await panel(page).locator('main canvas').click({ position: { x: 20, y: 20 } })
  const { x, y } = await paintedPixel(page, 'Button')
  // A corner the single stroke didn't reach.
  const empty: [number, number] = x < 16 ? [31, 31] : [0, 0]

  // A new project opens at ×1, transparent.
  await openPngWindow(page)
  await expect(pngWindow(page).getByRole('combobox', { name: 'Scale' })).toHaveText(/×1/)
  await expect(pngWindow(page).getByRole('switch', { name: 'White background' })).not.toBeChecked()
  await expect(pngWindow(page).getByText('32 × 32 px')).toBeVisible()
  const plain = await readPng(page, await exportFromWindow(page), [[x, y], empty])
  expect(plain).toEqual({ width: 32, height: 32, pixels: [MAGENTA, TRANSPARENT] })
  await expect(panel(page).getByText('Frame exported')).toBeVisible()

  // Every step lists the size it writes.
  await openPngWindow(page)
  await pngWindow(page).getByRole('combobox', { name: 'Scale' }).click()
  await expect(page.getByRole('option')).toHaveCount(9)
  await expect(page.getByRole('option').filter({ hasText: '512 × 512 px' })).toHaveText(/×16/)
  await page.getByRole('option').filter({ hasText: '128 × 128 px' }).click()

  await expect(pngWindow(page).getByText('128 × 128 px')).toBeVisible()
  await pngWindow(page).getByRole('switch', { name: 'White background' }).click()
  const scaled = await readPng(page, await exportFromWindow(page), [
    // The pixel's 4 × 4 block, corner to corner: nearest neighbour, no blur.
    [x * 4, y * 4],
    [x * 4 + 3, y * 4 + 3],
    [empty[0] * 4, empty[1] * 4]
  ])
  expect(scaled).toEqual({ width: 128, height: 128, pixels: [MAGENTA, MAGENTA, WHITE] })
})

test('the export window remembers its choice per project, across a reload and in the project file', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Hero')
  await openPngWindow(page)
  await pickScale(page, '256 × 256 px')
  await pngWindow(page).getByRole('switch', { name: 'White background' }).click()
  await exportFromWindow(page)

  // Cancel keeps what was remembered.
  await openPngWindow(page)
  await pickScale(page, '64 × 64 px')
  await pngWindow(page).getByRole('button', { name: 'Cancel' }).click()

  // Another project has its own, starting at ×1, transparent.
  await createProject(page, 'Coin')
  await openPngWindow(page)
  await expect(pngWindow(page).getByRole('combobox', { name: 'Scale' })).toHaveText(/×1/)
  await expect(pngWindow(page).getByRole('switch', { name: 'White background' })).not.toBeChecked()
  await pngWindow(page).getByRole('button', { name: 'Cancel' }).click()

  // The autosave runs a second after the change.
  await page.waitForTimeout(1500)
  await page.reload()
  await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })
  await tab(page, 'Hero').click()
  await openPngWindow(page)
  await expect(pngWindow(page).getByRole('combobox', { name: 'Scale' })).toHaveText(/×8/)
  await expect(pngWindow(page).getByRole('switch', { name: 'White background' })).toBeChecked()
  await expect(pngWindow(page).getByText('256 × 256 px')).toBeVisible()
  await pngWindow(page).getByRole('button', { name: 'Cancel' }).click()

  const [download] = await Promise.all([page.waitForEvent('download'), chooseFromSave(page, /Project/)])
  const saved = JSON.parse(await readFile((await download.path())!, 'utf8'))
  expect(saved.version).toBe(1)
  expect(saved.exportSettings).toEqual({ png: { scale: 8, whiteBackground: true } })

  // The same file, imported, opens on the same choice.
  await panel(page).getByRole('button', { name: 'Import' }).click()
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('menuitem', { name: /Project/ }).click()])
  await chooser.setFiles({ name: 'hero-copy.tps', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(saved)) })
  await expect(tab(page, 'hero-copy')).toHaveAttribute('aria-selected', 'true')
  await openPngWindow(page)
  await expect(pngWindow(page).getByRole('combobox', { name: 'Scale' })).toHaveText(/×8/)
  await expect(pngWindow(page).getByRole('switch', { name: 'White background' })).toBeChecked()
})

test('a project file without export settings, or with broken ones, opens at ×1, transparent', async ({ page }) => {
  await openTool(page)
  const grid = Array.from({ length: 16 }, () => Array(16).fill(''))
  const files = {
    'old-app': { version: 1, canvasSize: 16, fps: 8, currentFrameIndex: 0, frames: [{ id: 1, layers: [{ id: 1, name: 'Layer 1', opacity: 1, data: grid }] }] },
    'hand-edited': {
      version: 1, canvasSize: 16, fps: 8, currentFrameIndex: 0, frames: [{ id: 1, layers: [{ id: 1, name: 'Layer 1', opacity: 1, data: grid }] }],
      exportSettings: { png: { scale: 3, whiteBackground: 'yes' } }
    }
  }
  await createProject(page, 'Scratch')
  for (const [name, file] of Object.entries(files)) {
    await panel(page).getByRole('button', { name: 'Import' }).click()
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('menuitem', { name: /Project/ }).click()])
    await chooser.setFiles({ name: `${name}.tps`, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) })
    await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true')
    await openPngWindow(page)
    await expect(pngWindow(page).getByRole('combobox', { name: 'Scale' })).toHaveText(/×1/)
    await expect(pngWindow(page).getByRole('switch', { name: 'White background' })).not.toBeChecked()
    await expect(pngWindow(page).getByText('16 × 16 px')).toBeVisible()
    await pngWindow(page).getByRole('button', { name: 'Cancel' }).click()
  }
})
