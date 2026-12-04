import { expect, test, type Page } from '@playwright/test'

// The four example projects on the start screen. Each opens as a copy in its
// own tab, so the example stays as it was for the next time.

const TOOL = process.env.PIXEL_STITCH_URL ?? '/make/pixel-stitch'

const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(`^${name}, `) })

/** Frames and painted pixels in a project's stored document, by name. */
function stored(page: Page, name: string) {
  return page.evaluate((projectName) => {
    const index = JSON.parse(localStorage.getItem('pixel-stitch-projects') ?? '[]') as { id: string, name: string }[]
    const entries = index.filter(project => project.name === projectName)
    const doc = entries[0] ? JSON.parse(localStorage.getItem(`pixel-stitch-project:${entries[0].id}`) ?? 'null') : null
    if (!doc) return null
    const frames = doc.frames as { layers: { data: string[][] }[] }[]
    return {
      copies: entries.length,
      size: doc.canvasSize as number,
      frames: frames.length,
      painted: frames[0]!.layers.flatMap(layer => layer.data.flat()).filter(Boolean).length
    }
  }, name)
}

test('the start screen shows the four examples', async ({ page }) => {
  await page.goto(TOOL)
  const examples = page.getByTestId('examples')
  await expect(examples.getByRole('heading', { name: 'Examples' })).toBeVisible({ timeout: 30_000 })
  for (const name of ['Frayed Frog', 'Bobbin Bat', 'Book Worm', 'Yarn Fairy']) {
    await expect(examples.getByRole('button', { name: `Open a copy of ${name}` })).toBeVisible()
  }
})

test('an example opens as a new project with all its frames', async ({ page }) => {
  await page.goto(TOOL)
  await page.getByRole('button', { name: 'Open a copy of Bobbin Bat' }).click({ timeout: 30_000 })
  await expect(tab(page, 'Bobbin Bat')).toHaveAttribute('aria-selected', 'true')

  await expect.poll(() => stored(page, 'Bobbin Bat')).toMatchObject({ copies: 1, size: 64, frames: 21 })
  expect((await stored(page, 'Bobbin Bat'))!.painted).toBeGreaterThan(100)
})

test('opening an example twice makes two separate copies', async ({ page }) => {
  await page.goto(TOOL)
  await page.getByRole('button', { name: 'Open a copy of Yarn Fairy' }).click({ timeout: 30_000 })
  await expect(tab(page, 'Yarn Fairy')).toBeVisible()
  await page.getByRole('button', { name: 'New project' }).click()
  await page.getByRole('button', { name: 'Open a copy of Yarn Fairy' }).click()
  await expect(tab(page, 'Yarn Fairy')).toHaveCount(2)
  await expect.poll(async () => (await stored(page, 'Yarn Fairy'))?.copies).toBe(2)
})
