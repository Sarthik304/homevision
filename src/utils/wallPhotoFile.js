import { resizeImageFile } from './imageResize'
import { MAX_PAPER_CHARS } from './wallPapers'

// A photo chosen for a wall, shrunk the way every wall photo is (a raw phone photo is several MB, which would bloat the saved plan and the 3D texture):
// at most 1024 px on its longest side, as a JPEG. In the rare case that is still longer than a wallpaper may be, once more, smaller. Gives a data URL;
// rejects, with a sentence to show, for a file that is not a photo it can read.
const TRIES = [
  { maxDimension: 1024, quality: 0.82 },
  { maxDimension: 640, quality: 0.7 },
]

export async function prepareWallPhoto(file) {
  for (const options of TRIES) {
    const src = await resizeImageFile(file, options)
    if (src.length <= MAX_PAPER_CHARS) return src
  }
  throw new Error('That photo is too detailed to keep in the plan. Try a smaller one.')
}
