import { expect, test, type Page } from '@playwright/test'

// The colour block (issue #56): one palette with its tones, the hex code as an
// input, and ten squares where the artist keeps colours. Driven the way an
// artist uses it and checked against what the block and the board show.

const TOOL = process.env.PIXEL_STITCH_URL ?? '/make/pixel-stitch'
const SIZE = 32

const panel = (page: Page) => page.locator('[role="tabpanel"]:visible')
const canvas = (page: Page) => panel(page).locator('main canvas')
const hexInput = (page: Page) => panel(page).getByRole('textbox', { name: 'Colour code' })
const current = (page: Page) => panel(page).getByRole('img', { name: 'Current colour' })
const palette = (page: Page) => panel(page).getByRole('grid', { name: 'Loom Colourways' })
const keptRow = (page: Page) => panel(page).getByRole('toolbar', { name: 'Kept colours' })
const squares = (page: Page) => keptRow(page).getByRole('button')
const hue = (page: Page) => panel(page).getByRole('slider', { name: 'Hue' })
// The last control before the palette, so a Tab from it lands there.
const brushOpacity = (page: Page) => panel(page).getByRole('slider', { name: 'Brush opacity' })

async function openEditor(page: Page) {
  await page.goto(TOOL)
  await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('radiogroup').getByText(`${SIZE}×${SIZE}`, { exact: true }).click()
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(canvas(page)).toBeVisible()
}

async function typeHex(page: Page, hex: string) {
  await hexInput(page).fill(hex)
  await hexInput(page).press('Enter')
}

/** The colour of one board pixel after painting it with the current colour. */
async function paintAndRead(page: Page, x: number, y: number) {
  const box = (await canvas(page).boundingBox())!
  const cell = box.width / SIZE
  await canvas(page).click({ position: { x: (x + 0.5) * cell, y: (y + 0.5) * cell } })
  return canvas(page).evaluate((element: HTMLCanvasElement, [px, py, size]) => {
    const step = element.width / size!
    const [r, g, b] = element.getContext('2d')!
      .getImageData(Math.floor((px! + 0.5) * step), Math.floor((py! + 0.5) * step), 1, 1).data
    return `rgb(${r}, ${g}, ${b})`
  }, [x, y, SIZE])
}

/** The names of the ten squares: the colour kept there, or what pressing an empty one does. */
function squareNames(page: Page) {
  return squares(page).evaluateAll(elements => elements.map(element => element.getAttribute('aria-label')))
}

const EMPTY_NAME = 'Keep current colour here'
const EMPTY = Array.from({ length: 10 }, () => EMPTY_NAME)

test('typing a hex code changes the colour the pencil draws with', async ({ page }) => {
  await openEditor(page)
  await expect(hexInput(page)).toHaveValue('#FF00FF')

  // Half a code changes nothing yet.
  await hexInput(page).fill('#46')
  await expect(current(page)).toHaveCSS('background-color', 'rgb(255, 0, 255)')

  await typeHex(page, '4697ac')
  await expect(current(page)).toHaveCSS('background-color', 'rgb(70, 151, 172)')
  await expect(hexInput(page)).toHaveValue('#4697AC')
  expect(await paintAndRead(page, 3, 3)).toBe('rgb(70, 151, 172)')
})

test('a code that isn\'t a colour marks the field and keeps the colour, until Enter or leaving puts the code back', async ({ page }) => {
  await openEditor(page)
  await typeHex(page, '#4697AC')
  await expect(hexInput(page)).not.toHaveAttribute('aria-invalid', 'true')

  await hexInput(page).fill('#12345g')
  await expect(hexInput(page)).toHaveAttribute('aria-invalid', 'true')
  await expect(current(page)).toHaveCSS('background-color', 'rgb(70, 151, 172)')
  await hexInput(page).press('Enter')
  await expect(hexInput(page)).toHaveValue('#4697AC')
  await expect(hexInput(page)).not.toHaveAttribute('aria-invalid', 'true')

  await hexInput(page).fill('#46')
  await expect(hexInput(page)).toHaveAttribute('aria-invalid', 'true')
  await hue(page).focus()
  await expect(hexInput(page)).toHaveValue('#4697AC')
  await expect(hexInput(page)).not.toHaveAttribute('aria-invalid', 'true')
  expect(await paintAndRead(page, 2, 2)).toBe('rgb(70, 151, 172)')
})

test('the palette shows ten colours with four tones each, and a tone draws when clicked', async ({ page }) => {
  await openEditor(page)
  await expect(palette(page).getByRole('button')).toHaveCount(40)

  // Light to dark: highlight 60% of the way to white, the colour, 70% and 45%
  // of it. Each cell says its code and which tone it is.
  const column = ['#B5D5DE, Highlight', '#4697AC, Colour', '#316A78, Shade 1', '#20444D, Shade 2']
  for (const name of column) await expect(palette(page).getByRole('button', { name, exact: true })).toBeVisible()

  await palette(page).getByRole('button', { name: '#B5D5DE, Highlight', exact: true }).click()
  await expect(hexInput(page)).toHaveValue('#B5D5DE')
  await expect(palette(page).getByRole('button', { name: '#B5D5DE, Highlight', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(await paintAndRead(page, 5, 5)).toBe('rgb(181, 213, 222)')
})

test('the palette is one Tab stop: arrow keys move through tones and colours, Enter picks', async ({ page }) => {
  await openEditor(page)
  await expect(palette(page).getByRole('row')).toHaveCount(4)
  await expect(palette(page).getByRole('row').nth(1).getByRole('gridcell')).toHaveCount(10)
  const cell = (name: string) => palette(page).getByRole('button', { name, exact: true })

  await brushOpacity(page).focus()
  await page.keyboard.press('Tab')
  await expect(cell('#B5D5DE, Highlight')).toBeFocused()

  // Up and down walk a colour's tones, left and right walk the colours.
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowRight')
  await expect(cell('#43B566, Colour')).toBeFocused()
  await page.keyboard.press('End')
  await expect(cell('#A5895D, Colour')).toBeFocused()
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowDown')
  await expect(cell('#316A78, Shade 1')).toBeFocused()
  await expect(hexInput(page)).toHaveValue('#FF00FF')
  await page.keyboard.press('Enter')
  await expect(hexInput(page)).toHaveValue('#316A78')

  // One Tab leaves the palette; coming back lands on the tone in hand.
  await page.keyboard.press('Tab')
  await expect(squares(page).nth(0)).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(cell('#316A78, Shade 1')).toBeFocused()
})

test('the kept squares are one Tab stop, and Left and Right move between them', async ({ page }) => {
  await openEditor(page)
  await typeHex(page, '#4697AC')
  await squares(page).nth(3).click()

  // The Tab stop is the square holding the colour in hand.
  await brushOpacity(page).focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(squares(page).nth(3)).toBeFocused()

  await page.keyboard.press('ArrowRight')
  await expect(squares(page).nth(4)).toBeFocused()
  await page.keyboard.press('End')
  await expect(squares(page).nth(9)).toBeFocused()
  await page.keyboard.press('Home')
  await expect(squares(page).nth(0)).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(squares(page).nth(0)).toBeFocused()

  await page.keyboard.press('Space')
  await expect(squares(page).nth(0)).toHaveAccessibleName('#4697AC')

  await page.keyboard.press('Tab')
  expect(await keptRow(page).evaluate(row => row.contains(document.activeElement))).toBe(false)
})

test('the current colour says its code and that it can be dragged to a square', async ({ page }) => {
  await openEditor(page)
  await expect(current(page)).toHaveAccessibleName('Current colour #FF00FF, drag to keep it')

  await typeHex(page, '#4697AC')
  await expect(current(page)).toHaveAccessibleName('Current colour #4697AC, drag to keep it')
})

test('clicking an empty square keeps the current colour, and clicking it later picks it again', async ({ page }) => {
  await openEditor(page)
  expect(await squareNames(page)).toEqual(EMPTY)

  await typeHex(page, '#4697AC')
  await squares(page).nth(0).click()
  await expect(squares(page).nth(0)).toHaveAccessibleName('#4697AC')

  await typeHex(page, '#E76161')
  await expect(squares(page).nth(0)).toHaveAccessibleName('#4697AC')
  await squares(page).nth(0).click()
  await expect(hexInput(page)).toHaveValue('#4697AC')
})

test('dragging the current colour keeps it in a square, and a drop on a filled square replaces it', async ({ page }) => {
  await openEditor(page)

  await typeHex(page, '#43B566')
  await current(page).dragTo(squares(page).nth(2))
  await expect(squares(page).nth(2)).toHaveAccessibleName('#43B566')

  await typeHex(page, '#924159')
  await current(page).dragTo(squares(page).nth(2))
  await expect(squares(page).nth(2)).toHaveAccessibleName('#924159')
  expect((await squareNames(page)).filter(name => name !== EMPTY_NAME)).toEqual(['#924159'])
})

test('Shift+click on a filled square keeps the current colour there instead of picking it', async ({ page }) => {
  await openEditor(page)
  await typeHex(page, '#4697AC')
  await squares(page).nth(0).click()
  await expect(squares(page).nth(0)).toHaveAccessibleDescription(/Shift\+click/)

  await typeHex(page, '#E76161')
  await squares(page).nth(0).click({ modifiers: ['Shift'] })
  await expect(squares(page).nth(0)).toHaveAccessibleName('#E76161')
  await expect(hexInput(page)).toHaveValue('#E76161')

  // A plain click still picks.
  await typeHex(page, '#43B566')
  await squares(page).nth(0).click()
  await expect(hexInput(page)).toHaveValue('#E76161')
})

test('Shift+Enter on a filled square keeps the current colour there', async ({ page }) => {
  await openEditor(page)
  await typeHex(page, '#4697AC')
  await squares(page).nth(1).click()
  await typeHex(page, '#924159')

  await squares(page).nth(1).focus()
  await page.keyboard.press('Shift+Enter')
  await expect(squares(page).nth(1)).toHaveAccessibleName('#924159')
  await expect(hexInput(page)).toHaveValue('#924159')
})

test('a long press on a filled square keeps the current colour there', async ({ page }) => {
  await openEditor(page)
  await typeHex(page, '#4697AC')
  await squares(page).nth(2).click()
  await typeHex(page, '#A5895D')

  // A finger held down, then lifted: the tap that follows doesn't pick the
  // square's colour back.
  const square = squares(page).nth(2)
  const touch = { pointerType: 'touch', pointerId: 7, isPrimary: true, bubbles: true }
  await square.dispatchEvent('pointerdown', touch)
  await page.waitForTimeout(700)
  await square.dispatchEvent('pointerup', touch)
  await square.dispatchEvent('click')
  await expect(square).toHaveAccessibleName('#A5895D')
  await expect(hexInput(page)).toHaveValue('#A5895D')

  // A short tap still picks.
  await typeHex(page, '#43B566')
  await square.dispatchEvent('pointerdown', touch)
  await square.dispatchEvent('pointerup', touch)
  await square.dispatchEvent('click')
  await expect(hexInput(page)).toHaveValue('#A5895D')
  await expect(square).toHaveAccessibleName('#A5895D')
})

test('kept colours are still there after a reload, and stay out of the project', async ({ page }) => {
  await openEditor(page)
  await typeHex(page, '#A5895D')
  await squares(page).nth(4).click()
  await expect(squares(page).nth(4)).toHaveAccessibleName('#A5895D')

  await page.reload()
  await expect(canvas(page)).toBeVisible({ timeout: 30_000 })
  await expect(squares(page).nth(4)).toHaveAccessibleName('#A5895D')

  const project = await page.evaluate(() => {
    const [entry] = JSON.parse(localStorage.getItem('pixel-stitch-projects') ?? '[]') as { id: string }[]
    return entry ? localStorage.getItem(`pixel-stitch-project:${entry.id}`) : null
  })
  expect(project).not.toBeNull()
  expect(project).not.toContain('#A5895D')
})

test('a palette saved by the old version is ignored and removed', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return
    sessionStorage.setItem('seeded', '1')
    localStorage.setItem('pixel-stitch-palette', JSON.stringify([['#123456', '#654321'], ['#ABCDEF']]))
  })
  await openEditor(page)

  expect(await squareNames(page)).toEqual(EMPTY)
  await expect(panel(page).getByRole('button', { name: '#123456' })).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('pixel-stitch-palette'))).toBeNull()
})
