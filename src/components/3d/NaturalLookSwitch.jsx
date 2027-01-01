import useNaturalLookStore from '../../store/useNaturalLookStore'

// The "Natural look" switch, in the Sun & lights panel over the 3D view: on to begin with, remembered in this browser (store/useNaturalLookStore.js),
// and only ever a way of looking, so it is not saved with the plan. `onKept(false)` is told when the browser would not keep the choice.
export default function NaturalLookSwitch({ color, onKept }) {
  const on = useNaturalLookStore((s) => s.on)
  return (
    <div data-natural-look>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, cursor: 'pointer', minHeight: 28, color: color.text }}>
        <input
          type="checkbox"
          role="switch"
          checked={on}
          onChange={(event) => {
            const kept = useNaturalLookStore.getState().setNaturalLook(event.target.checked)
            onKept?.(kept)
          }}
          style={{ accentColor: color.brand, width: 16, height: 16, margin: 0 }}
        />
        Natural look
      </label>
    </div>
  )
}
