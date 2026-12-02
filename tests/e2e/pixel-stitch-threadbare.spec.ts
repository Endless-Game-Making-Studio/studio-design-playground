import { expect, test, type Locator, type Page } from '@playwright/test'

// The Threadbare look on Pixel Stitch (issue #52): the Void header, the tool
// colour, the light theme and the typefaces. The look itself is checked by eye;
// these cover what has to hold whatever it looks like.

const TOOL = process.env.PIXEL_STITCH_URL ?? '/make/pixel-stitch'
const isDesktop = Boolean(process.env.PIXEL_STITCH_URL)

const TOOL_COLOUR = 'rgb(33, 125, 148)'

async function openTool(page: Page) {
  await page.goto(TOOL)
  await expect(page.getByRole('button', { name: 'New project' })).toBeVisible({ timeout: 30_000 })
}

async function createProject(page: Page, name: string) {
  await page.getByRole('textbox', { name: 'Name' }).fill(name)
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(page.getByRole('tab', { name: new RegExp(`^${name}, `) })).toHaveAttribute('aria-selected', 'true')
}

const firstFont = (page: Page, selector: string) => page.locator(selector).first().evaluate(element =>
  getComputedStyle(element).fontFamily.split(',')[0]!.replace(/["']/g, '').trim())

test('the tool sits under the Void header, with the Threadbare logo and the project tabs', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Button')

  const logo = page.getByRole('img', { name: 'Threadbare' })
  await expect(logo).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Button, / })).toBeVisible()

  const logoBox = (await logo.boundingBox())!
  const tabBox = (await page.getByRole('tab', { name: /^Button, / }).boundingBox())!
  // Tabs and logo share one strip.
  expect(Math.abs((logoBox.y + logoBox.height / 2) - (tabBox.y + tabBox.height / 2))).toBeLessThan(40)

  if (isDesktop) {
    // No Studio bar on the desktop app: the header is the top of the window.
    expect(logoBox.y).toBeLessThan(40)
  } else {
    const studioBar = (await page.getByRole('img', { name: 'Endless Studios' }).first().boundingBox())!
    expect(logoBox.y).toBeGreaterThan(studioBar.y + studioBar.height)
  }
})

test('Pixel Stitch stays light while the platform is dark', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('nuxt-color-mode', 'dark'))
  await openTool(page)
  await createProject(page, 'Night')
  // The desktop app has no colour mode control of its own, so only the web
  // is sure to have switched.
  if (!isDesktop) await expect(page.locator('html')).toHaveClass(/dark/)

  const save = page.getByRole('button', { name: 'Save', exact: true })
  await expect(save).toHaveCSS('background-color', TOOL_COLOUR)
  await expect(save).toHaveCSS('color', 'rgb(255, 255, 255)')
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCSS('color', 'rgb(22, 28, 46)')

  // The error red (hold-to-delete, the error notice) keeps its light value
  // too, whatever red the platform's dark theme sets on the page.
  const errorInk = await page.locator('.threadbare').first().evaluate((root) => {
    document.documentElement.style.setProperty('--ui-error', 'rgb(255, 120, 140)')
    const probe = document.createElement('span')
    probe.className = 'text-error'
    root.append(probe)
    const color = getComputedStyle(probe).color
    probe.remove()
    document.documentElement.style.removeProperty('--ui-error')
    return color
  })
  expect(errorInk).toBe('rgb(222, 27, 65)')
})

test('the tool colour is one token: the primary button and the focus ring follow it', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Recolour')

  const save = page.getByRole('button', { name: 'Save', exact: true })
  await expect(save).toHaveCSS('background-color', TOOL_COLOUR)

  await page.locator('.threadbare').first().evaluate((root) => {
    (root as HTMLElement).style.setProperty('--tb-tool', 'rgb(200, 30, 90)')
  })
  await expect(save).toHaveCSS('background-color', 'rgb(200, 30, 90)')

  await save.focus()
  await expect(save).toHaveCSS('outline-color', 'rgb(200, 30, 90)')
  const selectedStitch = await page.locator('.threadbare').first().evaluate(root =>
    getComputedStyle(root).getPropertyValue('--tb-selected-stitch').trim())
  expect(selectedStitch).toBe('rgb(200, 30, 90)')
})

test('control labels are set in Jersey 25 and body text in Inter', async ({ page }) => {
  await openTool(page)
  await createProject(page, 'Type')
  await page.evaluate(() => document.fonts.ready)

  expect(await firstFont(page, 'button:has-text("Save")')).toBe('Jersey 25')
  // The notice line along the foot of the board: body text, set in Inter.
  expect(await firstFont(page, '[role="tabpanel"]:visible div[aria-live="polite"]')).toBe('Inter')
  // Numbers stay in Inter, even on a control: the zoom readout and the speed.
  expect(await firstFont(page, '[role="tabpanel"]:visible button[aria-label="Zoom presets"]')).toBe('Inter')
  const panel = page.locator('[role="tabpanel"]:visible')
  await panel.getByRole('button', { expanded: false }).filter({ hasText: 'Animation' }).click()
  await expect(panel.getByText('FPS', { exact: true })).toBeVisible()
  const fontOf = (locator: Locator) => locator.evaluate(element =>
    getComputedStyle(element).fontFamily.split(',')[0]!.replace(/["']/g, '').trim())
  const speedRow = panel.locator('div').filter({ has: page.getByText('FPS', { exact: true }) }).last()
  expect(await fontOf(speedRow.getByText('FPS', { exact: true }))).toBe('Jersey 25')
  expect(await fontOf(speedRow.locator(':scope > span').last())).toBe('Inter')
  const loaded = await page.evaluate(() => [...document.fonts]
    .filter(face => face.status === 'loaded')
    .map(face => face.family.replace(/["']/g, '')))
  expect(loaded).toContain('Jersey 25')
})
