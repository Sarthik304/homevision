import { useEffect, useMemo, useState } from 'react'
import { holdPaperTexture, textureAspect } from '../../utils/paperTextures'

// the shared texture of a wallpaper's photo (see utils/paperTextures.js) with the photo's width over its height, as { texture, aspect }: null while the
// photo is being read (or when there is none). Every wall face with the same photo gets the same texture object.
export default function usePaperTexture(src) {
  const [loaded, setLoaded] = useState(null) // { src, texture }
  useEffect(() => {
    if (!src) return undefined
    return holdPaperTexture(src, (texture) => setLoaded({ src, texture }))
  }, [src])
  return useMemo(() => (src && loaded?.src === src ? { texture: loaded.texture, aspect: textureAspect(loaded.texture) } : null), [src, loaded])
}
