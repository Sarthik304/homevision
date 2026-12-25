import { ROOM_KINDS, kindSizeText } from '../../constants/roomKinds'
import { radius } from '../../theme'

// What an empty plot says: add a first room, with one tap for the rooms nearly every home has (each already the
// size such a room usually is). Floats over the middle of the plan and goes as soon as there is a room.
export default function EmptyPlanCard({ unit, color, onAdd, onUseSample }) {
  return (
    <div
      className="pixel-shadow"
      role="region"
      aria-label="Start your plan"
      style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: 'min(380px, calc(100% - 32px))',
        maxHeight: 'calc(100% - 24px)',
        overflowY: 'auto',
        boxSizing: 'border-box',
        background: color.bg,
        border: `1.5px solid ${color.text}`,
        borderRadius: radius.md,
        '--pixel-shadow-color': color.text,
        padding: '16px 18px',
        zIndex: 14,
      }}
    >
      <div style={{ fontSize: 15, fontWeight: 700, color: color.text, marginBottom: 6 }}>Your plot is empty</div>
      <p style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 12px' }}>
        Add your first room to begin. You can rename, resize and move it afterwards, and add as many more as you like.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {ROOM_KINDS.map((kind) => (
          <button
            key={kind.key}
            className="pixel-btn"
            onClick={() => onAdd(kind.key)}
            style={{
              minHeight: 56,
              padding: '6px 10px',
              borderRadius: radius.sm,
              border: `1px solid ${color.border}`,
              background: color.surface,
              color: color.text,
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
            }}
          >
            <span style={{ fontSize: 13, fontWeight: 700 }}>+ {kind.name}</span>
            <span style={{ fontSize: 11, color: color.muted }}>{kindSizeText(kind, unit)}</span>
          </button>
        ))}
      </div>
      <button
        className="pixel-btn"
        onClick={onUseSample}
        style={{ minHeight: 44, width: '100%', marginTop: 8, background: 'transparent', border: 'none', color: color.brand, fontSize: 12, fontWeight: 700, cursor: 'pointer', textDecoration: 'underline' }}
      >
        Or look at the sample home instead
      </button>
    </div>
  )
}
