import { readFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

// The offline single-file HTML (issue #74, `npm run build:offline`), opened
// straight from disk with the network off. It runs on the browser host:
// projects in the browser's storage, files as downloads.

const htmlFile = fileURLToPath(new URL('../../.output-offline/Pixel Stitch.html', import.meta.url))
const htmlUrl = pathToFileURL(htmlFile).href

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(`^${escapeRegExp(name)}, `) })
const panel = (page: Page) => page.locator('[role="tabpanel"]:visible')

const isLocal = (url: string) => ['file:', 'data:', 'blob:'].includes(new URL(url).protocol)

/** Opens the file with the network cut, and collects anything that leaves the page or breaks the policy. */
async function openOffline(page: Page) {
  const remote: string[] = []
  const errors: string[] = []
  page.on('request', (request) => {
    if (!isLocal(request.url())) remote.push(request.url())
  })
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', error => errors.push(error.message))
  await page.context().setOffline(true)
  await page.goto(htmlUrl)
  await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })
  return { remote, errors }
}

async function createProject(page: Page, name: string) {
  await page.getByRole('textbox', { name: 'Name' }).fill(name)
  await page.getByRole('radiogroup').getByText('32×32', { exact: true }).click()
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true')
}

/** Painted pixels in a project's stored document, or -1 when it isn't stored. */
function storedPixels(page: Page, name: string) {
  return page.evaluate((projectName) => {
    const index = JSON.parse(localStorage.getItem('pixel-stitch-projects') ?? '[]') as { id: string, name: string }[]
    const entry = index.find(project => project.name === projectName)
    const doc = entry && JSON.parse(localStorage.getItem(`pixel-stitch-project:${entry.id}`) ?? 'null')
    if (!doc) return -1
    return (doc.frames as { layers: { data: string[][] }[] }[])
      .flatMap(frame => frame.layers.flatMap(layer => layer.data.flat()))
      .filter(Boolean).length
  }, name)
}

test('draws, saves a PNG and finds the project again after a reload, all offline', async ({ page }) => {
  const { remote, errors } = await openOffline(page)

  await createProject(page, 'Offline file')
  await panel(page).locator('main canvas').click({ position: { x: 20, y: 20 } })
  await expect.poll(() => storedPixels(page, 'Offline file')).toBeGreaterThan(0)

  await panel(page).getByRole('button', { name: 'Save' }).click()
  await page.getByRole('menuitem', { name: /PNG/ }).click()
  const window = page.getByRole('dialog', { name: 'Export PNG' })
  await expect(window).toBeVisible()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    window.getByRole('button', { name: 'Export' }).click()
  ])
  expect(download.suggestedFilename()).toMatch(/\.png$/)
  const png = await readFile(await download.path())
  expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])

  await page.reload()
  await expect(tab(page, 'Offline file')).toBeVisible({ timeout: 30_000 })
  await tab(page, 'Offline file').click()
  await expect(panel(page).locator('main canvas')).toBeVisible()
  expect(await storedPixels(page, 'Offline file')).toBeGreaterThan(0)

  expect(remote).toEqual([])
  expect(errors).toEqual([])
})

test('the fonts and the start-screen image come from inside the file', async ({ page }) => {
  const { remote, errors } = await openOffline(page)

  const loaded = await page.evaluate(async () => {
    const faces = (await Promise.all([document.fonts.load('16px "Jersey 25"'), document.fonts.load('16px Inter')])).flat()
    return faces.filter(face => face.status === 'loaded').map(face => face.family.replace(/["']/g, ''))
  })
  expect(loaded).toContain('Jersey 25')
  expect(loaded).toContain('Inter')

  const images = await page.locator('img').evaluateAll(elements => (elements as HTMLImageElement[])
    .map(image => ({ src: image.src.slice(0, 22), drawn: image.complete && image.naturalWidth > 0 })))
  expect(images.length).toBeGreaterThan(0)
  for (const image of images) expect(image).toEqual({ src: expect.stringMatching(/^data:image\//), drawn: true })

  expect(remote).toEqual([])
  expect(errors).toEqual([])
})

test('the language menu switches to Arabic and remembers it', async ({ page }) => {
  const { remote, errors } = await openOffline(page)

  await page.getByRole('combobox', { name: 'Language' }).click()
  await page.getByRole('option', { name: 'العربية' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  const heading = await page.getByRole('heading', { level: 1 }).textContent()
  expect(heading).toMatch(/[\u0600-\u06FF]/)

  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: heading! })).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')

  expect(remote).toEqual([])
  expect(errors).toEqual([])
})

test('the page\'s own policy refuses the network, even with a connection', async ({ page }) => {
  // Online here, so a refusal comes from the policy and not from the test.
  await page.goto(htmlUrl)
  await expect(page.getByRole('tablist')).toBeVisible({ timeout: 30_000 })

  const blocked = await page.evaluate(() => new Promise<string>((resolve) => {
    document.addEventListener('securitypolicyviolation', event => resolve(event.violatedDirective), { once: true })
    fetch('https://example.com/').catch(() => {})
  }))
  expect(blocked).toBe('connect-src')
})
