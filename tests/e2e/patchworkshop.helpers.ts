import { expect, type Page } from '@playwright/test'

export const TOOL = '/make/patchworkshop'

/** Opens PatchWorkShop with an editor in front. Ticket 04 makes it create a project first. */
export async function openEditor(page: Page) {
  await page.goto(TOOL)
  await expect(page.getByLabel('PatchWorkShop composition canvas')).toBeVisible({ timeout: 30_000 })
  // The web page is server-rendered: the canvas shows before Vue hydrates,
  // and a click or a typed letter before then is lost.
  await page.waitForFunction(() => {
    const app = (document.querySelector('#__nuxt') as { __vue_app__?: { $nuxt?: { isHydrating?: boolean } } } | null)?.__vue_app__
    return app?.$nuxt?.isHydrating === false
  })
}

/** Adds the first piece with this name, found through the library's search. */
export async function addAsset(page: Page, name: string) {
  await page.getByRole('textbox', { name: 'Search assets…' }).fill(name)
  await page.getByRole('button', { name: `Add ${name} to canvas`, exact: true }).first().click()
}
