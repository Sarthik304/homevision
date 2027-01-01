// Help topics moved out of the 2D plan and the 3D view (hints, panels of the 3D controls, the walkthrough): the long notes that used to sit there.
// Each is { id, group, title, answer, words? }: see the top of ../helpTopics.js.
export const VIEW_TOPICS = [
  // ---- the 2D plan
  {
    id: 'view-wall-length',
    group: 'The plan',
    title: 'How do I type an exact wall length, or move an interior wall?',
    answer: 'On a computer, click any wall (an outside one or one inside) to pick it, then double-click it to type an exact length: its far end moves to match. An interior wall can also be dragged to move it, or you can drag the round handles on its ends to turn or stretch it. With a wall picked, drag the round handle on one of its doors or windows to slide it along the wall.',
    words: ['wall length', 'exact length', 'measure', 'stretch', 'lengthen', 'shorten', 'rotate wall', 'turn wall', 'interior wall', 'inner wall', 'partition', 'handle', 'slide door', 'slide window', 'move door'],
  },
  {
    id: 'view-snap-guides',
    group: 'The plan',
    title: 'What are the dashed pink lines, and how does the grid work?',
    answer: 'While you drag a room, dashed pink lines show what it lines up with. The # button (or the G key) turns on a grid: rooms click onto its lines as you drag them. With the grid on, Snap to sets how fine the steps are: inches on a plan in feet, yards or inches, and centimetres on a plan in metres.',
    words: ['snap', 'guide', 'guides', 'line up', 'align', 'aligned', 'pink', 'dashed', 'grid', 'step', 'inches', 'centimetres', 'cm'],
  },
  {
    id: 'view-arrow-keys',
    group: 'The plan',
    title: 'How far do the arrow keys move a room, and what about a locked room?',
    answer: 'The arrow keys move the room or piece of furniture you picked, and Shift takes a larger step. Hold a key down to keep moving; letting go ends the move, so one Undo puts it all back. With the grid on, a room moves from one grid line to the next. A locked room says so and stays put.',
    words: ['nudge', 'arrow', 'arrows', 'keyboard', 'step', 'small move', 'lock', 'locked', 'grid', 'undo', 'hold'],
  },
  {
    id: 'view-phone-panel',
    group: 'The plan',
    title: 'Where are a room\'s options on a phone?',
    answer: 'Tap a room to pick it, then tap the round ⚙ button at the bottom right of the plan for its options. On a computer the options are in the side panel.',
    words: ['phone', 'mobile', 'gear', 'cog', 'settings', 'side panel', 'sidebar', 'options', 'edit', 'tap', 'touch'],
  },

  // ---- the 3D view
  {
    id: 'view-sun',
    group: 'The 3D view',
    title: 'How do I move the sun and its shadows?',
    answer: 'In 3D press Sun & lights at the top right. Pick Morning (8 am), Noon or Evening (5 pm), or slide Time anywhere from 6 am to 6 pm; Usual goes back to the light the 3D view starts with. The sun follows your north: set it with the compass at the top left of the 2D plan, or the top of the plan stands in for north and the direction is only a guess. It is a simple guide: the sun is taken to rise in the east, stand highest in the south at noon and set in the west, whatever the date or place. Shadows are soft; turn Shadows off if the 3D view feels slow. With the roof off the sun shines in from above: switch the roof on (Roof, bottom left) to see it come in through the windows only. Dark mode keeps the light dim: turn it off in the Lighting menu to see the sun at full strength. These are only ways of looking, so nothing here is saved with your plan; the time and Shadows are remembered in this browser.',
    words: ['sun', 'sunlight', 'shadow', 'shadows', 'time of day', 'morning', 'noon', 'evening', 'usual', 'slider', 'north', 'east', 'west', 'south', 'daylight', 'slow', 'lag', 'roof'],
  },
  {
    id: 'view-night-lights',
    group: 'The 3D view',
    title: 'What are Night view and the lights in each room?',
    answer: 'Night view dims the sun and sky so the rooms that have their light on glow; it lasts until you leave the 3D view. Under Lights in each room, tick or untick a room to switch its light, or use All on and All off. A room\'s light shines from its ceiling light, or from the middle of the room, and its colour follows the Lighting menu (Neutral, Warm or Cold). Room lights only show while Night view is on. Which rooms are off is remembered in this browser for each design.',
    words: ['night', 'dark', 'lamp', 'lamps', 'light', 'lights', 'bulb', 'glow', 'switch', 'all on', 'all off', 'ceiling light', 'evening'],
  },
  {
    id: 'view-floors',
    group: 'The 3D view',
    title: 'How do I show one floor, spread the floors apart or lower the walls?',
    answer: 'With more than one floor, Show at the top left picks All floors, or the floors up to one (so you can see into the ones below). Once a floor is picked, Just this floor shows it alone with none of the floors below. Spread lifts the floors apart with each one\'s name beside it, and slide it back to the left to put them together; it needs two or more floors showing. The Walls slider at the bottom left lowers the walls to see into the house from above, like a dollhouse, and all the way to the right puts full-height walls back.',
    words: ['floor', 'floors', 'level', 'levels', 'storey', 'upstairs', 'downstairs', 'spread', 'apart', 'explode', 'just this floor', 'only one floor', 'walls', 'lower', 'dollhouse', 'full height'],
  },
  {
    id: 'view-roof',
    group: 'The 3D view',
    title: 'What do Off, Flat roof and Terrace do, and why did the roof vanish?',
    answer: 'Off means no roof, so you can look into the house from above. Flat roof puts a flat concrete roof with a low edge over the top of the house. Terrace makes the roof a terrace: a tiled floor and a tall wall all round the edge. The roof steps out of the way by itself while the walls are lowered (slide Walls to the right to see it), while only some floors are shown (choose All) and while the floors are spread apart (slide Spread back to Together).',
    words: ['roof', 'terrace', 'flat roof', 'hidden', 'missing', 'gone', 'disappear', 'top', 'parapet', 'cover', 'off'],
  },
  {
    id: 'view-saved-angles',
    group: 'The 3D view',
    title: 'How do I keep a camera angle, and what does the star do?',
    answer: 'Move the 3D view where you like it, type a name if you want one, and press Save angle. You can keep 10 angles for a design; press one in the list to go back to it, and × removes it. Saving under a name you already have moves that angle to where the camera is now. The star picks the angle the plan pack draws its 3D picture from; press it again to go back to the view on screen. Look at the room you picked works once you have clicked a room in the 3D view. Your angles are kept in this browser for each design, never in the plan.',
    words: ['angle', 'angles', 'view', 'views', 'camera', 'viewpoint', 'bookmark', 'star', 'favourite', 'plan pack', 'picture', 'remove', 'look at room'],
  },
  {
    id: 'view-walk-extras',
    group: 'The 3D view',
    title: 'What else can I do while I walk: zoom, map, full screen, run?',
    answer: 'Scroll (or pinch) to zoom. The top left names the room you are in. Press M, or the Map button, to show or hide the map of the floor, and tap or click a room on it to stand there. Press F, or Full screen, to fill the screen where your browser allows it: Esc leaves full screen first, and Esc again (or the Exit button) ends the walk. On a phone, the Run button switches running on and off, the Jump button jumps, and a door button appears when you stand at a door.',
    words: ['zoom', 'map', 'minimap', 'full screen', 'fullscreen', 'run', 'running', 'exit', 'leave', 'escape', 'esc', 'door button', 'room name', 'jump', 'teleport'],
  },
  {
    id: 'view-wall-panel',
    group: 'The 3D view',
    title: 'What do the buttons at the top of the wall panel in 3D do?',
    answer: 'Drag the top bar of the panel to move it out of the way. The eyedropper picks a colour from another wall: press it, then click the wall whose colour you want (Esc cancels). The × closes the panel. When the wall you opened is one of a room\'s outside walls, Thickness sets all of that room\'s walls, not just that one; the plan\'s other walls are in the side panel.',
    words: ['eyedropper', 'pipette', 'sample colour', 'pick colour', 'copy colour', 'thickness', 'wall panel', 'popup', 'move panel', 'drag', 'close'],
  },
  {
    id: 'view-empty-3d',
    group: 'The 3D view',
    title: 'Why does 3D say there is nothing to show?',
    answer: 'The plan has no rooms yet. Press Go to the 2D plan and add a room, and it stands up in 3D.',
    words: ['empty', 'blank', 'nothing', 'no rooms', 'missing', 'black', 'nothing there', 'first room'],
  },
]
