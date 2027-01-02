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
    return <SetNorthPrompt color={color} />
  }
  if (result.state === 'empty') return <p style={note}>No rooms yet.</p>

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
    </div>
  )
}

// The sidebar's optional Vastu section. It starts closed and does nothing until it is turned on (that choice is not kept: it is closed again
// next time). It says in one line that Vastu is a tradition, not a building rule; the rest is in the Help (panel-vastu).
// `bare`: the side panel puts this in a folding part of its own, so there is no heading and no space above.
export default function VastuCard({ color, sectionHeader, bare = false }) {
  const [on, setOn] = useState(false)
  return (
    <div data-roomy style={bare ? undefined : { marginTop: 20 }}>
      {!bare && <div style={{ ...sectionHeader, marginBottom: 6 }}>Vastu (optional)</div>}
      <div style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 8px' }}>A tradition, not a building rule.</div>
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
