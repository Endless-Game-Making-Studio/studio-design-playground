import { expect, type Locator } from '@playwright/test'

/**
 * Where a notice sits against its strip, the area above the strip, the
 * viewport and its own icon, measured once it has finished sliding in.
 */
function measure(notice: Locator) {
  return notice.evaluate((element) => {
    const strip = element.parentElement!
    const box = element.getBoundingClientRect()
    const bar = strip.getBoundingClientRect()
    const above = strip.previousElementSibling?.getBoundingClientRect()
    const icon = element.firstElementChild!.getBoundingClientRect()
    return {
      top: box.top,
      bottom: box.bottom,
      height: box.height,
      barTop: bar.top,
      barBottom: bar.bottom,
      aboveBottom: above?.bottom ?? bar.top,
      viewport: window.innerHeight,
      iconWidth: icon.width,
      iconHeight: icon.height
    }
  })
}

/**
 * A notice of any length stays whole: inside its strip, with the strip
 * neither over the board above it nor past the bottom of the window, and its
 * icon at full size.
 */
export async function expectNoticeFits(notice: Locator) {
  await expect.poll(async () => {
    const m = await measure(notice)
    return m.top >= m.barTop - 0.5
      && m.bottom <= m.barBottom + 0.5
      && m.barTop >= m.aboveBottom - 0.5
      && m.barBottom <= m.viewport + 0.5
  }, { message: 'notice inside its strip, below the board and on screen' }).toBe(true)
  const m = await measure(notice)
  expect(m.iconWidth).toBeGreaterThanOrEqual(13.5)
  expect(m.iconHeight).toBeGreaterThanOrEqual(13.5)
  return m
}
