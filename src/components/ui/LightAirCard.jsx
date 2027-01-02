import { useMemo, useState } from 'react'
import Modal from './Modal'
import SetNorthPrompt from './SetNorthPrompt'
import useHouseStore from '../../store/useHouseStore'
import { radius } from '../../theme'
import { levelCount, levelName } from '../../constants/levels'
import { joinWords } from '../../utils/compass'
import { lightAndAir } from '../../utils/daylight'
import { northText } from '../../utils/planKey'
import { solidButtonStyle } from './uiStyles'

// "2 windows on outside walls, facing north and west"
function windowsLine(entry, north) {
  if (entry.windowCount === 0) return 'No window on an outside wall'
  const count = entry.windowCount === 1 ? '1 window on an outside wall' : `${entry.windowCount} windows on outside walls`
  if (north === null) return count
  return `${count}, facing ${joinWords(entry.faces)}`
}

// The hints, room by room. They are worked out from the plan when the dialog opens and each time the plan or north changes; none of it is
// kept with the plan.
function LightAirDialog({ color, onClose }) {
  const rooms = useHouseStore((s) => s.rooms)
  const north = useHouseStore((s) => s.north)
  const result = useMemo(() => lightAndAir(rooms, north), [rooms, north])
  const several = levelCount(rooms) > 1
  const floors = [...new Set(result.rooms.map((entry) => entry.level))].sort((a, b) => a - b)
  const note = { fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 10px' }

  return (
    <Modal title="Light and air" onClose={onClose} color={color} width={520}>
      <p style={note}>Rules of thumb, not building rules.</p>
      {north === null ? (
        <SetNorthPrompt color={color} />
      ) : (
        <p style={{ ...note, color: color.text }}>North: {northText(north)}.</p>
      )}

      {result.rooms.length === 0 ? (
        <p style={{ fontSize: 13, color: color.text, lineHeight: 1.5, margin: '0 0 12px' }}>No rooms yet.</p>
      ) : (
        floors.map((level) => (
          <section key={level} aria-label={several ? levelName(level) : 'Rooms'} style={{ margin: '0 0 12px' }}>
            {several && <h3 style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: color.muted, margin: '0 0 6px' }}>{levelName(level)}</h3>}
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {result.rooms
                .filter((entry) => entry.level === level)
                .map((entry) => (
                  <li key={entry.room.id} style={{ padding: '8px 0', borderTop: `1px solid ${color.border}` }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: color.text }}>{entry.room.name}</div>
                    <div style={{ fontSize: 12, color: color.muted, lineHeight: 1.4 }}>
                      {windowsLine(entry, north)}
                      {entry.windowCount > 0 && entry.use !== 'bathroom' && ` · windows are about ${Math.floor(entry.share * 100 + 1e-9)}% of the floor`}
                    </div>
                    {entry.hints.length === 0 ? (
                      <div style={{ fontSize: 12, color: color.muted, lineHeight: 1.4, marginTop: 2 }}>Nothing to point out.</div>
                    ) : (
                      <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                        {entry.hints.map((hint) => (
                          <li key={hint.code} style={{ fontSize: 13, color: color.text, lineHeight: 1.5, margin: '2px 0' }}>
                            {hint.text}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
            </ul>
          </section>
        ))
      )}

      {result.notSure.length > 0 && (
        <p style={note}>Left out, as the name does not say what the room is for: {result.notSure.join(', ')}.</p>
      )}

      {/* the button stays in reach however short the screen is: the list scrolls under it */}
      <div style={{ position: 'sticky', bottom: -20, margin: '0 -20px -20px', padding: '10px 20px', background: color.bg, borderTop: `1px solid ${color.border}`, display: 'flex', justifyContent: 'flex-end' }}>
        <button className="pixel-btn" onClick={onClose} style={{ ...solidButtonStyle(color), minHeight: 44, padding: '0 18px', borderRadius: radius.sm }}>
          Done
        </button>
      </div>
    </Modal>
  )
}

// The sidebar's section for light and air: a button for the hints (they are not worked out until it is pressed, so dragging a room is not
// slowed by it). What they are for, and the rules of thumb they use, are in the Help (panel-light-air-rules).
// `bare`: the side panel puts this in a folding part of its own, so there is no heading and no space above.
export default function LightAirCard({ color, sectionHeader, bare = false }) {
  const hasRooms = useHouseStore((s) => s.rooms.length > 0)
  const [open, setOpen] = useState(false)
  return (
    <div data-roomy style={bare ? undefined : { marginTop: 20 }}>
      {!bare && <div style={{ ...sectionHeader, marginBottom: 6 }}>Light and air</div>}
      <button
        className="pixel-btn"
        onClick={() => setOpen(true)}
        disabled={!hasRooms}
        style={{ minHeight: 44, width: '100%', padding: '0 12px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.surface, color: color.text, fontSize: 12, fontWeight: 700, cursor: hasRooms ? 'pointer' : 'default', textAlign: 'left', opacity: hasRooms ? 1 : 0.5 }}
      >
        Light and air hints
      </button>
      {open && <LightAirDialog color={color} onClose={() => setOpen(false)} />}
    </div>
  )
}
