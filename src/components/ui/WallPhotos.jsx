import { useRef, useState } from 'react'
import { radius } from '../../theme'
import useIsTouchScreen from '../../hooks/useIsTouchScreen'
import { DimensionField, ItemCard, OffsetSlider, RemoveItemButton } from './OpeningRows'
import { choiceButtonStyle, flexRow, smallSolidButtonStyle } from './uiStyles'
import { DEFAULT_PAPER_SIZE, MAX_PAPER_SIZE, MAX_WALL_PAPERS, MIN_PAPER_SIZE, PAPER_MODES, paperFaces } from '../../utils/wallPapers'
import { prepareWallPhoto } from '../../utils/wallPhotoFile'

// "Add photo", in the 3D view's wall popup: choose a photo, then say how it goes on the wall: as a framed picture (it hangs on the wall), as a wallpaper
// (stretched over the whole face) or as a pattern (repeated like tiles over the whole face). A wallpaper or pattern goes on the side picked in "Paint which
// side" (one wallpaper for each face), and the faces that have one are listed here, each with a way to change it or take it off.
//   kind      'boundary' (a room's own wall) or 'interior' (a wall drawn inside a room)
//   face      the side picked above: 'inside', 'outside', 'front', 'back' or 'both'
//   faces     the wall's two sides, [{ key, label }] (not 'both'): the words they are called by
//   papers    the wallpaper on each side, { [key]: { src, mode, size } | undefined }
//   pictures  the framed pictures already hanging on the wall
//   onFrame(src)   onPaper(faceKeys, paper) -> { ok, reason }   onChangePaper(faceKeys, patch)   onRemovePaper(faceKeys)
//   onUpdatePicture(id, patch)   onRemovePicture(id)
//   readPhoto(file) -> a data URL (the photo shrunk; a seam for testing)
const TITLE = { fontSize: 12, fontWeight: 700 }
const SMALL = { fontSize: 11, lineHeight: 1.4 }

// a hidden file input behind a button
function PhotoButton({ label, ariaLabel, onFile, style, disabled }) {
  const input = useRef(null)
  return (
    <>
      <button type="button" className="pixel-btn" disabled={disabled} onClick={() => input.current?.click()} style={style}>
        {label}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label={ariaLabel ?? label}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = '' // so choosing the same file again still fires onChange
          if (file) onFile(file)
        }}
        style={{ display: 'none' }}
      />
    </>
  )
}

// one framed picture already hanging on the wall
function FrameRow({ item, onUpdate, onRemove, color, unit }) {
  const field = { color, unit, min: 0.1, width: 40 }
  return (
    <ItemCard color={color}>
      <div style={flexRow}>
        <img src={item.src} alt="" style={{ width: 28, height: 28, objectFit: 'cover', borderRadius: radius.sm, border: `1px solid ${color.border}`, flexShrink: 0 }} />
        <DimensionField {...field} caption="W" name="Width" valueMeters={item.width} onCommit={(meters) => onUpdate(item.id, { width: meters })} />
        <DimensionField {...field} caption="H" name="Height" valueMeters={item.height} onCommit={(meters) => onUpdate(item.id, { height: meters })} />
        <RemoveItemButton label="Remove picture" onClick={() => onRemove(item.id)} color={color} />
      </div>
      <div style={flexRow}>
        <DimensionField {...field} caption="Off floor" min={0} width={48} valueMeters={item.bottom} onCommit={(meters) => onUpdate(item.id, { bottom: meters })} />
        <span style={{ color: color.muted, fontSize: 10 }}>{unit}</span>
      </div>
      <OffsetSlider item={item} onUpdate={onUpdate} color={color} />
    </ItemCard>
  )
}

export default function WallPhotos({ color, unit, kind, face, faces, papers, pictures, onFrame, onPaper, onChangePaper, onRemovePaper, onUpdatePicture, onRemovePicture, readPhoto = prepareWallPhoto }) {
  const touch = useIsTouchScreen()
  const [photo, setPhoto] = useState(null) // a photo just chosen, waiting to be told how it goes on the wall (a data URL)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const tap = touch ? { minHeight: 44 } : {}
  const covered = paperFaces(kind, face)
  const nameOf = (key) => faces.find((f) => f.key === key)?.label ?? key
  // (as a person says it in a sentence: "the inside", "the top side")
  const side = (key) => (kind === 'boundary' ? nameOf(key).toLowerCase() : `${nameOf(key).toLowerCase()} side`)
  const coveredText = `the ${covered.map(side).join(' and ')}`
  const papered = covered.filter((key) => papers[key])
  const elsewhere = faces.filter((f) => !covered.includes(f.key) && papers[f.key])

  const read = async (file, then) => {
    setProblem('')
    setBusy(true)
    try {
      then(await readPhoto(file))
    } catch (error) {
      setProblem(error?.message || 'That file could not be read as a photo.')
    } finally {
      setBusy(false)
    }
  }

  const choose = (how) => {
    if (how === 'frame') {
      onFrame(photo)
      setPhoto(null)
      return
    }
    const result = onPaper(covered, { src: photo, mode: how, size: DEFAULT_PAPER_SIZE })
    if (result.ok) setPhoto(null)
    else setProblem(result.reason === 'limit' ? `A plan can hold up to ${MAX_WALL_PAPERS} wallpapers (one for each side of a wall). Take one off first.` : 'That could not be put on the wall.')
  }

  const way = (key, title, text, how) => (
    <button key={key} type="button" className="pixel-btn" onClick={() => choose(how)} style={{ ...choiceButtonStyle(color, false, '6px 8px'), ...tap, display: 'flex', flexDirection: 'column', gap: 1, textAlign: 'left', color: color.text }}>
      <span style={{ fontSize: 12, fontWeight: 700 }}>{title}</span>
      <span style={{ ...SMALL, color: color.muted, fontWeight: 400 }}>{text}</span>
    </button>
  )

  return (
    <div>
      <div style={{ ...TITLE, color: color.text, marginBottom: 6 }}>Add photo</div>
      {!photo && (
        <div style={{ display: 'flex', marginBottom: 8 }}>
          <PhotoButton label={busy ? 'Reading…' : '+ Choose photo'} ariaLabel="Choose a photo" onFile={(file) => read(file, setPhoto)} disabled={busy} style={{ ...smallSolidButtonStyle(color), ...tap, flex: 1 }} />
        </div>
      )}

      {problem && (
        <div role="alert" style={{ ...SMALL, color: color.danger, marginBottom: 8 }}>
          {problem}
        </div>
      )}

      {photo && (
        <div role="group" aria-label="How the photo goes on the wall" style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 8 }}>
          <div style={flexRow}>
            <img src={photo} alt="The photo you chose" style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: radius.sm, border: `1px solid ${color.border}`, flexShrink: 0 }} />
            <span style={{ ...TITLE, color: color.text }}>How should it go on the wall?</span>
          </div>
          {way('frame', 'Photo frame', 'Hangs on the wall in a frame, which you can move and resize', 'frame')}
          {way('fill', 'Wallpaper', 'Stretched to fill the whole wall', 'fill')}
          {way('tile', 'Pattern', 'Repeated like tiles to fill the whole wall', 'tile')}
          <div style={{ ...SMALL, color: color.muted }}>
            A wallpaper or pattern goes on {coveredText}. Change that under Paint which side.{papered.length > 0 ? ' It takes the place of the wallpaper there now.' : ''}
          </div>
          <button type="button" className="pixel-btn" onClick={() => { setPhoto(null); setProblem('') }} style={{ ...choiceButtonStyle(color, false, '5px 8px'), ...tap }}>
            Cancel
          </button>
        </div>
      )}

      {!photo && papered.length === 0 && (
        <div style={{ ...SMALL, color: color.muted, marginBottom: 8 }}>No wallpaper on {coveredText} yet. Choose a photo to put it on the wall as a frame, a wallpaper or a pattern.</div>
      )}

      {papered.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 8 }}>
          {papered.map((key) => {
            const paper = papers[key]
            const label = PAPER_MODES.find((m) => m.key === paper.mode)?.label
            return (
              <div key={key} role="group" aria-label={`Wallpaper on the ${side(key)}`}>
                <ItemCard color={color}>
                  <div style={flexRow}>
                    <img src={paper.src} alt="" style={{ width: 28, height: 28, objectFit: 'cover', borderRadius: radius.sm, border: `1px solid ${color.border}`, flexShrink: 0 }} />
                    <span style={{ color: color.text, fontWeight: 700 }}>
                      {nameOf(key)}: {label}
                    </span>
                  </div>
                  <div role="radiogroup" aria-label={`${nameOf(key)} wallpaper style`} style={{ display: 'flex', gap: 4 }}>
                    {PAPER_MODES.map((m) => (
                      <button key={m.key} type="button" role="radio" aria-checked={paper.mode === m.key} className="pixel-btn" onClick={() => onChangePaper([key], { mode: m.key })} style={{ flex: 1, ...choiceButtonStyle(color, paper.mode === m.key, '5px 0'), ...tap }}>
                        {m.label}
                      </button>
                    ))}
                  </div>
                  {paper.mode === 'tile' && (
                    <div style={flexRow}>
                      <DimensionField color={color} unit={unit} caption="Pattern size" name={`${nameOf(key)} pattern size`} min={MIN_PAPER_SIZE} max={MAX_PAPER_SIZE} width={56} minHeight={touch ? 44 : undefined} valueMeters={paper.size} onCommit={(meters) => onChangePaper([key], { size: meters })} />
                      <span style={{ color: color.muted, fontSize: 10 }}>{unit} wide</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    <PhotoButton label="Change photo" ariaLabel={`Change the ${nameOf(key)} photo`} onFile={(file) => read(file, (src) => onChangePaper([key], { src }))} disabled={busy} style={{ ...choiceButtonStyle(color, false, '5px 8px'), ...tap }} />
                    <button type="button" className="pixel-btn" onClick={() => onRemovePaper([key])} style={{ ...choiceButtonStyle(color, false, '5px 8px'), ...tap, color: color.danger, borderColor: color.danger }}>
                      Remove wallpaper
                    </button>
                  </div>
                </ItemCard>
              </div>
            )
          })}
          <div style={{ ...SMALL, color: color.muted }}>The paint colour is still there under a wallpaper: painting this side does not take the wallpaper off, and taking it off shows the paint.</div>
        </div>
      )}

      {elsewhere.map((f) => (
        <div key={f.key} style={{ ...SMALL, color: color.muted, marginBottom: 4 }}>
          The {side(f.key)} has a {PAPER_MODES.find((m) => m.key === papers[f.key].mode)?.label.toLowerCase()} too: choose {f.label} above to change it.
        </div>
      ))}

      {pictures.length > 0 && (
        <>
          <div style={{ ...TITLE, color: color.text, margin: '4px 0 6px' }}>Photo frames on this wall</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {pictures.map((pic) => (
              <FrameRow key={pic.id} item={pic} onUpdate={onUpdatePicture} onRemove={onRemovePicture} color={color} unit={unit} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
