import { memo, useEffect, useRef } from 'react'
import { Line } from 'react-konva'
import useHouseStore from '../../store/useHouseStore'
import { SNAP_AID } from './SnapAids'
import { NO_POINTS, hoverAid } from '../../utils/hoverAid'
import { withAlpha } from '../../utils/hoverShapes'

// The soft highlight on whatever the mouse rests on, as a shape on the plan's layer (what moves it is in utils/hoverAid.js).
// Named 'editing-aid' (left out of the SVG drawing) and 'snap-aid' (hidden while the saved picture and the printed sheet are made),
// and listening to nothing, so it can never take a click or a touch from what is under it.
export const HoverAid = memo(function HoverAid({ color }) {
  const line = useRef(null)
  useEffect(() => {
    const node = line.current
    hoverAid.attach(node)
    // anything that changes under the mouse (a drag, a nudge, a click that selects, undo) puts the highlight away: it comes back with the mouse
    const stop = useHouseStore.subscribe((state, before) => {
      if (state.rooms !== before.rooms || state.selectedRoomIds !== before.selectedRoomIds || state.selectedFurnitureId !== before.selectedFurnitureId || state.activeLevel !== before.activeLevel) hoverAid.hide()
    })
    return () => {
      stop()
      hoverAid.detach(node)
    }
  }, [])
  return (
    <Line
      ref={line}
      name={`editing-aid ${SNAP_AID}`}
      points={NO_POINTS}
      closed
      visible={false}
      listening={false}
      fill={withAlpha(color.brand, 0.12)}
      stroke={withAlpha(color.brand, 0.6)}
      strokeWidth={1.5}
      strokeScaleEnabled={false}
      lineJoin="round"
    />
  )
})
