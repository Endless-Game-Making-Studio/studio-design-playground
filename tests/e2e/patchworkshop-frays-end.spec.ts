import { expect, test, type Page } from '@playwright/test'
import { addAsset, openEditor, panel, tab } from './patchworkshop.helpers'

// Add to Fray's End (issue #95): the access code, the house on the town map,
// moving it, the view controls, saving the map and the admin clear. The town
// is kept in this browser until a shared one exists.

const TOWN = '/make/patchworkshop/frays-end'
const ACCESS_CODE = 'FRAYSEND'
const ADMIN_CODE = 'CLEARTOWN'

// These tests use the town kept in the browser. Should the server ever have
// the shared backend configured, its calls are refused, so no test can write
// to the real town (the backend's own tests are in -backend.spec.ts).
test.beforeEach(async ({ page }) => {
  await page.route(/\/(functions|rest|storage)\/v1\//, route => route.abort())
})

const addButton = (page: Page) => panel(page).getByRole('button', { name: 'Add to Fray\'s End', exact: true })
const yourHouse = (page: Page) => page.getByRole('button', { name: 'Your house', exact: true })
const zoomReadout = (page: Page) => page.getByTestId('town-zoom')

function storedHouses(page: Page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('patchworkshop-frays-end') ?? '[]') as { id: string, image: string, position: { x: number, y: number } }[])
}

async function enterCode(page: Page, code: string) {
  const window = page.getByRole('dialog', { name: 'Access code' })
  await window.getByRole('textbox', { name: 'Access code' }).fill(code)
  await window.getByRole('button', { name: 'Enter Fray\'s End', exact: true }).click()
}

/** Builds a house in a new project and adds it to Fray's End. */
async function addHouse(page: Page) {
  await openEditor(page)
  await addAsset(page, 'Blue House')
  await addButton(page).click()
  await enterCode(page, ACCESS_CODE)
  await expect(page).toHaveURL(TOWN)
  await expect(yourHouse(page)).toBeVisible()
}

async function zoomPercent(page: Page) {
  return Number((await zoomReadout(page).textContent())!.replace('%', ''))
}

test('Add to Fray\'s End shows only once there is a house on the board', async ({ page }) => {
  await openEditor(page)
  await expect(addButton(page)).toHaveCount(0)
  await addAsset(page, 'Blue House')
  await expect(addButton(page)).toBeVisible()
})

test('on a phone, Add to Fray\'s End sits in the Save menu', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openEditor(page)
  // Below `lg` the library opens in a sheet over the editor.
  await page.getByRole('button', { name: 'Assets', exact: true }).click()
  await page.getByRole('textbox', { name: 'Search assets…' }).filter({ visible: true }).fill('Blue House')
  await page.getByRole('button', { name: 'Add Blue House to canvas', exact: true }).filter({ visible: true }).first().click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('textbox', { name: 'Search assets…' }).filter({ visible: true })).toHaveCount(0)
  await expect(addButton(page)).toBeHidden()

  await panel(page).getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Add to Fray\'s End' }).click()
  await enterCode(page, ACCESS_CODE)
  await expect(page).toHaveURL(TOWN)
  await expect(yourHouse(page)).toBeVisible()
})

test('on a wide screen, the Save menu leaves Add to Fray\'s End to the bar', async ({ page }) => {
  await openEditor(page)
  await addAsset(page, 'Blue House')
  await panel(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Add to Fray\'s End' })).toBeHidden()
})

test('a wrong code is refused, the right one puts the house on the map', async ({ page }) => {
  await openEditor(page)
  await addAsset(page, 'Blue House')
  await addButton(page).click()

  const window = page.getByRole('dialog', { name: 'Access code' })
  await expect(window).toContainText('Enter the code your group leader gave you to place your house in Fray\'s End.')

  await window.getByRole('button', { name: 'Enter Fray\'s End', exact: true }).click()
  await expect(window).toContainText('Type the code first.')

  await enterCode(page, 'WRONG')
  await expect(window).toContainText('That code didn\'t work. Check it with your group leader.')
  await expect(page).toHaveURL(/\/make\/patchworkshop$/)
  expect(await storedHouses(page)).toEqual([])

  // Typing again takes the message away.
  await window.getByRole('textbox', { name: 'Access code' }).fill('FRAY')
  await expect(window).not.toContainText('That code didn\'t work.')

  await enterCode(page, ACCESS_CODE.toLowerCase())
  await expect(page).toHaveURL(TOWN)
  await expect(page.getByRole('heading', { name: 'Fray\'s End' })).toBeVisible()
  await expect(page.getByTestId('house-count')).toHaveText('1 house placed')
  await expect(yourHouse(page)).toBeVisible()
  await expect(page.getByTestId('town-hint')).toHaveText('Drag your house to move it · Scroll to zoom')

  const houses = await storedHouses(page)
  expect(houses).toHaveLength(1)
  expect(houses[0]!.image).toMatch(/^data:image\/png;base64,/)
  expect(houses[0]!.position).toEqual({ x: 0, y: 0 })

  // The house is still there after a reload.
  await page.reload()
  await expect(yourHouse(page)).toBeVisible()
  await expect(page.getByTestId('house-count')).toHaveText('1 house placed')
})

test('Cancel adds nothing', async ({ page }) => {
  await openEditor(page)
  await addAsset(page, 'Blue House')
  await addButton(page).click()
  await page.getByRole('dialog', { name: 'Access code' }).getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await storedHouses(page)).toEqual([])
})

test('dragging your house moves it and the move is kept', async ({ page }) => {
  await addHouse(page)
  const zoom = await zoomPercent(page) / 100
  const box = (await yourHouse(page).boundingBox())!
  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 }

  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + 60, start.y + 30, { steps: 5 })
  await page.mouse.move(start.x + 120, start.y + 60, { steps: 5 })
  await page.mouse.up()

  // Screen pixels become map pixels at the map's zoom; the readout is rounded.
  await expect.poll(async () => (await storedHouses(page))[0]!.position.x).not.toBe(0)
  const { position } = (await storedHouses(page))[0]!
  expect(Math.abs(position.x - 120 / zoom)).toBeLessThan(3)
  expect(Math.abs(position.y - 60 / zoom)).toBeLessThan(3)
  const moved = (await yourHouse(page).boundingBox())!
  expect(Math.abs(moved.x - box.x - 120)).toBeLessThan(2)

  await page.reload()
  await expect(yourHouse(page)).toBeVisible()
  expect((await storedHouses(page))[0]!.position).toEqual(position)
})

test('the arrow keys move a focused house', async ({ page }) => {
  await addHouse(page)
  await yourHouse(page).focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Shift+ArrowUp')
  await expect.poll(async () => (await storedHouses(page))[0]!.position).toEqual({ x: 4, y: -16 })
})

test('zoom, look around and reset the view', async ({ page }) => {
  await addHouse(page)
  const fitted = await zoomPercent(page)
  const house = (await yourHouse(page).boundingBox())!

  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await expect.poll(() => zoomPercent(page)).toBeGreaterThan(fitted)

  // The wheel zooms too.
  const map = page.getByTestId('town-map')
  const mapBox = (await map.boundingBox())!
  await page.mouse.move(mapBox.x + 40, mapBox.y + 40)
  const before = await zoomPercent(page)
  await page.mouse.wheel(0, -300)
  await expect.poll(() => zoomPercent(page)).toBeGreaterThan(before)

  // Dragging the map, away from the house, moves the view and not the house.
  await page.mouse.move(mapBox.x + 40, mapBox.y + 40)
  await page.mouse.down()
  await page.mouse.move(mapBox.x + 140, mapBox.y + 90, { steps: 5 })
  await page.mouse.up()
  expect((await storedHouses(page))[0]!.position).toEqual({ x: 0, y: 0 })

  await page.getByRole('button', { name: 'Show the whole map', exact: true }).click()
  await expect.poll(() => zoomPercent(page)).toBe(fitted)
  const back = (await yourHouse(page).boundingBox())!
  expect(back.x).toBeCloseTo(house.x, 0)
  expect(back.y).toBeCloseTo(house.y, 0)

  await page.getByRole('button', { name: 'Zoom out', exact: true }).click()
  await expect.poll(() => zoomPercent(page)).toBeLessThan(fitted)
})

test('Save Fray\'s End image downloads the map', async ({ page }) => {
  await addHouse(page)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save Fray\'s End image', exact: true }).click()
  ])
  expect(download.suggestedFilename()).toBe('frays-end.png')
})

test('the admin code clears the map, a wrong one doesn\'t', async ({ page }) => {
  await addHouse(page)
  await page.getByRole('button', { name: 'Clear the map', exact: true }).click()

  const window = page.getByRole('dialog', { name: 'Clear the map' })
  await window.getByRole('textbox', { name: 'Admin code' }).fill(ACCESS_CODE)
  await window.getByRole('button', { name: 'Clear the map', exact: true }).click()
  await expect(window).toContainText('That code didn\'t work.')
  expect(await storedHouses(page)).toHaveLength(1)

  await window.getByRole('textbox', { name: 'Admin code' }).fill(ADMIN_CODE)
  await window.getByRole('button', { name: 'Clear the map', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(yourHouse(page)).toHaveCount(0)
  await expect(page.getByTestId('house-count')).toHaveText('No houses yet')
  await expect(page.getByTestId('town-hint')).toHaveText('Build a house in the workshop, then add it here.')
  await expect(page.getByRole('button', { name: 'Clear the map', exact: true })).toHaveCount(0)
  expect(await storedHouses(page)).toEqual([])
})

test('Back to the workshop returns to the open project', async ({ page }) => {
  await addHouse(page)
  const projectName = await page.evaluate(() => {
    const index = JSON.parse(localStorage.getItem('patchworkshop-projects') ?? '[]') as { name: string }[]
    return index[0]!.name
  })
  await page.getByRole('link', { name: 'Back to the workshop' }).click()
  await expect(page).toHaveURL(/\/make\/patchworkshop$/)
  await expect(tab(page, projectName)).toHaveAttribute('aria-selected', 'true')
  await expect(panel(page).getByRole('button', { name: 'Select Blue House' })).toBeVisible()
})
