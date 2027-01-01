import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { radius } from '../../theme'
import { previewKey, pieceKind } from '../../utils/previewFrame'
import { previewService } from '../../utils/previewService'

// A small picture of a piece of furniture for the furniture picker (see FurnitureCatalog.jsx): `preset` is a catalogue entry, `size` the width in
// pixels (the box is always 4 : 3 and never changes size, so the list does not jump when the picture arrives). The picture is the 3D view's own
// drawing of the piece, seen from the front and above, made once per kind of piece (utils/previewService.js) and only for a card that is on screen.
// Until it is made, and where 3D drawing is not available (no WebGL, a data-saver connection), the box is a swatch of the piece's colour. The
// "Your own" box has no shape to show, so it is drawn as a plain box icon. The box is decoration (the card names the piece): hidden from a screen reader.

const TILE_BORDER = '1px solid rgba(127, 127, 127, 0.3)'
const TILE_WASH = 'rgba(127, 127, 127, 0.12)' // a calm neutral behind a picture: reads on the light card and the dark one alike
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// an outline of a box: the mark for an item with no shape of its own
function BoxIcon({ size }) {
  return (
    <svg viewBox="0 0 24 24" width={size * 0.5} height={size * 0.5} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" opacity="0.7">
      <path d="M12 3 20 7.5v9L12 21 4 16.5v-9L12 3Z" />
      <path d="M4 7.5 12 12l8-4.5M12 12v9" />
    </svg>
  )
}

// whether this box is on the screen (or just off it: a little ahead of where the list is scrolled to), so pictures are made for what is seen
function useOnScreen(ref) {
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const element = ref.current
    if (!element || typeof IntersectionObserver === 'undefined') return undefined
    const observer = new IntersectionObserver((entries) => setSeen(entries[entries.length - 1].isIntersecting), { rootMargin: '120px' })
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return seen
}

export default function FurniturePreview({ preset, size = 56 }) {
  const ref = useRef(null)
  const custom = pieceKind(preset) === 'custom'
  const key = previewKey(preset)
  const subscribe = useCallback((callback) => previewService.subscribe(preset, callback), [key]) // eslint-disable-line react-hooks/exhaustive-deps
  const picture = useSyncExternalStore(subscribe, () => previewService.peek(preset))
  const onScreen = useOnScreen(ref)
  const [shown, setShown] = useState(Boolean(picture)) // (a picture that was already made is there at once; one that arrives later fades in)
  useEffect(() => {
    if (picture) setShown(true)
  }, [picture])
  useEffect(() => {
    if (custom || picture || !onScreen) return undefined
    return previewService.want(preset)
  }, [custom, picture, onScreen, key]) // eslint-disable-line react-hooks/exhaustive-deps

  const box = {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: size,
    height: Math.round(size * 0.75),
    borderRadius: radius.sm,
    overflow: 'hidden',
    flexShrink: 0,
    border: TILE_BORDER,
    background: picture || custom ? TILE_WASH : preset.color,
  }
  return (
    <span ref={ref} aria-hidden="true" data-furniture-preview data-furniture-picture={picture ? 'ready' : custom ? 'icon' : 'swatch'} style={box}>
      {custom && <BoxIcon size={size} />}
      {picture && <img src={picture} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none', opacity: shown ? 1 : 0, transition: reducedMotion() ? undefined : 'opacity 0.25s ease-out' }} />}
    </span>
  )
}
