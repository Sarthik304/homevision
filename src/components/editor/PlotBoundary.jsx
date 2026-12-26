import { forwardRef } from 'react'
import { Group, Rect, Text } from 'react-konva'
import { SCALE, PADDING } from '../../constants/floorPlan'
import { PLOT_COLORS, plotLabelText } from '../../utils/plot'

// Konva names, for the picture and the drawing saved from the plan:
//   PLOT_BOUNDARY  the dashed line and the faint tint of the land: part of the saved picture and the printed sheet, but the SVG
//                  drawing writes the plot itself (utils/planSvg.js) and so leaves this out
//   PLOT_LABEL     the plot's size written on it, drawn for the screen's zoom: left out of every picture, which paints its own
export const PLOT_BOUNDARY = 'plot-boundary'
export const PLOT_LABEL = 'plot-label'

const TEXT_SIZE = 11
const LABEL_HEIGHT = 18
const CHAR_WIDTH = 6.9 // pixels a character of the 11px bold text takes up (a little over)
const GAP = 13 // pixels from the plot's top line up to the middle of its label

// The plot on the 2D plan: a dashed line round the land with a light tint inside it, and its size written just above the top
// edge (clear of the hint along the bottom of the plan). Both are drawn under the rooms and never take a click or a touch (`listening` is off), so the plot cannot get in the way of
// a room; it shows on every floor. The label's group is handed back (`ref`) so the saved picture can leave it out.
const PlotBoundary = forwardRef(function PlotBoundary({ plot, unit, zoom, color, darkMode }, labelRef) {
  if (!plot) return null
  const colors = darkMode ? PLOT_COLORS.dark : PLOT_COLORS.light
  const x = plot.x * SCALE + PADDING
  const y = plot.y * SCALE + PADDING
  const width = plot.width * SCALE
  const height = plot.height * SCALE
  const text = plotLabelText(plot, unit)
  const labelWidth = text.length * CHAR_WIDTH + 14
  return (
    <>
      <Group name={PLOT_BOUNDARY} listening={false}>
        <Rect x={x} y={y} width={width} height={height} fill={colors.tint} opacity={colors.tintOpacity} />
        <Rect x={x} y={y} width={width} height={height} stroke={colors.line} strokeWidth={2} dash={[10, 6]} />
      </Group>
      <Group ref={labelRef} name={PLOT_LABEL} listening={false} x={x + width / 2} y={y - GAP / zoom} scaleX={1 / zoom} scaleY={1 / zoom}>
        <Rect x={-labelWidth / 2} y={-LABEL_HEIGHT / 2} width={labelWidth} height={LABEL_HEIGHT} fill={color.bg} opacity={0.9} stroke={colors.line} strokeWidth={1} />
        <Text text={text} x={-labelWidth / 2} y={-LABEL_HEIGHT / 2} width={labelWidth} height={LABEL_HEIGHT} align="center" verticalAlign="middle" wrap="none" fontSize={TEXT_SIZE} fontStyle="bold" fill={colors.line} />
      </Group>
    </>
  )
})

export default PlotBoundary
