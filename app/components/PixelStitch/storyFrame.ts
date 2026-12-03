import type { Frame } from '../../composables/pixelStitch/types'
import { createFrame } from '../../composables/pixelStitch/project'

/**
 * A 32×32 frame with a disc on it (an ink ring, a teal fill, a light spot),
 * for the export stories: they take a frame as a prop, so they need no editor.
 */
export function sampleFrame(): Frame {
  const frame = createFrame(32, 1)
  const data = frame.layers[0]!.data
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const distance = Math.hypot(x - 15.5, y - 15.5)
      if (distance > 10) continue
      data[y]![x] = distance > 8.5 ? '#161C2E' : '#3B8EA5'
    }
  }
  data[12]![12] = '#9FD4E0'
  return frame
}
