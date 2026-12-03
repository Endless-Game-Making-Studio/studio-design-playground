import { readFile } from 'node:fs/promises'
import { expect, test, type Download, type Page } from '@playwright/test'
import { decodeFrames } from 'modern-gif'

// Brush opacity (issue #71): a slider under the hue bar paints at 0–100%. A
// stroke below 100% mixes over the pixel under it on the same layer, and a
// half-opaque pixel is stored as #RRGGBBAA, so undo, the .tps, PNG and GIF
// all carry it. Old-app projects store such pixels as rgba() and still open.

const TOOL = process.env.PIXEL_STITCH_URL ?? '/make/pixel-stitch'
const SIZE = 32

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(`^${escapeRegExp(name)}, `) })
const panel = (page: Page) => page.locator('[role="tabpanel"]:visible')
const canvas = (page: Page) => panel(page).locator('main canvas')
const hexInput = (page: Page) => panel(page).getByRole('textbox', { name: 'Colour code' })
const current = (page: Page) => panel(page).getByRole('img', { name: 'Current colour' })
const opacity = (page: Page) => panel(page).getByRole('slider', { name: 'Brush opacity' })
const opacityValue = (page: Page) => panel(page).getByTestId('brush-opacity-value')
const pngWindow = (page: Page) => page.getByRole('dialog', { name: 'Export PNG' })
const gifWindow = (page: Page) => page.getByRole('dialog', { name: 'Export GIF' })

async function openTool(page: Page) {
  await page.goto(TOOL)
  await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })
}

async function createProject(page: Page, name: string) {
  await page.getByRole('textbox', { name: 'Name' }).fill(name)
  await page.getByRole('radiogroup').getByText(`${SIZE}×${SIZE}`, { exact: true }).click()
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true')
}

async function importProject(page: Page, name: string, file: object) {
  if (await page.getByRole('button', { name: 'Create project' }).count() > 0) await createProject(page, 'Scratch')
  await panel(page).getByRole('button', { name: 'Import' }).click()
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('menuitem', { name: /Project/ }).click()])
  await chooser.setFiles({ name: `${name}.tps`, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) })
  await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true')
}

async function typeHex(page: Page, hex: string) {
  await hexInput(page).fill(hex)
  await hexInput(page).press('Enter')
}

/** Moves the slider with the keys, from wherever it is, to `percent`. */
async function setOpacity(page: Page, percent: number) {
  const slider = opacity(page)
  await slider.focus()
  await slider.press('End')
  for (let step = 100; step > percent; step--) await slider.press('ArrowLeft')
  await expect(slider).toHaveAttribute('aria-valuenow', String(percent))
}

/** The centre of one board pixel, in the canvas's own coordinates. */
async function cellCentre(page: Page, x: number, y: number) {
  const box = (await canvas(page).boundingBox())!
  const cell = box.width / SIZE
  return { x: box.x + (x + 0.5) * cell, y: box.y + (y + 0.5) * cell }
}

/** One drag through the given board pixels, in order, as a single stroke. */
async function stroke(page: Page, points: [number, number][]) {
  const [first, ...rest] = points
  const start = await cellCentre(page, first![0], first![1])
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  for (const [x, y] of rest) {
    const at = await cellCentre(page, x, y)
    await page.mouse.move(at.x, at.y, { steps: 4 })
  }
  await page.mouse.up()
}

/** The project's first layer, as stored, once the autosave has written it. */
async function storedGrid(page: Page, name: string, ready: (grid: string[][]) => boolean = () => true) {
  let grid: string[][] | null = null
  await expect.poll(async () => {
    grid = await page.evaluate((projectName) => {
      const index = JSON.parse(localStorage.getItem('pixel-stitch-projects') ?? '[]') as { id: string, name: string }[]
      const entry = index.find(project => project.name === projectName)
      const doc = entry && JSON.parse(localStorage.getItem(`pixel-stitch-project:${entry.id}`) ?? 'null')
      return (doc?.frames[0].layers[0].data as string[][] | undefined) ?? null
    }, name)
    return grid !== null && ready(grid)
  }, { timeout: 10_000 }).toBe(true)
  return grid!
}

// #E76161 at 128/255 over #4697AC, source-over: each channel is
// red × a + teal × (1 − a), rounded.
const RED_OVER_TEAL = '#977C86'

test('a stroke below 100% mixes over the pixel under it, once per pixel, and undo takes it back', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Glass')

  await expect(opacity(page)).toHaveAttribute('aria-valuenow', '100')
  await expect(opacityValue(page)).toHaveText('100%')
  await expect(current(page)).toHaveCSS('background-image', 'none')

  await typeHex(page, '#4697AC')
  await stroke(page, [[2, 2]])
  await storedGrid(page, 'Glass', grid => grid[2]![2] === '#4697AC')

  await typeHex(page, '#E76161')
  await setOpacity(page, 50)
  await expect(opacityValue(page)).toHaveText('50%')
  // The opacity belongs to the brush: the code stays solid, and the swatch
  // shows the colour over the checkerboard.
  await expect(hexInput(page)).toHaveValue('#E76161')
  await expect(current(page)).not.toHaveCSS('background-image', 'none')

  // Out and back over the teal pixel in one drag: it mixes once, not twice.
  await stroke(page, [[1, 2], [4, 2], [1, 2]])
  const grid = await storedGrid(page, 'Glass', saved => saved[2]![1] !== '')
  expect(grid[2]!.slice(0, 6)).toEqual(['', '#E7616180', RED_OVER_TEAL, '#E7616180', '#E7616180', ''])

  // A second stroke mixes over the first.
  await stroke(page, [[1, 2]])
  const twice = await storedGrid(page, 'Glass', saved => saved[2]![1] !== '#E7616180')
  expect(twice[2]![1]).toBe('#E76161C0')

  await page.keyboard.press('Control+z')
  await page.keyboard.press('Control+z')
  const undone = await storedGrid(page, 'Glass', saved => saved[2]![1] === '')
  expect(undone[2]!.slice(0, 6)).toEqual(['', '', '#4697AC', '', '', ''])
})

test('the eyedropper picks a pixel\'s colour and its opacity', async ({ page }) => {
  await openTool(page)
  const data = Array.from({ length: SIZE }, () => Array(SIZE).fill(''))
  data[5]![5] = '#E7616180'
  data[6]![6] = '#4697AC'
  await importProject(page, 'Picked', { version: 1, canvasSize: SIZE, fps: 8, currentFrameIndex: 0, frames: [{ id: 1, layers: [{ id: 1, name: 'Layer 1', opacity: 1, data }] }] })

  await panel(page).getByRole('button', { name: 'Eyedropper' }).click()
  await stroke(page, [[5, 5]])
  await expect(hexInput(page)).toHaveValue('#E76161')
  await expect(opacity(page)).toHaveAttribute('aria-valuenow', '50')

  await stroke(page, [[6, 6]])
  await expect(hexInput(page)).toHaveValue('#4697AC')
  await expect(opacity(page)).toHaveAttribute('aria-valuenow', '100')
})

test('an old-app project\'s rgba() pixels open, and the saved file keeps them as #RRGGBBAA', async ({ page }) => {
  await openTool(page)
  const data = Array.from({ length: SIZE }, () => Array(SIZE).fill(''))
  data[0]![0] = 'rgba(231, 97, 97, 0.5)'
  data[0]![1] = 'rgba(0, 0, 0, 1)'
  data[0]![2] = '#4697AC'
  data[0]![3] = 'rgba(70, 151, 172, 0)'
  await importProject(page, 'Old', { version: 1, canvasSize: SIZE, fps: 8, currentFrameIndex: 0, frames: [{ id: 1, layers: [{ id: 1, name: 'Layer 1', opacity: 1, data }] }] })

  const grid = await storedGrid(page, 'Old')
  expect(grid[0]!.slice(0, 5)).toEqual(['#E7616180', '#000000', '#4697AC', '', ''])

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    (async () => {
      await panel(page).getByRole('button', { name: 'Save' }).click()
      await page.getByRole('menuitem', { name: /Project/ }).click()
    })()
  ])
  const saved = JSON.parse(await readFile((await download.path())!, 'utf8'))
  expect(saved.frames[0].layers[0].data[0].slice(0, 4)).toEqual(['#E7616180', '#000000', '#4697AC', ''])
})

/** The RGBA of the asked-for pixels of a downloaded PNG, decoded by the browser. */
async function readPng(page: Page, download: Download, points: [number, number][]) {
  const bytes = await readFile((await download.path())!)
  return page.evaluate(async ({ base64, points }) => {
    const image = new Image()
    image.src = `data:image/png;base64,${base64}`
    await image.decode()
    const element = document.createElement('canvas')
    element.width = image.width
    element.height = image.height
    const ctx = element.getContext('2d')!
    ctx.drawImage(image, 0, 0)
    return points.map(([x, y]) => Array.from(ctx.getImageData(x, y, 1, 1).data))
  }, { base64: bytes.toString('base64'), points })
}

async function exportFrom(page: Page, item: RegExp, window: ReturnType<typeof pngWindow>) {
  await panel(page).getByRole('button', { name: 'Save' }).click()
  await page.getByRole('menuitem', { name: item }).click()
  await expect(window).toBeVisible()
  const [download] = await Promise.all([page.waitForEvent('download'), window.getByRole('button', { name: 'Export' }).click()])
  return download
}

test('PNG keeps a half-opaque pixel\'s alpha; GIF rounds it at 50%', async ({ page }) => {
  await openTool(page)
  // 2 × 2 squares: modern-gif crops a lone pixel in a frame's last row.
  const frame = (id: number) => {
    const data = Array.from({ length: 16 }, () => Array(16).fill(''))
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      data[2 + dy]![2 + dx] = '#FF00FF80'
      data[8 + dy]![8 + dx] = '#FF00FF66'
    }
    return { id, layers: [{ id, name: 'Layer 1', opacity: 1, data }] }
  }
  await importProject(page, 'Halves', { version: 1, canvasSize: 16, fps: 6, currentFrameIndex: 0, frames: [frame(1), frame(2)] })

  const png = await readPng(page, await exportFrom(page, /PNG/, pngWindow(page)), [[2, 2], [8, 8], [0, 0]])
  expect(png).toEqual([[255, 0, 255, 128], [255, 0, 255, 102], [0, 0, 0, 0]])

  const bytes = await readFile((await (await exportFrom(page, /GIF/, gifWindow(page))).path())!)
  const [first] = decodeFrames(new Uint8Array(bytes))
  const pixel = (x: number, y: number) => Array.from(first!.data.subarray((y * first!.width + x) * 4, (y * first!.width + x) * 4 + 4))
  expect(pixel(2, 2)).toEqual([255, 0, 255, 255])
  expect(pixel(8, 8)[3]).toBe(0)
})

test('a sprite sheet keeps its half-opaque pixels, in, stored and out', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Sheet')

  // Two 32 × 32 frames side by side; the first has a half-opaque magenta pixel.
  const sheet = await page.evaluate(() => {
    const element = document.createElement('canvas')
    element.width = 64
    element.height = 32
    const ctx = element.getContext('2d')!
    ctx.fillStyle = 'rgba(255, 0, 255, 0.5)'
    ctx.fillRect(3, 4, 1, 1)
    ctx.fillStyle = '#0000FF'
    ctx.fillRect(32, 0, 32, 32)
    return element.toDataURL('image/png').split(',')[1]!
  })
  await panel(page).getByRole('button', { name: 'Import' }).click()
  await page.getByRole('menuitem', { name: /Sprite sheet/ }).click()
  const window = page.getByRole('dialog', { name: 'Import sprite sheet' })
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), window.getByRole('button', { name: 'Choose image' }).click()])
  await chooser.setFiles({ name: 'sheet.png', mimeType: 'image/png', buffer: Buffer.from(sheet, 'base64') })
  await window.getByRole('spinbutton', { name: 'Columns' }).fill('2')
  await window.getByRole('spinbutton', { name: 'Rows' }).fill('1')
  await window.getByRole('button', { name: 'Import', exact: true }).click()

  const grid = await storedGrid(page, 'Sheet', saved => saved[4]![3] !== '')
  expect(grid[4]![3]).toBe('#FF00FF80')

  const sheetWindow = page.getByRole('dialog', { name: 'Export sprite sheet' })
  const out = await readPng(page, await exportFrom(page, /Sprite sheet/, sheetWindow), [[3, 4], [40, 10]])
  expect(out).toEqual([[255, 0, 255, 128], [0, 0, 255, 255]])
})
