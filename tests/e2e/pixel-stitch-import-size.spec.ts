import { expect, test, type Page } from '@playwright/test'

// Import → Image with an image whose size isn't the board's (issue #73): a
// square image the start screen could have made a board for is offered as a
// project of its own; anything else fits into the board as before.

// The web build has the tool on the Make page; the desktop build's config
// points this at the bundle's root.
const TOOL = process.env.PIXEL_STITCH_URL ?? '/make/pixel-stitch'

const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(`^${name}, `) })
const panel = (page: Page) => page.locator('[role="tabpanel"]:visible')
const importWindow = (page: Page) => page.getByRole('dialog', { name: 'Import image' })

async function openToolWithProject(page: Page) {
  await page.goto(TOOL)
  await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(tab(page, 'Untitled 1')).toHaveAttribute('aria-selected', 'true')
}

/**
 * A PNG with a 10×10 red square in the top-left corner and a half-transparent
 * blue one beside it, which the import leaves empty.
 */
async function png(page: Page, width: number, height: number) {
  const base64 = await page.evaluate(([w, h]) => {
    const canvas = document.createElement('canvas')
    canvas.width = w!
    canvas.height = h!
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#FF0000'
    ctx.fillRect(0, 0, 10, 10)
    ctx.fillStyle = 'rgba(0, 0, 255, 0.4)'
    ctx.fillRect(10, 0, 4, 4)
    return canvas.toDataURL('image/png').split(',')[1]!
  }, [width, height])
  return Buffer.from(base64, 'base64')
}

async function importImage(page: Page, name: string, width: number, height = width) {
  const buffer = await png(page, width, height)
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    (async () => {
      await panel(page).getByRole('button', { name: 'Import' }).click()
      await page.getByRole('menuitem', { name: /Image/ }).click()
    })()
  ])
  await chooser.setFiles({ name, mimeType: 'image/png', buffer })
}

/** A project's stored document, by the name its tab shows. */
function storedProject(page: Page, name: string) {
  return page.evaluate((projectName) => {
    const index = JSON.parse(localStorage.getItem('pixel-stitch-projects') ?? '[]') as { id: string, name: string }[]
    const entry = index.find(project => project.name === projectName)
    if (!entry) return null
    return JSON.parse(localStorage.getItem(`pixel-stitch-project:${entry.id}`) ?? 'null') as {
      canvasSize: number
      frames: { layers: { data: string[][] }[] }[]
    } | null
  }, name)
}

async function paintedPixels(page: Page, name: string) {
  const doc = await storedProject(page, name)
  return doc ? doc.frames.flatMap(frame => frame.layers.flatMap(layer => layer.data.flat())).filter(Boolean).length : -1
}

test('a 64 × 64 image opens as a new 64 × 64 project named after the file', async ({ page }) => {
  await openToolWithProject(page)
  await importImage(page, 'button-64.png', 64)

  const window = importWindow(page)
  await expect(window).toBeVisible()
  await expect(window.getByText('button-64.png')).toBeVisible()
  await expect(window.getByText('New project', { exact: true })).toBeVisible()
  await expect(window.getByText('This board', { exact: true })).toBeVisible()
  await expect(window.getByRole('img', { name: 'The image as a new 64 × 64 project' })).toBeVisible()
  await expect(window.getByRole('img', { name: 'The image fitted into this 32 × 32 board' })).toBeVisible()

  await window.getByRole('button', { name: 'Open as new project' }).click()

  await expect(window).toBeHidden()
  await expect(tab(page, 'button-64')).toHaveAttribute('aria-selected', 'true')
  await expect(tab(page, 'button-64')).toHaveAccessibleName('button-64, 64×64')
  await expect(panel(page).getByText('Opened button-64.png as a new 64 × 64 project')).toBeVisible()

  await expect.poll(() => paintedPixels(page, 'button-64')).toBe(100)
  const doc = await storedProject(page, 'button-64')
  expect(doc?.canvasSize).toBe(64)
  expect(doc?.frames).toHaveLength(1)
  expect(doc?.frames[0]!.layers).toHaveLength(1)
  const layer = doc!.frames[0]!.layers[0]!.data
  expect(layer[0]![0]).toBe('#FF0000')
  expect(layer[9]![9]).toBe('#FF0000')
  expect(layer[0]![10]).toBe('')
  expect(await paintedPixels(page, 'button-64')).toBe(100)

  // The board the image was picked from is untouched.
  expect(await paintedPixels(page, 'Untitled 1')).toBe(0)
})

test('Fit into this board squeezes the image into the open board, as before', async ({ page }) => {
  await openToolWithProject(page)
  await importImage(page, 'button-64.png', 64)
  await importWindow(page).getByRole('button', { name: 'Fit into this board' }).click()

  await expect(panel(page).getByText('Image imported')).toBeVisible()
  await expect(page.getByRole('tab')).toHaveCount(1)
  await expect.poll(() => paintedPixels(page, 'Untitled 1')).toBe(25)
})

test('closing the window imports nothing', async ({ page }) => {
  await openToolWithProject(page)
  await importImage(page, 'button-64.png', 64)
  await expect(importWindow(page)).toBeVisible()
  await page.keyboard.press('Escape')

  await expect(importWindow(page)).toBeHidden()
  await expect(page.getByRole('tab')).toHaveCount(1)
  await expect(panel(page).getByText('Image imported')).toHaveCount(0)
  expect(await paintedPixels(page, 'Untitled 1')).toBe(0)
})

test('only square images of a size the start screen offers ask', async ({ page }) => {
  await openToolWithProject(page)

  // A smaller offered size asks too.
  await importImage(page, 'icon.png', 16)
  await expect(importWindow(page)).toBeVisible()
  await expect(importWindow(page).getByRole('img', { name: 'The image as a new 16 × 16 project' })).toBeVisible()
  await importWindow(page).getByRole('button', { name: 'Fit into this board' }).click()
  await expect(panel(page).getByText('Image imported')).toBeVisible()

  for (const [name, width, height] of [['same.png', 32, 32], ['odd.png', 48, 48], ['wide.png', 64, 32]] as const) {
    await expect(panel(page).getByText('Image imported')).toBeHidden({ timeout: 10_000 })
    await importImage(page, name, width, height)
    await expect(panel(page).getByText('Image imported')).toBeVisible()
    await expect(importWindow(page)).toHaveCount(0)
  }
  await expect(page.getByRole('tab')).toHaveCount(1)
})
