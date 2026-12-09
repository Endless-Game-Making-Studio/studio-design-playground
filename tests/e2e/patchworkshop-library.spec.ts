import { expect, test, type Locator, type Page } from '@playwright/test'
import { openEditor } from './patchworkshop.helpers'

// The asset library: pick a part, browse its styles, search every part.
// Counts come from the catalogue (289 pieces), not from the Figma art.

const library = (page: Page) => page.getByRole('region', { name: 'Assets', exact: true })
const search = (page: Page) => page.getByRole('textbox', { name: 'Search assets…' })
const sections = (page: Page) => library(page).getByRole('heading', { level: 3 })

const board = (page: Page) => page.getByLabel('PatchWorkShop composition canvas')

interface Box { x: number, y: number, width: number, height: number }

// Where a point on screen lands on the board: an offset from its centre in
// art pixels, which is how a layer stores its position.
function boardOffset(box: Box, point: { x: number, y: number }) {
  const scale = box.width / 256
  return { x: (point.x - box.x) / scale - 128, y: (point.y - box.y) / scale - 128 }
}

// The front project's layers as autosave wrote them (a second after the
// last change).
function frontLayers(page: Page) {
  return page.evaluate(() => {
    const workspace = JSON.parse(localStorage.getItem('patchworkshop-workspace') ?? 'null') as { active: string | null } | null
    const raw = workspace?.active ? localStorage.getItem(`patchworkshop-project:${workspace.active}`) : null
    const layers = raw ? (JSON.parse(raw) as { layers: { name: string, position: { x: number, y: number } }[] }).layers : []
    return layers.map(layer => ({ name: layer.name, position: layer.position }))
  })
}

// Presses the mouse in the middle of a tile, once the part has finished
// sliding in, and returns the tile's box.
async function pressTile(page: Page, tile: Locator) {
  await tile.hover()
  const from = (await tile.boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  return from
}

// One layer, centred within a pixel of where the piece was let go.
async function expectOneLayerAt(page: Page, name: string, at: { x: number, y: number }) {
  await expect.poll(async () => (await frontLayers(page)).map(layer => layer.name)).toEqual([name])
  const [layer] = await frontLayers(page)
  expect(Math.abs(layer!.position.x - at.x)).toBeLessThanOrEqual(1)
  expect(Math.abs(layer!.position.y - at.y)).toBeLessThanOrEqual(1)
}

async function openPart(page: Page, name: string) {
  await library(page).getByRole('button', { name: new RegExp(`^${name}\\b`) }).click()
}

test.beforeEach(async ({ page }) => {
  await openEditor(page)
})

test('lists the five parts with their piece counts', async ({ page }) => {
  await expect(library(page).getByText('Pick a part')).toBeVisible()
  const cards = [
    ['Structures', 42],
    ['Windows', 70],
    ['Doors', 28],
    ['Chimneys', 56],
    ['Decorations', 93]
  ] as const
  for (const [name, count] of cards) {
    await expect(library(page).getByRole('button', { name: `${name} ${count} pieces`, exact: true })).toBeVisible()
  }
  await expect(library(page).getByRole('button', { name: /Add .* to canvas/ })).toHaveCount(0)
})

test('inside Windows: the count, ten styles from Wood Round Closed, and back to all parts', async ({ page }) => {
  await openPart(page, 'Windows')

  const back = library(page).getByRole('button', { name: 'Back to all parts' })
  await expect(back).toBeVisible()
  // The part cards stay on the page while Windows slides in over them.
  await expect(library(page).getByTestId('library-view')).toHaveCount(1)
  await expect(library(page).getByText('Windows', { exact: true })).toBeVisible()
  await expect(library(page).getByText('70', { exact: true })).toBeVisible()
  await expect(sections(page)).toHaveCount(10)
  await expect(sections(page).first()).toHaveText('Wood Round Closed')
  await expect(library(page).getByRole('button', { name: /Add .* to canvas/ })).toHaveCount(70)

  // The styles scroll under the breadcrumb, which stays in view.
  await sections(page).last().scrollIntoViewIfNeeded()
  await expect(sections(page).first()).not.toBeInViewport()
  await expect(back).toBeInViewport()

  await library(page).getByRole('button', { name: 'Back to all parts' }).click()
  await expect(library(page).getByRole('button', { name: 'Windows 70 pieces', exact: true })).toBeVisible()
  await expect(sections(page)).toHaveCount(0)
})

test('Decorations labels its styles with their group, in order', async ({ page }) => {
  await openPart(page, 'Decorations')
  await expect(sections(page)).toHaveText([
    'Window Boxes · Flowers Long',
    'Window Boxes · Flowers Short',
    'Window Boxes · Heather',
    'Window Boxes · Empty Box',
    'Empty Crates',
    'Crates · Wool',
    'Crates · Patches',
    'Crates · Food',
    'Clothes · Shirts',
    'Clothes · Skirts',
    'Socks · Left',
    'Socks · Right',
    'Clothes · Cloaks',
    'Clothes · Cloth',
    'Clothes Line',
    'Bird Boxes',
    'Ivy · Large',
    'Ivy · Small'
  ])
})

test('search groups results by part, and clearing it goes back into the open part', async ({ page }) => {
  await openPart(page, 'Windows')
  await search(page).fill('  RED ')

  await expect(library(page).getByRole('button', { name: 'Back to all parts' })).toHaveCount(0)
  const groups = [
    ['Structures', 6],
    ['Windows', 10],
    ['Doors', 4],
    ['Chimneys', 8],
    ['Decorations', 13]
  ] as const
  await expect(sections(page)).toHaveText(groups.map(([name]) => name))
  for (const [name, count] of groups) {
    const group = library(page).getByRole('region', { name, exact: true })
    await expect(group).toContainText(String(count))
    await expect(group.getByRole('button', { name: /Add .* to canvas/ })).toHaveCount(count)
  }

  await search(page).fill('')
  await expect(library(page).getByRole('button', { name: 'Back to all parts' })).toBeVisible()
  await expect(sections(page).first()).toHaveText('Wood Round Closed')
})

test('clearing a search started from all parts goes back to the part cards', async ({ page }) => {
  await search(page).fill('red')
  await expect(sections(page)).toHaveCount(5)

  await search(page).fill('')
  await expect(library(page).getByText('Pick a part')).toBeVisible()
  await expect(library(page).getByRole('button', { name: 'Windows 70 pieces', exact: true })).toBeVisible()
  await expect(sections(page)).toHaveCount(0)
})

test('a search with no match says so', async ({ page }) => {
  await search(page).fill('unicorn')
  await expect(library(page).getByText('No assets match your search.')).toBeVisible()
  await expect(library(page).getByRole('button', { name: /Add .* to canvas/ })).toHaveCount(0)
})

test('hovering a tile shows the piece name', async ({ page }) => {
  await openPart(page, 'Structures')
  await library(page).getByRole('button', { name: 'Add Red House to canvas', exact: true }).first().hover()
  // Reka keeps the tooltip's role on an aria-hidden copy of the text inside
  // the bubble; the bubble around it is what shows.
  const tooltip = page.getByRole('tooltip', { includeHidden: true })
  await expect(tooltip).toHaveText('Red House')
  await expect(tooltip.locator('..')).toBeVisible()
})

test('clicking a tile adds that piece as a layer at the board\'s centre', async ({ page }) => {
  await openPart(page, 'Windows')
  await library(page).getByRole('button', { name: 'Add Yellow Window to canvas', exact: true }).first().click()
  await expect(page.getByRole('button', { name: 'Select Yellow Window', exact: true })).toHaveCount(1)
  await expect.poll(() => frontLayers(page)).toEqual([{ name: 'Yellow Window', position: { x: 0, y: 0 } }])
})

test('pressing a tile and dragging it onto the board places the piece centred where it is let go', async ({ page }) => {
  // Off 100%, so the carried piece has to follow the zoom.
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await openPart(page, 'Doors')
  const tile = library(page).getByRole('button', { name: 'Add Blue Door to canvas', exact: true }).first()
  const box = (await board(page).boundingBox())!
  const drop = { x: box.x + box.width * 0.25, y: box.y + box.height * 0.7 }

  await pressTile(page, tile)
  await page.mouse.move(drop.x, drop.y, { steps: 12 })

  // The art (64 × 64) follows the pointer at the size it lands at, held by
  // its centre.
  const carried = page.getByTestId('piece-preview')
  await expect(carried).toBeVisible()
  const shown = (await carried.boundingBox())!
  const side = 64 * box.width / 256
  expect(Math.abs(shown.width - side)).toBeLessThan(1)
  expect(Math.abs(shown.x + shown.width / 2 - drop.x)).toBeLessThan(1)
  expect(Math.abs(shown.y + shown.height / 2 - drop.y)).toBeLessThan(1)

  await page.mouse.up()
  await expect(carried).toHaveCount(0)
  await expectOneLayerAt(page, 'Blue Door', boardOffset(box, drop))
})

test('a piece let go off the board is not placed', async ({ page }) => {
  await openPart(page, 'Doors')
  const tile = library(page).getByRole('button', { name: 'Add Blue Door to canvas', exact: true }).first()
  const from = await pressTile(page, tile)
  await page.mouse.move(from.x + from.width / 2, from.y - 120, { steps: 8 })
  await page.mouse.up()
  await expect(page.getByTestId('piece-preview')).toHaveCount(0)
  await page.waitForTimeout(1_200)
  await expect.poll(() => frontLayers(page)).toEqual([])
})

test('on a touch screen, holding a tile and sliding it onto the board places the piece there', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Real touch input goes through the Chrome DevTools protocol')
  await openPart(page, 'Doors')
  const tile = library(page).getByRole('button', { name: 'Add Blue Door to canvas', exact: true }).first()
  // Waits for the part to finish sliding in.
  await tile.hover()
  const from = (await tile.boundingBox())!
  const box = (await board(page).boundingBox())!
  const drop = { x: box.x + box.width * 0.6, y: box.y + box.height * 0.4 }

  const cdp = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 }
  await touch('touchStart', start.x, start.y)
  await page.waitForTimeout(400)
  for (let step = 1; step <= 12; step++) {
    await touch('touchMove', start.x + (drop.x - start.x) * step / 12, start.y + (drop.y - start.y) * step / 12)
  }
  await expect(page.getByTestId('piece-preview')).toBeVisible()
  await touch('touchEnd')

  await expectOneLayerAt(page, 'Blue Door', boardOffset(box, drop))
})

test('below the side panels, a tile dragged out of the Assets sheet lands on the board', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 1000 })
  await page.getByRole('button', { name: 'Assets', exact: true }).click()
  await openPart(page, 'Doors')
  const tile = library(page).getByRole('button', { name: 'Add Blue Door to canvas', exact: true }).first()
  const box = (await board(page).boundingBox())!
  // Under the sheet: it gets out of the way once the piece is lifted.
  const drop = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.6 }

  await pressTile(page, tile)
  await page.mouse.move(drop.x, drop.y, { steps: 12 })
  await page.mouse.up()

  await expectOneLayerAt(page, 'Blue Door', boardOffset(box, drop))
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('opening a part with the keyboard focuses the way back, and going back focuses that part', async ({ page }) => {
  const card = library(page).getByRole('button', { name: 'Structures 42 pieces', exact: true })
  await card.focus()
  await page.keyboard.press('Enter')
  const back = library(page).getByRole('button', { name: 'Back to all parts' })
  await expect(back).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(card).toBeFocused()
})

test('a search says how many pieces it found, or that it found none', async ({ page }) => {
  const status = library(page).getByRole('status')
  await search(page).fill('red')
  const pieces = await library(page).getByRole('button', { name: /Add .* to canvas/ }).count()
  const parts = await sections(page).count()
  expect(pieces).toBeGreaterThan(1)
  expect(parts).toBeGreaterThan(1)
  await expect(status).toHaveText(`${pieces} pieces in ${parts} parts`)

  await search(page).fill('unicorn')
  await expect(status).toHaveText('No assets match your search.')

  await search(page).fill('')
  await expect(status).toHaveText('')
})

// Which properties started a CSS transition on a library view, from here on.
async function recordViewTransitions(page: Page) {
  await page.evaluate(() => {
    const runs: string[] = []
    ;(window as unknown as { viewTransitions: string[] }).viewTransitions = runs
    document.addEventListener('transitionrun', (event) => {
      if ((event.target as Element).matches('[data-testid="library-view"]')) runs.push(event.propertyName)
    })
  })
  return () => page.evaluate(() => (window as unknown as { viewTransitions: string[] }).viewTransitions)
}

test('opening a part slides it in, and quick open and back leave one view', async ({ page }) => {
  const views = library(page).getByTestId('library-view')
  const transitions = await recordViewTransitions(page)
  await openPart(page, 'Structures')
  await expect.poll(transitions).toContain('translate')

  await library(page).getByRole('button', { name: 'Back to all parts' }).click()
  const card = library(page).getByRole('button', { name: 'Structures 42 pieces', exact: true })
  await expect(card).toBeFocused()
  // Each Enter lands on the control the last one focused: open, back, open,
  // back, open, all while the views are still moving.
  for (let i = 0; i < 5; i++) await page.keyboard.press('Enter')

  const back = library(page).getByRole('button', { name: 'Back to all parts' })
  await expect(back).toBeFocused()
  await expect(views).toHaveCount(1)
  await expect(views).toHaveCSS('translate', 'none')
  await expect(library(page).getByRole('button', { name: /Add .* to canvas/ })).toHaveCount(42)
})

test('with reduced motion a part opens at once, without sliding', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const views = library(page).getByTestId('library-view')
  const transitions = await recordViewTransitions(page)

  await openPart(page, 'Windows')
  await expect(library(page).getByRole('button', { name: 'Back to all parts' })).toBeFocused()
  await expect(views).toHaveCount(1)
  await library(page).getByRole('button', { name: 'Back to all parts' }).click()
  await expect(views).toHaveCount(1)
  await expect(library(page).getByRole('button', { name: 'Windows 70 pieces', exact: true })).toBeFocused()
  expect(await transitions()).toEqual([])
})
