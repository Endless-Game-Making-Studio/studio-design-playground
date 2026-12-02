import { expect, test, type Page } from '@playwright/test'

// Save → Save & Submit to Endless Studios (issue #63): the current frame is
// saved as a PNG at ×1 with a transparent background, then Endless Studios
// opens in a new tab. The Studio address never reaches the network here: the
// desktop runs fail on any remote request, so the tab is answered locally.

// The web build has the tool on the Make page; the desktop build's config
// points this at the bundle's root.
const TOOL = process.env.PIXEL_STITCH_URL ?? '/make/pixel-stitch'
const STUDIO = 'https://studio.endlessstudios.com'

const panel = (page: Page) => page.locator('[role="tabpanel"]:visible')

async function openToolWithProject(page: Page) {
  await page.goto(TOOL)
  await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(panel(page).locator('main canvas')).toBeVisible()
}

async function bytesOf(download: { createReadStream(): Promise<NodeJS.ReadableStream> }) {
  const chunks: Buffer[] = []
  for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks)
}

test.use({ locale: 'en-US' })

test.beforeEach(async ({ context }) => {
  await context.route(`${STUDIO}/**`, route => route.fulfill({ contentType: 'text/html', body: '<title>Endless Studios</title>' }))
})

test('Save & Submit is the first item of the Save menu', async ({ page }) => {
  await openToolWithProject(page)
  await panel(page).getByRole('button', { name: 'Save' }).click()

  const items = page.getByRole('menuitem')
  await expect(items.first()).toHaveText(/^Save & Submit to Endless Studios/)
  await expect(items.nth(1)).toHaveText(/^Project/)
})

test('Save & Submit saves the frame as a 1× transparent PNG, then opens Endless Studios in a new tab', async ({ page, context }) => {
  await openToolWithProject(page)
  // One pixel in the corner, so the rest of the board has to stay transparent.
  await panel(page).locator('main canvas').click({ position: { x: 4, y: 4 } })

  await panel(page).getByRole('button', { name: 'Save' }).click()
  const [download, studio] = await Promise.all([
    page.waitForEvent('download'),
    context.waitForEvent('page'),
    page.getByRole('menuitem', { name: /^Save & Submit to Endless Studios/ }).click()
  ])

  expect(download.suggestedFilename()).toBe('pixel-art-frame-1.png')
  const png = await bytesOf(download)
  expect(png.subarray(1, 4).toString('ascii')).toBe('PNG')
  // The header holds the size: one image pixel per board pixel.
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([32, 32])

  const alpha = await page.evaluate(async (base64) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob())
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(bitmap, 0, 0)
    return [ctx.getImageData(0, 0, 1, 1).data[3], ctx.getImageData(31, 31, 1, 1).data[3]]
  }, png.toString('base64'))
  expect(alpha).toEqual([255, 0])

  await studio.waitForLoadState()
  expect(studio.url()).toBe(`${STUDIO}/`)
  await expect(panel(page).getByText('Image saved, opening Endless Studios')).toBeVisible()
})

test.describe('in Spanish', () => {
  test.use({ locale: 'es-ES' })

  test('the item is labelled in Spanish', async ({ page }) => {
    await page.goto(TOOL)
    await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })
    await page.getByRole('button', { name: 'Crear proyecto' }).click()
    await panel(page).getByRole('button', { name: 'Guardar' }).click()

    await expect(page.getByRole('menuitem').first()).toHaveText(/^Guardar y enviar a Endless Studios/)
  })
})
