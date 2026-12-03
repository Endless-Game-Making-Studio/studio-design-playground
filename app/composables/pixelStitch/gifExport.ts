import { encode } from 'modern-gif'
import type { ExportSettings, Frame } from './types'
import { renderFrameToCanvas } from './render'

// A GIF pixel is opaque or empty. Half and above (128 of 255, what a 50%
// stroke stores) becomes opaque and below becomes empty, decided here rather
// than left to the encoder's own cut.
function roundAlpha(imageData: ImageData) {
  const { data } = imageData
  for (let offset = 3; offset < data.length; offset += 4) data[offset] = data[offset]! >= 128 ? 255 : 0
  return imageData
}

// Progress is reported across two halves: rasterising the frames, then
// encoding. Encoding gives no incremental signal, so the bar sits at 50% while
// it runs rather than pretending to advance.
export async function exportAsGif(
  frames: Frame[],
  canvasSize: number,
  fps: number,
  onProgress: (progress: number) => void,
  settings?: ExportSettings
): Promise<Blob> {
  const gifFrames = frames.map((frame, index) => {
    const canvas = renderFrameToCanvas(frame, canvasSize, settings)
    onProgress(((index + 1) / frames.length) * 0.5)
    return roundAlpha(canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height))
  })

  // The rendered frames already carry the scale; the GIF takes their size.
  // modern-gif trims every frame to its painted area; 2.1.0 lost pixels on a
  // frame's last painted row until patches/modern-gif+2.1.0.patch (issue #69).
  const output = await encode({
    width: gifFrames[0]?.width ?? canvasSize,
    height: gifFrames[0]?.height ?? canvasSize,
    frames: gifFrames.map(imageData => ({
      data: imageData.data,
      delay: Math.round(1000 / fps)
    }))
  })

  onProgress(1)
  return new Blob([output], { type: 'image/gif' })
}
