import { colourDescription } from '../../utils/colourName'

// Words a screen reader adds after a colour swatch's name ("Currently light blue (#8ecae6)", or the name and code someone wrote for it), so the swatch says what colour
// it is showing. Not drawn: the button points at it with aria-describedby.
const visuallyHidden = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }

export default function ColourNote({ id, value, note = null }) {
  return (
    <span id={id} style={visuallyHidden}>
      {colourDescription(value, note)}
    </span>
  )
}
