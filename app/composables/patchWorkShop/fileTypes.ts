import type { FileType } from '../pixelStitch/host'

// The file kinds PatchWorkShop saves and opens. The description is the
// filter's name in the system's Save and Open windows, so it follows the
// tool's language; callers pass their `t`.

type Translate = (key: string) => string

export const projectFileType = (t: Translate): FileType => ({
  description: t('patchworkshop.files.projectType'),
  extensions: ['tpw', 'json']
})

export const pngFileType = (t: Translate): FileType => ({
  description: t('patchworkshop.files.pngType'),
  extensions: ['png'],
  mimeTypes: ['image/png']
})
