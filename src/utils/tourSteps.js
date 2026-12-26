import { SCALE, PADDING } from '../constants/floorPlan'
import { getRoomAABB } from './roomGeometry'
import { levelOf } from '../constants/levels'

// The steps of the first-run tour, in plain words, for the screen the person has. `target` says what each one points at:
//   'house'      the drawn rooms of the floor on show (the whole plan)
//   'room'       one room of it, to show it can be dragged
//   'empty-plot' the "Your plot is empty" card (a blank plot has no rooms to point at; this step's title must not repeat the card's, the end-to-end test finds that card by its text)
//   [selectors]  controls of the page (the ones found are pointed at together)
// `order` is where the card likes to sit; see utils/tourPlacement.js.
//   touch      the main pointer is a finger (wording: tap, pinch)
//   phone      a phone or small tablet: the room panel is behind the round ⚙ button, not down the side
//   collapsed  the top bar has folded its buttons into the ⋯ menu (Share is in there)
//   hasRooms   the plan has at least one room
export function tourSteps({ touch, phone, collapsed, hasRooms }) {
  const steps = []
  if (hasRooms) {
    steps.push({
      id: 'plan',
      title: 'This is your plan',
      body: `Every box is a room, seen from above. ${touch ? 'Pinch to zoom, and drag empty space to move around.' : 'Scroll to zoom, and drag empty space to move around.'}`,
      target: 'house',
      needsPlan: true,
    })
    steps.push({
      id: 'room',
      title: 'Move and resize a room',
      body: `Drag a room to move it. ${touch ? 'Tap' : 'Click'} a room first and handles appear on its edges: drag one to resize it.`,
      target: 'room',
      needsPlan: true,
    })
  } else {
    steps.push({
      id: 'plan',
      title: 'Start with a room',
      body: 'Pick one of the rooms in the box to put it on your plot, then drag it into place. You can add more any time.',
      target: 'empty-plot',
      needsPlan: true,
    })
  }
  steps.push(
    phone
      ? {
          id: 'add-room',
          title: 'Room options',
          body: 'Tap the ⚙ button to open the room options. Add a room there, or rename and resize the room you picked.',
          target: ['[aria-label="Open room properties"]'],
          needsPlan: true,
        }
      : {
          id: 'add-room',
          title: 'Add a room',
          body: 'Add room puts a new room on this floor. Drag it into place, then name it and set its size in this panel.',
          target: ['[data-tour="add-room"]'],
          needsPlan: true,
        },
    {
      id: 'views',
      title: 'See it in 3D',
      body: 'Switch between the flat plan and a 3D view of your home. In 3D you can walk through the rooms too.',
      target: ['[data-tour="view-switch"]'],
    },
    {
      id: 'save-share',
      title: 'Save and share',
      body: collapsed
        ? 'Save keeps your plan in a free account. Share is in the ⋯ menu: it sends your plan to anyone as a link.'
        : 'Save keeps your plan in a free account. Share sends it to anyone as a link: they need no account.',
      target: collapsed ? ['[data-tour="save"]', '[aria-label="More options"]'] : ['[data-tour="save"]', '[data-tour="share"]'],
    }
  )
  return steps
}

// the room on show to point at: the one of middling size (a very big or very small one is a poor example), or null for none
export function pickTourRoom(rooms, level = 0) {
  const here = rooms.filter((room) => levelOf(room) === level && getRoomAABB(room))
  if (here.length === 0) return null
  const bySize = [...here].sort((a, b) => a.width * a.height - b.width * b.height)
  return bySize[Math.floor(bySize.length / 2)]
}

// where rooms are on the screen, as { left, top, width, height }: `view` is the plan's pan and zoom ({ x, y, scale }) and `origin`
// where the plan's box starts on the page. Null for rooms with no usable box.
export function roomsScreenRect(rooms, view, origin) {
  const boxes = rooms.map(getRoomAABB).filter(Boolean)
  if (boxes.length === 0) return null
  const left = Math.min(...boxes.map((b) => b.x))
  const top = Math.min(...boxes.map((b) => b.y))
  const rightEdge = Math.max(...boxes.map((b) => b.x + b.width))
  const bottomEdge = Math.max(...boxes.map((b) => b.y + b.height))
  const toScreen = (metres, offset, start) => (metres * SCALE + PADDING) * view.scale + offset + start
  return {
    left: toScreen(left, view.x, origin.left),
    top: toScreen(top, view.y, origin.top),
    width: (rightEdge - left) * SCALE * view.scale,
    height: (bottomEdge - top) * SCALE * view.scale,
  }
}
