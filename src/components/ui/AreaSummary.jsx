import { useMemo, useState } from 'react'
import { radius } from '../../theme'
import { levelCount, levelName, roomsOnLevel } from '../../constants/levels'
import { areaText, houseAreas } from '../../utils/areas'
import { plotSummary } from '../../utils/plot'

const visuallyHidden = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }

// The floor area of the plan: carpet and built-up, for each floor and for the whole home, and the carpet of each room on the floor being
// edited. With a plot set, it also says how much land the house covers and how much open space is left outside it. How each figure is
// worked out is in the Help (panel-area-sums). The sums are in utils/areas.js and utils/plot.js.
// `bare`: the side panel puts this in a folding part of its own, so there is no heading and no space above.
export default function AreaSummary({ rooms, activeLevel, unit, color, sectionHeader, plot = null, bare = false }) {
  const [open, setOpen] = useState(false)
  const areas = useMemo(() => houseAreas(rooms), [rooms])
  const land = useMemo(() => plotSummary(rooms, plot, unit, areas), [rooms, plot, unit, areas])
  if (rooms.length === 0) return bare ? <p style={{ fontSize: 12, color: color.muted, margin: 0 }}>No rooms yet.</p> : null

  const several = levelCount(rooms) > 1
  const rows = [
    ...(several ? areas.floors.map((floor) => ({ key: `floor-${floor.level}`, label: levelName(floor.level), carpet: floor.carpet, builtUp: floor.builtUp })) : []),
    { key: 'home', label: 'Whole home', carpet: areas.carpet, builtUp: areas.builtUp, strong: true },
  ]
  const floor = areas.floors[Math.min(activeLevel, areas.floors.length - 1)]
  const cell = { padding: '5px 0', textAlign: 'right', fontSize: 12, whiteSpace: 'nowrap' }
  const note = { fontSize: 11, color: color.muted, lineHeight: 1.5, margin: '6px 0 0' }

  return (
    <div style={bare ? undefined : { marginTop: 20 }}>
      {!bare && <div style={{ ...sectionHeader, marginBottom: 6 }}>Area</div>}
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

      {land && land.warnings.length > 0 && <p style={note}>Part of the house is outside the plot: only what is inside is counted.</p>}
      <p style={note}>An estimate from the drawing, not a legal figure.</p>
      <button
        className="pixel-btn"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        style={{ minHeight: 44, width: '100%', padding: '0 4px', marginTop: 4, background: 'transparent', border: 'none', color: color.brand, fontSize: 12, fontWeight: 700, textAlign: 'left', cursor: 'pointer', borderRadius: radius.sm }}
      >
        {open ? '▾ Hide carpet area by room' : '▸ Carpet area by room'}
      </button>

      {open && (
        <div>
          {several && <div style={{ ...sectionHeader, margin: '8px 0 4px' }}>{levelName(activeLevel)}</div>}
          <table aria-label="Carpet area by room" style={{ width: '100%', borderCollapse: 'collapse', color: color.text }}>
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
              <tr style={{ borderTop: `1px solid ${color.border}` }}>
                <th scope="row" style={{ ...cell, textAlign: 'left', fontWeight: 700, whiteSpace: 'normal' }}>Rooms total (all floors)</th>
                <td style={{ ...cell, fontWeight: 700 }}>{areaText(areas.roomsTotal, unit)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
