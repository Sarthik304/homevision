import { useEffect, useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useHouseStore from '../../store/useHouseStore'
import { radius } from '../../theme'
import { makePlanLink } from '../../utils/planLink'
import { downloadPlanFile, planFileName } from '../../utils/planFile'
import { openingsToLeftOutRooms, partChoices, partName, planPart } from '../../utils/planPart'
import { textInputStyle } from '../ui/uiStyles'
import ShareActions from './ShareActions'

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

// Inside the Share sheet: send just a room (or the rooms picked on the plan), or just the floor on screen, as a link or a file,
// for a quick opinion without sending the whole house. It is built from the same rooms as the whole plan (see utils/planPart.js);
// the plot and the brief are left out. Folded away until asked for, so the sheet is as it was.
//   name   what the whole plan is called in the sheet
export default function PartShare({ name, color }) {
  const { rooms, selectedRoomIds, activeLevel, unit, north, cutHeight } = useHouseStore(
    useShallow((s) => ({ rooms: s.rooms, selectedRoomIds: s.selectedRoomIds, activeLevel: s.activeLevel, unit: s.unit, north: s.north, cutHeight: s.cutHeight }))
  )
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState(null) // the key of the part chosen in the list (null: the first one offered)
  const [made, setMade] = useState(null) // { for, result }: the link, made for one part and name
  const [filed, setFiled] = useState(null) // the name of the file just saved

  const choices = useMemo(() => partChoices({ rooms, selectedRoomIds, activeLevel }), [rooms, selectedRoomIds, activeLevel])
  const choice = choices.find((c) => c.key === picked) ?? choices[0] ?? null
  const part = useMemo(() => (choice ? planPart(rooms, choice.roomIds) : []), [rooms, choice])
  const title = choice ? partName(name, choice.name) : ''
  const signature = choice ? `${title}|${choice.roomIds.join(',')}` : ''

  useEffect(() => {
    if (!open || part.length === 0) return undefined
    let stale = false
    // (no plot and no brief: the land belongs to the whole house, and the brief is private)
    makePlanLink({ name: title, rooms: part, north, cutHeight }, `${window.location.origin}${window.location.pathname}`)
      .then((result) => !stale && setMade({ for: signature, result: result ?? { tooBig: true } }))
      .catch(() => !stale && setMade({ for: signature, result: { failed: true } }))
    return () => {
      stale = true
    }
  }, [open, part, title, signature, north, cutHeight])

  const link = made?.for === signature ? made.result : null
  const left = choice ? openingsToLeftOutRooms(rooms, choice.roomIds) : 0
  const note = { fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 12px' }

  const saveFile = () => {
    downloadPlanFile({ name: title, rooms: part, unit, north, cutHeight, plot: null, brief: null })
    setFiled(planFileName(title))
  }

  return (
    <div role="group" aria-label="Share just part of the plan" style={{ margin: '0 0 12px', paddingTop: 12, borderTop: `1px solid ${color.border}` }}>
      <button
        className="pixel-btn"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        style={{ minHeight: 44, width: '100%', padding: '0 12px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.text, fontSize: 13, fontWeight: 700, cursor: 'pointer', textAlign: 'left' }}
      >
        {open ? '▾' : '▸'} Share just one room or floor
      </button>

      {open && (
        <div style={{ marginTop: 12 }}>
          {!choice ? (
            <p style={{ ...note, color: color.text }}>
              Nothing is picked yet. Close this, click a room on the plan (Shift-click to pick several), then open Share again. With more than one floor you can also share just the floor you are looking at.
            </p>
          ) : (
            <>
              <p style={note}>For a quick opinion, without sending the whole house. This is only part of the plan: the other rooms, your plot and your brief are left out.</p>
              {choices.length > 1 && (
                <div style={{ margin: '0 0 12px' }}>
                  <label htmlFor="plan-part-choice" style={{ fontSize: 12, color: color.muted, display: 'block', marginBottom: 6 }}>
                    What to share
                  </label>
                  <select
                    id="plan-part-choice"
                    value={choice.key}
                    onChange={(e) => {
                      setPicked(e.target.value)
                      setFiled(null)
                    }}
                    style={{ ...textInputStyle(color), minHeight: 44 }}
                  >
                    {choices.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <p style={{ ...note, color: color.text }}>
                This shares {choice.what} ({plural(part.length, 'room', 'rooms')}).
                {left > 0 ? ` ${plural(left, 'door or window', 'doors and windows')} into rooms that are left out stay as plain openings in the wall.` : ''}
              </p>

              {link?.url && (
                <>
                  <ShareActions link={link.url} name={title} color={color} label="Link for just this part" />
                  {link.withoutPictures && <p style={note}>The pictures on the walls are left out: they would make the link too long to send.</p>}
                </>
              )}
              {link?.tooBig && <p style={{ ...note, color: color.danger }}>This part is too big to fit in a link. Download it as a file below and send that instead.</p>}
              {link?.failed && <p style={{ ...note, color: color.danger }}>Couldn't make the link. Close this and try again.</p>}
              {!link && <p style={{ ...note, minHeight: 40 }}>Making your link…</p>}

              <button
                className="pixel-btn"
                onClick={saveFile}
                style={{ minHeight: 44, width: '100%', padding: '0 12px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.text, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
              >
                Download just this part as a file
              </button>
              {filed && (
                <p role="status" style={{ ...note, margin: '8px 0 0' }}>
                  Saved as {filed}. It holds only this part of the plan.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
