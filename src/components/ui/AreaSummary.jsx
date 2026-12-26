import { useMemo, useState } from 'react'
import { radius } from '../../theme'
import { levelCount, levelName, roomsOnLevel } from '../../constants/levels'
import { areaText, houseAreas } from '../../utils/areas'
import { plotSummary } from '../../utils/plot'

const visuallyHidden = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }

// The floor area of the plan: carpet and built-up, for each floor and for the whole home, with how each is worked out
// and the carpet of each room on the floor being edited. With a plot set, it also says how much land the house covers and how much open space
// is left outside it. The sums are in utils/areas.js and utils/plot.js.
export default function AreaSummary({ rooms, activeLevel, unit, color, sectionHeader, plot = null }) {
  const [open, setOpen] = useState(false)
  const areas = useMemo(() => houseAreas(rooms), [rooms])
  const land = useMemo(() => plotSummary(rooms, plot, unit, areas), [rooms, plot, unit, areas])
  if (rooms.length === 0) return null

  const several = levelCount(rooms) > 1
  const rows = [
    ...(several ? areas.floors.map((floor) => ({ key: `floor-${floor.level}`, label: levelName(floor.level), carpet: floor.carpet, builtUp: floor.builtUp })) : []),
    { key: 'home', label: 'Whole home', carpet: areas.carpet, builtUp: areas.builtUp, strong: true },
  ]
  const floor = areas.floors[Math.min(activeLevel, areas.floors.length - 1)]
  const cell = { padding: '5px 0', textAlign: 'right', fontSize: 12, whiteSpace: 'nowrap' }
  const note = { fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 8px' }

  return (
    <div style={{ marginTop: 20 }}>
      <div style={{ ...sectionHeader, marginBottom: 6 }}>Area</div>
      <table style={{ width: '100%', borderCollapse: 'collapse', color: color.text }}>
        <thead>
          <tr>
            <th scope="col" style={{ ...cell, textAlign: 'left', color: color.muted, fontWeight: 600 }}><span style={visuallyHidden}>Floor</span></th>
            <th scope="col" style={{ ...cell, color: color.muted, fontWeight: 600 }}>Carpet</th>
            <th scope="col" style={{ ...cell, color: color.muted, fontWeight: 600 }}>Built-up</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} style={{ borderTop: `1px solid ${color.border}` }}>
              <th scope="row" style={{ ...cell, textAlign: 'left', fontWeight: row.strong ? 700 : 500 }}>{row.label}</th>
              <td style={{ ...cell, fontWeight: row.strong ? 700 : 400 }}>{areaText(row.carpet, unit)}</td>
              <td style={{ ...cell, fontWeight: row.strong ? 700 : 400 }}>{areaText(row.builtUp, unit)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {land && (
        <table aria-label="Plot" style={{ width: '100%', borderCollapse: 'collapse', color: color.text, marginTop: 8 }}>
          <tbody>
            {land.rows.map((row) => (
              <tr key={row.key} style={{ borderTop: `1px solid ${color.border}` }}>
                <th scope="row" style={{ ...cell, textAlign: 'left', fontWeight: row.key === 'open' ? 700 : 500, whiteSpace: 'normal' }}>
                  {row.label}
                  {row.note && <span style={{ display: 'block', fontWeight: 400, fontSize: 11, color: color.muted }}>{row.note}</span>}
                </th>
                <td style={{ ...cell, fontWeight: row.key === 'open' ? 700 : 400 }}>{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <button
        className="pixel-btn"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        style={{ minHeight: 44, width: '100%', padding: '0 4px', marginTop: 4, background: 'transparent', border: 'none', color: color.brand, fontSize: 12, fontWeight: 700, textAlign: 'left', cursor: 'pointer', borderRadius: radius.sm }}
      >
        {open ? '▾ Hide how these are worked out' : '▸ How these are worked out'}
      </button>

      {open && (
        <div>
          <p style={note}>
            <strong style={{ color: color.text }}>Carpet area</strong> is the floor you can walk on: each room inside its walls, without the walls themselves (the outside walls and any partition walls drawn inside a room).
          </p>
          <p style={note}>
            <strong style={{ color: color.text }}>Built-up area</strong> is the carpet area plus all the walls, out to the outer face of the outside walls.
          </p>
          <p style={note}>
            <strong style={{ color: color.text }}>Rooms added up</strong> is each room's width × depth as drawn, from the middle of one wall to the middle of the next, for all floors: {areaText(areas.roomsTotal, unit)}.
          </p>
          {land && (
            <>
              <p style={note}>
                <strong style={{ color: color.text }}>Plot area</strong> is the size of the land you marked.
              </p>
              <p style={note}>
                <strong style={{ color: color.text }}>Built-up on the ground floor</strong> is what the ground floor covers (its built-up area). Upper floors stand on top of it, so they use no more land. Rooms are measured to the middle of their walls, so a house drawn right up to the plot's edge counts as inside it.
              </p>
              <p style={note}>
                <strong style={{ color: color.text }}>Open space outside</strong> is the plot less that: the land left over for parking, a garden or a path.
                {land.warnings.length > 0 ? ' Part of the house is outside the plot, so only the part that is inside is taken off.' : ''}
              </p>
            </>
          )}
          <p style={note}>
            Doors and windows are not taken out of the walls, and open areas (no walls) count in full. This measures the drawing; it is not a legal figure, so check it with your architect before quoting it.
          </p>

          <div style={{ ...sectionHeader, margin: '12px 0 4px' }}>Carpet area by room{several ? ` — ${levelName(activeLevel)}` : ''}</div>
          <table style={{ width: '100%', borderCollapse: 'collapse', color: color.text }}>
            <tbody>
              {(floor?.rooms ?? []).map((room) => (
                <tr key={room.id} style={{ borderTop: `1px solid ${color.border}` }}>
                  <th scope="row" style={{ ...cell, textAlign: 'left', fontWeight: 400, whiteSpace: 'normal' }}>{room.name}</th>
                  <td style={cell}>{areaText(room.carpet, unit)}</td>
                </tr>
              ))}
              {roomsOnLevel(rooms, activeLevel).length === 0 && (
                <tr><td style={{ ...cell, textAlign: 'left', color: color.muted }}>No rooms on this floor yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
