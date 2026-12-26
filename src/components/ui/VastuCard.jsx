import { useMemo, useState } from 'react'
import SetNorthPrompt from './SetNorthPrompt'
import useHouseStore from '../../store/useHouseStore'
import { radius } from '../../theme'
import { vastuChecks } from '../../utils/vastu'

const BADGE = { matches: 'Matches', differs: 'Differs', none: 'Not checked' }

// the checks, once Vastu has been asked for (worked out from the plan each time; nothing here is saved, printed or exported)
function VastuChecks({ color }) {
  const rooms = useHouseStore((s) => s.rooms)
  const north = useHouseStore((s) => s.north)
  const result = useMemo(() => vastuChecks(rooms, north), [rooms, north])
  const note = { fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 8px' }

  if (result.state === 'needs-north') {
    return <SetNorthPrompt color={color} why="Vastu is about compass directions, so these checks need to know which way north points on your plan." />
  }
  if (result.state === 'empty') return <p style={note}>Add some rooms to the plan first, and the checks appear here.</p>

  // neutral on purpose: a difference is not a fault, so it is not red (and the word is there as well as the style)
  const badge = (state) => ({
    flexShrink: 0,
    fontSize: 11,
    fontWeight: 700,
    padding: '2px 8px',
    borderRadius: radius.pill,
    border: `1px solid ${state === 'matches' ? color.brand : color.border}`,
    background: state === 'matches' ? color.brandTint : color.surface,
    color: state === 'matches' ? color.brand : color.muted,
  })

  return (
    <div>
      <ul style={{ listStyle: 'none', margin: '0 0 8px', padding: 0 }}>
        {result.checks.map((check) => (
          <li key={check.key} style={{ padding: '8px 0', borderTop: `1px solid ${color.border}` }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <strong style={{ fontSize: 13, color: color.text }}>{check.title}</strong>
              <span style={badge(check.state)}>{BADGE[check.state]}</span>
            </div>
            <div style={{ fontSize: 12, color: color.muted, lineHeight: 1.4, margin: '2px 0' }}>Often suggested: {check.wants}</div>
            {check.lines.map((line) => (
              <div key={line} style={{ fontSize: 13, color: color.text, lineHeight: 1.5 }}>
                {line}
              </div>
            ))}
            <div style={{ fontSize: 12, color: color.muted, lineHeight: 1.4, marginTop: 2 }}>{check.why}</div>
          </li>
        ))}
      </ul>
      <p style={note}>
        Where a room is comes from its middle, with the house cut into nine equal parts lined up with north. Nothing on your plan is blocked or changed, and none of this is saved with it, printed or exported.
      </p>
    </div>
  )
}

// The sidebar's optional Vastu section. It starts closed and does nothing until it is turned on (that choice is not kept: it is closed again
// next time). It says what Vastu is here: a traditional guideline, a belief rather than a building rule, on which opinions differ.
export default function VastuCard({ color, sectionHeader }) {
  const [on, setOn] = useState(false)
  return (
    <div data-roomy style={{ marginTop: 20 }}>
      <div style={{ ...sectionHeader, marginBottom: 6 }}>Vastu (optional)</div>
      <div style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 8px' }}>
        Off unless you turn it on. Vastu is a traditional guideline that some families like to follow. It is not a building rule, and opinions differ on it.
      </div>
      <button
        className="pixel-btn"
        aria-expanded={on}
        onClick={() => setOn((value) => !value)}
        style={{ minHeight: 44, width: '100%', padding: '0 12px', borderRadius: radius.sm, border: `1px solid ${on ? color.brand : color.border}`, background: on ? color.brandTint : color.surface, color: on ? color.brand : color.text, fontSize: 12, fontWeight: 700, cursor: 'pointer', textAlign: 'left', marginBottom: on ? 8 : 0 }}
      >
        {on ? 'Hide Vastu checks' : 'Show Vastu checks'}
      </button>
      {on && <VastuChecks color={color} />}
    </div>
  )
}
