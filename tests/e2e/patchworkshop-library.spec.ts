import { expect, test, type Page } from '@playwright/test'
import { openEditor } from './patchworkshop.helpers'

// The asset library: pick a part, browse its styles, search every part.
// Counts come from the catalogue (289 pieces), not from the Figma art.

const library = (page: Page) => page.getByRole('region', { name: 'Assets', exact: true })
const search = (page: Page) => page.getByRole('textbox', { name: 'Search assets…' })
const sections = (page: Page) => library(page).getByRole('heading', { level: 3 })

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

  await expect(library(page).getByRole('button', { name: 'Back to all parts' })).toBeVisible()
  await expect(library(page).getByText('70', { exact: true })).toBeVisible()
  await expect(sections(page)).toHaveCount(10)
  await expect(sections(page).first()).toHaveText('Wood Round Closed')
  await expect(library(page).getByRole('button', { name: /Add .* to canvas/ })).toHaveCount(70)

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

test('clicking a tile adds that piece as a layer', async ({ page }) => {
  await openPart(page, 'Windows')
  await library(page).getByRole('button', { name: 'Add Yellow Window to canvas', exact: true }).first().click()
  await expect(page.getByRole('button', { name: 'Select Yellow Window', exact: true })).toHaveCount(1)
})

test('dragging a tile onto the board adds that piece as a layer', async ({ page }) => {
  // Keep what the library hands the browser as the drag image.
  await page.evaluate(() => {
    const original = DataTransfer.prototype.setDragImage
    DataTransfer.prototype.setDragImage = function (image, x, y) {
      (window as unknown as { dragImage: unknown }).dragImage = { width: (image as HTMLElement).style.width, height: (image as HTMLElement).style.height, x, y }
      original.call(this, image, x, y)
    }
  })
  // Off 100%, so the preview has to follow the zoom.
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await openPart(page, 'Doors')
  const tile = library(page).getByRole('button', { name: 'Add Blue Door to canvas', exact: true }).first()
  const board = page.getByLabel('PatchWorkShop composition canvas')
  await tile.dragTo(board)
  await expect(page.getByRole('button', { name: 'Select Blue Door', exact: true })).toHaveCount(1)

  // The art (64 × 64) at the size it lands at, held by its centre.
  const zoom = (await board.boundingBox())!.width / 256
  const side = 64 * zoom
  expect(await page.evaluate(() => (window as unknown as { dragImage: unknown }).dragImage))
    .toEqual({ width: `${side}px`, height: `${side}px`, x: side / 2, y: side / 2 })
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
