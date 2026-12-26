import useHouseStore from '../../store/useHouseStore'
import useGridStore from '../../store/useGridStore'
import useShortcutsHelp from '../../store/useShortcutsHelp'
import useHelpStore from '../../store/useHelpStore'
import Modal from '../ui/Modal'
import { gridStepMetres } from '../../utils/snapGrid'
import { nudgeSteps, stepWords } from '../../utils/nudge'
import { radius } from '../../theme'

// the shortcuts of the 2D plan, in plain words. Opens from the ? key or the keyboard button over the plan.
function Keys({ keys, color }) {
  return (
    <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
      {keys.map((key, i) =>
        key === 'or' ? (
          <span key={i} style={{ color: color.muted, fontSize: 11 }}>
            or
          </span>
        ) : (
          <kbd
            key={i}
            style={{ fontFamily: 'inherit', fontSize: 11, fontWeight: 700, padding: '2px 6px', borderRadius: radius.sm, border: `1px solid ${color.border}`, borderBottomWidth: 2, background: color.surface, color: color.text, whiteSpace: 'nowrap' }}
          >
            {key}
          </kbd>
        )
      )}
    </span>
  )
}

function Section({ title, rows, color }) {
  return (
    <section style={{ marginBottom: 14 }}>
      <h3 style={{ margin: '0 0 6px', fontSize: 12, fontWeight: 700, color: color.muted, textTransform: 'uppercase', letterSpacing: 0.4 }}>{title}</h3>
      <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {rows.map(([keys, what]) => (
          <li key={what} style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, fontSize: 13, color: color.text }}>
            <span style={{ flex: 1 }}>{what}</span>
            <Keys keys={keys} color={color} />
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function ShortcutsHelp({ color }) {
  const open = useShortcutsHelp((s) => s.open)
  const unit = useHouseStore((s) => s.unit)
  const gridOn = useGridStore((s) => s.on)
  const gridStep = useGridStore((s) => s.step)
  if (!open) return null
  const { small, big } = nudgeSteps(unit, gridOn ? gridStepMetres(unit, gridStep) : null)

  return (
    <Modal title="Keyboard shortcuts" onClose={useShortcutsHelp.getState().hide} color={color} width={460}>
      <Section
        title="Move the room or furniture that is selected"
        color={color}
        rows={[
          [['←', '↑', '↓', '→'], `Move it ${stepWords(small, unit)}${gridOn ? ' (one grid step)' : ''}`],
          [['Shift', '+', 'arrow'], `Move it further: ${stepWords(big, unit)}`],
        ]}
      />
      <p style={{ margin: '-6px 0 14px', fontSize: 12, color: color.muted, lineHeight: 1.45 }}>
        {gridOn ? 'With the grid on, a room moves from one grid line to the next.' : 'Hold a key down to keep moving; letting go ends the move, so one Undo puts it all back.'} A locked room says so and stays put.
      </p>
      <Section
        title="Pick things"
        color={color}
        rows={[
          [['Tab', 'or', 'Shift', '+', 'Tab'], 'Select the next room, or the one before (click the plan first)'],
          [['Esc'], 'Let go of the selection'],
          [['Shift', '+', 'click'], 'Add a room to the selection'],
        ]}
      />
      <Section
        title="Change things"
        color={color}
        rows={[
          [['Enter', 'or', 'Menu key'], 'Open the actions menu for what is selected (a right-click does too)'],
          [['Ctrl/Cmd', '+', 'D'], 'Duplicate it'],
          [['Backspace', 'or', 'Delete'], 'Delete it (it asks first)'],
          [['Ctrl/Cmd', '+', 'Z'], 'Undo'],
          [['Ctrl/Cmd', '+', 'Shift', '+', 'Z'], 'Redo'],
        ]}
      />
      <Section
        title="In a box"
        color={color}
        rows={[
          [['Enter'], 'Set what you typed'],
          [['Tab'], 'Set it and go to the next box'],
          [['Esc'], 'Put back what was there'],
          [['↑', '↓'], 'Change a position by a step'],
        ]}
      />
      <Section title="Help" color={color} rows={[[['?'], 'Show or hide this list']]} />
      <button
        className="pixel-btn"
        onClick={() => {
          useShortcutsHelp.getState().hide()
          useHelpStore.getState().show()
        }}
        style={{ minHeight: 44, width: '100%', padding: '0 12px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.brand, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
      >
        Search the help: how do I…?
      </button>
    </Modal>
  )
}
