import useNaturalLookStore from '../../store/useNaturalLookStore'

export const NATURAL_LOOK_HELP = 'Adds slight variation, dirt and wear so surfaces look less flat. Turn it off to see exact paint colours.'

// The "Natural look" switch, in the Sun & lights panel over the 3D view: on to begin with, remembered in this browser (store/useNaturalLookStore.js),
// and only ever a way of looking, so it is not saved with the plan. `onKept(false)` is told when the browser would not keep the choice.
export default function NaturalLookSwitch({ color, onKept }) {
  const on = useNaturalLookStore((s) => s.on)
  return (
    <div data-natural-look>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, cursor: 'pointer', minHeight: 28, color: color.text }} title={NATURAL_LOOK_HELP}>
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
      <p style={{ margin: '2px 0 0', fontSize: 11, lineHeight: 1.45, color: color.muted }}>{NATURAL_LOOK_HELP}</p>
    </div>
  )
}
