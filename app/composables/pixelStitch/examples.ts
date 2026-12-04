import type { ProjectData } from './types'
import { normalizeFrames } from './pixel'
import frayedFrogThumbnail from '~/assets/pixel-stitch/examples/frayed-frog.png'
import bobbinBatThumbnail from '~/assets/pixel-stitch/examples/bobbin-bat.png'
import bookWormThumbnail from '~/assets/pixel-stitch/examples/book-worm.png'
import yarnFairyThumbnail from '~/assets/pixel-stitch/examples/yarn-fairy.png'

/**
 * The four example projects from the original Pixel Stitch, opened as copies
 * from the start screen. Each file is its own chunk, loaded only when opened:
 * together they are about 1.5 MB of pixels, and the thumbnails (the finished
 * drawing, cropped from each file's last frame without its step caption) are
 * all the start screen needs. Read as text so type checking never has to infer
 * a type from a 400 KB file.
 */
export const EXAMPLE_PROJECTS = [
  { id: 'frayed-frog', name: 'Frayed Frog', thumbnail: frayedFrogThumbnail, load: () => import('~/assets/pixel-stitch/examples/frayed-frog.tps?raw') },
  { id: 'bobbin-bat', name: 'Bobbin Bat', thumbnail: bobbinBatThumbnail, load: () => import('~/assets/pixel-stitch/examples/bobbin-bat.tps?raw') },
  { id: 'book-worm', name: 'Book Worm', thumbnail: bookWormThumbnail, load: () => import('~/assets/pixel-stitch/examples/book-worm.tps?raw') },
  { id: 'yarn-fairy', name: 'Yarn Fairy', thumbnail: yarnFairyThumbnail, load: () => import('~/assets/pixel-stitch/examples/yarn-fairy.tps?raw') }
] as const

export type ExampleProject = typeof EXAMPLE_PROJECTS[number]

export async function loadExampleProject(example: ExampleProject): Promise<ProjectData> {
  const data = JSON.parse((await example.load()).default) as ProjectData
  normalizeFrames(data.frames)
  return data
}
