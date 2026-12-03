import type { ExportKind, ExportSettings, ProjectData } from './types'

// The old app's list (src/utils/exportScale.ts): ×1, then even steps to ×16.
// Whole numbers only, so every board pixel becomes a square block with no
// resampling.
export const EXPORT_SCALES = [1, 2, 4, 6, 8, 10, 12, 14, 16] as const

export const DEFAULT_EXPORT_SETTINGS: ExportSettings = { scale: 1, whiteBackground: false }

/**
 * The remembered settings of one window, or the defaults. The value comes from
 * storage or a project file, so anything that isn't one of the scales or a
 * boolean falls back rather than reaching the exporter.
 */
export function exportSettingsFor(saved: ProjectData['exportSettings'], kind: ExportKind): ExportSettings {
  const entry: unknown = saved?.[kind]
  if (!entry || typeof entry !== 'object') return { ...DEFAULT_EXPORT_SETTINGS }
  const { scale, whiteBackground } = entry as Partial<ExportSettings>
  return {
    scale: EXPORT_SCALES.some(value => value === scale) ? scale! : DEFAULT_EXPORT_SETTINGS.scale,
    whiteBackground: whiteBackground === true
  }
}

/** Keeps only the windows whose entry is valid, so a broken file isn't written back as it came. */
export function cleanExportSettings(saved: unknown): ProjectData['exportSettings'] {
  if (!saved || typeof saved !== 'object') return undefined
  const kinds: ExportKind[] = ['png', 'gif', 'sheet']
  const clean: NonNullable<ProjectData['exportSettings']> = {}
  for (const kind of kinds) {
    if ((saved as Record<string, unknown>)[kind]) clean[kind] = exportSettingsFor(saved as ProjectData['exportSettings'], kind)
  }
  return Object.keys(clean).length > 0 ? clean : undefined
}
