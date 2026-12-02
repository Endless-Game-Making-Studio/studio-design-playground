import { usePixelStitchHost } from './host'

export type PixelStitchLocale = 'en' | 'es' | 'ar'

// Kept beside the projects in the host's storage, so on desktop the choice
// lives in the app data folder with them rather than in a WebView cookie.
const LOCALE_KEY = 'pixel-stitch-locale'

const LOCALES: readonly PixelStitchLocale[] = ['en', 'es', 'ar']

const isLocale = (value: unknown): value is PixelStitchLocale => LOCALES.includes(value as PixelStitchLocale)

/**
 * The language the desktop build starts in: the one the person picked last, or
 * else the system's (which the WebView reports as `navigator.language`),
 * Spanish or Arabic for any of their variants and English for everything else.
 */
export async function startupLocale(systemLanguage: string): Promise<PixelStitchLocale> {
  const { storage } = usePixelStitchHost()
  await storage.load([LOCALE_KEY])
  const saved = storage.read(LOCALE_KEY)
  if (isLocale(saved)) return saved
  const system = systemLanguage.toLowerCase()
  if (system.startsWith('es')) return 'es'
  if (system.startsWith('ar')) return 'ar'
  return 'en'
}

export function saveLocale(locale: PixelStitchLocale) {
  usePixelStitchHost().storage.write(LOCALE_KEY, locale)
}
