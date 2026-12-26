import { useState } from 'react'
import { radius } from '../../theme'
import useHouseStore from '../../store/useHouseStore'
import useToastStore from '../../store/useToastStore'
import { houseExtent } from '../../utils/dimensionLines'
import {
  MAX_PLOT_SIDE,
  MIN_PLOT_SIDE,
  PLOT_TOLERANCE,
  centrePlotOnHouse,
  clampPlotSide,
  outsideMessages,
  plotArea,
  plotGaps,
  plotLengthText,
  plotSizeText,
  roomsOutsidePlot,
  suggestPlot,
} from '../../utils/plot'
import { areaText } from '../../utils/areas'
import { choiceButtonStyle, textInputStyle } from './uiStyles'
import DimensionInput from './DimensionInput'

const UNIT_NAME = { m: 'metres', yd: 'yards', ft: 'feet', in: 'inches' }

// The Plot card: the land the house stands on. With none marked, it explains what a plot is for and offers one (a size to type, put
// round the house); with one, the size and where it sits next to the house can be changed, and it says in plain words when a room
// sticks out past its edge. The plot is drawn on the plan and in 3D, and the Area card gives the open space left outside the house.
// `onChange` takes the new plot (see utils/plot.js) or null to take it away.
export default function PlotCard({ rooms, plot, unit, color, sectionHeader, onChange }) {
  const suggestion = suggestPlot(rooms, unit)
  const [asking, setAsking] = useState(false) // the form for a first plot is open
  const [draft, setDraft] = useState({ width: null, height: null }) // what is typed into the form for a plot not yet made: metres, null = the suggestion
  const field = textInputStyle(color)
  const note = { fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 8px' }
  const label = { fontSize: 11, color: color.muted, display: 'block', marginBottom: 4 }
  const button = { ...choiceButtonStyle(color, false, '8px 12px'), borderRadius: radius.sm, width: '100%' }
  const say = (message) => useToastStore.getState().show(message)

  const house = houseExtent(rooms)

  const addPlot = () => {
    const centre = house ? { x: (house.left + house.right) / 2, y: (house.top + house.bottom) / 2 } : useHouseStore.getState().viewCenter // (an empty plan: where the view is)
    const width = clampPlotSide(draft.width ?? suggestion.width)
    const height = clampPlotSide(draft.height ?? suggestion.height)
    const made = { x: centre.x - width / 2, y: centre.y - height / 2, width, height }
    onChange(made)
    setDraft({ width: null, height: null })
    setAsking(false)
    say(`Plot added: ${plotSizeText(made, unit)}${house ? ', with your house in the middle of it' : ''}.`)
  }

  if (!plot) {
    return (
      <div data-roomy style={{ marginTop: 20 }}>
        <div style={{ ...sectionHeader, marginBottom: 6 }}>Plot</div>
        <p style={note}>
          Mark the land your house stands on. Its edge shows as a dashed line on the plan and in 3D, and the Area card then tells you how much
          open land is left over for parking or a garden.
        </p>
        {!asking ? (
          <button className="pixel-btn" aria-expanded={false} onClick={() => setAsking(true)} style={button}>
            Add a plot
          </button>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
              <label>
                <span style={label}>Plot width ({unit})</span>
                <DimensionInput label={`Plot width in ${UNIT_NAME[unit]}`} valueMeters={draft.width ?? suggestion.width} unit={unit} min={MIN_PLOT_SIDE} max={MAX_PLOT_SIDE} onCommit={(m) => setDraft((d) => ({ ...d, width: m }))} style={field} />
              </label>
              <label>
                <span style={label}>Plot depth ({unit})</span>
                <DimensionInput label={`Plot depth in ${UNIT_NAME[unit]}`} valueMeters={draft.height ?? suggestion.height} unit={unit} min={MIN_PLOT_SIDE} max={MAX_PLOT_SIDE} onCommit={(m) => setDraft((d) => ({ ...d, height: m }))} style={field} />
              </label>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button className="pixel-btn" onClick={addPlot} style={{ ...button, borderColor: color.brand, color: color.brand, fontWeight: 700 }}>
                Add the plot
              </button>
              <button className="pixel-btn" onClick={() => setAsking(false)} style={button}>
                Cancel
              </button>
            </div>
            <p style={{ ...note, marginTop: 6 }}>{house ? 'It goes round your house, with the house in the middle. You can move it afterwards.' : 'It goes in the middle of the view.'}</p>
          </>
        )}
      </div>
    )
  }

  const gaps = plotGaps(plot, rooms)
  const warnings = outsideMessages(roomsOutsidePlot(rooms, plot), rooms, unit)
  const spaceText = (gap) => (gap < -PLOT_TOLERANCE ? `none, the house is ${plotLengthText(-gap, unit)} over the edge` : plotLengthText(gap, unit))
  const moveBy = (key, metres) => onChange({ ...plot, [key]: metres })
  return (
    <div data-roomy style={{ marginTop: 20 }}>
      <div style={{ ...sectionHeader, marginBottom: 6 }}>Plot</div>
      <p style={note}>
        {plotSizeText(plot, unit)}, {areaText(plotArea(plot), unit)}. Shown as a dashed line on the plan and in 3D.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
        <label>
          <span style={label}>Plot width ({unit})</span>
          <DimensionInput label={`Plot width in ${UNIT_NAME[unit]}`} valueMeters={plot.width} unit={unit} min={MIN_PLOT_SIDE} max={MAX_PLOT_SIDE} onCommit={(m) => moveBy('width', clampPlotSide(m))} style={field} />
        </label>
        <label>
          <span style={label}>Plot depth ({unit})</span>
          <DimensionInput label={`Plot depth in ${UNIT_NAME[unit]}`} valueMeters={plot.height} unit={unit} min={MIN_PLOT_SIDE} max={MAX_PLOT_SIDE} onCommit={(m) => moveBy('height', clampPlotSide(m))} style={field} />
        </label>
      </div>

      {gaps && (
        <>
          <div style={{ ...label, marginBottom: 4 }}>Where the plot sits: space between the house and the plot's edge</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 6 }}>
            <label>
              <span style={label}>To the left ({unit})</span>
              <DimensionInput label={`Space to the left of the house in ${UNIT_NAME[unit]}`} valueMeters={gaps.left} unit={unit} min={-MAX_PLOT_SIDE} max={MAX_PLOT_SIDE} onCommit={(m) => moveBy('x', house.left - m)} style={field} />
            </label>
            <label>
              <span style={label}>Above ({unit})</span>
              <DimensionInput label={`Space above the house in ${UNIT_NAME[unit]}`} valueMeters={gaps.top} unit={unit} min={-MAX_PLOT_SIDE} max={MAX_PLOT_SIDE} onCommit={(m) => moveBy('y', house.top - m)} style={field} />
            </label>
          </div>
          <p data-plot-gaps style={{ ...note, margin: '0 0 8px' }}>
            To the right: {spaceText(gaps.right)}. Below: {spaceText(gaps.bottom)}.
          </p>
        </>
      )}

      <div aria-live="polite">
        {warnings.map((warning) => (
          <p key={warning} role="status" style={{ ...note, color: color.danger, fontWeight: 600 }}>
            {warning}
          </p>
        ))}
        {warnings.length > 0 && <p style={note}>Move the plot (the spaces above) or make it bigger, or move the room back inside.</p>}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {house && (
          <button className="pixel-btn" onClick={() => onChange(centrePlotOnHouse(plot, rooms))} style={button}>
            Put the house in the middle of the plot
          </button>
        )}
        <button
          className="pixel-btn"
          onClick={() => {
            onChange(null)
            say('Plot removed.')
          }}
          style={button}
        >
          Remove the plot
        </button>
      </div>
    </div>
  )
}
