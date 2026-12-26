import { memo } from 'react'
import { Group, Line, Shape } from 'react-konva'
import { SCALE, PADDING } from '../../constants/floorPlan'
import { gridLines, gridSpacing } from '../../utils/snapGrid'

// What the plan shows only while it is being edited: the grid, and the lines that say what a room being dragged has lined up with.
// Both are named 'editing-aid', so the SVG drawing leaves them out (see konvaToSvg), and 'snap-aid', so the saved picture and the
// printed sheet hide them (see renderPlanPicture). Neither takes a click or a touch: they are never in the way of a drag.
export const SNAP_AID = 'snap-aid'
const NAME = `editing-aid ${SNAP_AID}`
const MINOR_STRENGTH = 0.11
const MAJOR_STRENGTH = 0.26

// draws the grid for the part of the plan that is on the screen right now. It reads the pan and zoom from the stage each time
// it draws, so the lines keep up with a pan or a pinch without this being drawn again from React, and it strokes every line
// with one path, however many there are.
function drawGrid(context, shape, { unit, step, stroke }) {
  const stage = shape.getStage()
  if (!stage) return
  const zoom = stage.scaleX()
  const { minor, major } = gridSpacing(unit, step, SCALE * zoom)
  const left = (-stage.x() / zoom - PADDING) / SCALE // (the plan on the screen, in metres)
  const top = (-stage.y() / zoom - PADDING) / SCALE
  const right = left + stage.width() / zoom / SCALE
  const bottom = top + stage.height() / zoom / SCALE
  const [pixelLeft, pixelTop, pixelRight, pixelBottom] = [left, top, right, bottom].map((metres) => metres * SCALE + PADDING)
  const opacity = shape.getAbsoluteOpacity()

  context.setAttr('strokeStyle', stroke)
  context.setAttr('lineWidth', 1 / zoom) // (a hairline on the screen at any zoom)
  ;[[minor, MINOR_STRENGTH], [major, MAJOR_STRENGTH]].forEach(([spacing, strength]) => {
    context.setAttr('globalAlpha', opacity * strength)
    context.beginPath()
    gridLines(left, right, spacing).forEach((x) => {
      context.moveTo(x * SCALE + PADDING, pixelTop)
      context.lineTo(x * SCALE + PADDING, pixelBottom)
    })
    gridLines(top, bottom, spacing).forEach((y) => {
      context.moveTo(pixelLeft, y * SCALE + PADDING)
      context.lineTo(pixelRight, y * SCALE + PADDING)
    })
    context.stroke()
  })
}

// the grid over the plan: faint lines, with stronger ones every few. `step` is the snap step in metres.
export const GridLines = memo(function GridLines({ unit, step, color }) {
  return (
    <Group name={NAME} listening={false}>
      <Shape listening={false} perfectDrawEnabled={false} sceneFunc={(context, shape) => drawGrid(context, shape, { unit, step, stroke: color.text })} />
    </Group>
  )
})

// the lines for what a dragged room has lined up with: [{ axis, at, from, to }] in metres (see findGuides)
export const GuideLines = memo(function GuideLines({ guides, color }) {
  if (guides.length === 0) return null
  const pixel = (metres) => metres * SCALE + PADDING
  const overshoot = 6 // pixels past the rooms at each end, so a line can be seen to carry on past the edge it is about
  return (
    <Group name={NAME} listening={false}>
      {guides.map(({ axis, at, from, to }) => (
        <Line
          key={`${axis}-${at}`}
          points={axis === 'x' ? [pixel(at), pixel(from) - overshoot, pixel(at), pixel(to) + overshoot] : [pixel(from) - overshoot, pixel(at), pixel(to) + overshoot, pixel(at)]}
          stroke={color.danger}
          strokeWidth={1.5}
          strokeScaleEnabled={false}
          listening={false}
          dash={[5, 3]}
        />
      ))}
    </Group>
  )
})
