import { layoutSuggestions } from '../../utils/layoutSuggestions'
import { radius } from '../../theme'

// A few gentle ideas for the selected room, worked out from the plan each time it is drawn (they are not kept with the plan). They are only
// ideas: nothing in the plan is changed by them, and a person who disagrees can ignore them.
export default function SuggestionsCard({ room, unit, color }) {
  const ideas = layoutSuggestions(room, unit)
  return (
    <div role="group" aria-label="Suggestions for this room" data-roomy style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: color.muted, letterSpacing: 0.3 }}>Suggestions</div>
      {ideas.length === 0 ? (
        <div style={{ fontSize: 11, color: color.muted, lineHeight: 1.5 }}>Nothing to suggest for this room right now.</div>
      ) : (
        <>
          <div style={{ fontSize: 11, color: color.muted, lineHeight: 1.5 }}>Ideas to think about, not rules. Nothing is changed unless you change it.</div>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {ideas.map((idea) => (
              <li key={`${idea.code}-${idea.pieceId ?? ''}`} style={{ fontSize: 12, color: color.text, lineHeight: 1.5, background: color.surface, borderRadius: radius.sm, padding: '6px 8px' }}>
                {idea.text}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
