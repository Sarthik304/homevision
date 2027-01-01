// The Help topics: short answers to "how do I…", written in plain words from what the app does now. Everything is searched
// on this device (see utils/helpSearch.js): there is no network and no AI behind it.
//   id       a name that stays the same for ever
//   group    the heading it is listed under when nothing is typed in the search (set from the heading it follows in LISTED)
//   title    the question, as someone would ask it
//   answer   the reply: a few short sentences
//   words    other words someone might type for the same thing (the title and the answer are searched too)
//   actions  buttons that do the first step for the person: keys of HELP_ACTIONS in utils/helpActions.js (only ones that
//            just open something and change nothing)
import { MOVED_TOPICS } from './helpMoved'
import { DISCLAIMER } from './disclaimer'

// the topics, each under the group heading (a string) before it
const LISTED = [
  'About HomeVision',
  {
    id: 'about',
    title: 'What is HomeVision?',
    answer: 'A home planner. You draw a floor plan in 2D, put in doors, windows, stairs and furniture, and then look at the same house in 3D or walk through it. Your plan is kept on this device; a free account keeps it online and lets you share it.',
    words: ['what', 'about', 'purpose', 'who', 'for', 'home planner', 'floor plan', 'app', 'free', 'account'],
  },
  {
    id: 'about-sketch',
    title: 'Is it a construction drawing? How far can I trust the numbers?',
    answer: DISCLAIMER + ' The areas, costs, quantities and notes on light, air, Vastu and structure are rough guides to help you plan: they are not a quote, a price or advice from an engineer or an architect.',
    words: ['accurate', 'accuracy', 'legal', 'disclaimer', 'architect', 'engineer', 'estimate', 'trust', 'build', 'approved', 'drawing', 'sketch'],
  },
  'Getting started',
  {
    id: 'start-new',
    title: 'How do I start a new plan?',
    answer: 'Press Start over in the top bar (in the ⋯ menu on a phone). Choose a blank plan, the sample home, or a ready-made 1, 2, 3 or 4 BHK home. It asks before it replaces what is on screen, and your saved designs are never touched.',
    words: ['new', 'blank', 'empty', 'restart', 'reset', 'fresh', 'again', 'template', 'sample', 'bhk', 'clear'],
    actions: ['start-over'],
  },
  {
    id: 'add-room',
    title: 'How do I add a room?',
    answer: 'In the side panel pick a shape (rectangle, L-shaped or four-sided), then press + Add room. The new room appears where you are looking on the plan at a usual size, and it is selected so you can drag it or change its size straight away.',
    words: ['create', 'new room', 'bedroom', 'kitchen', 'bathroom', 'toilet', 'hall', 'shape', 'l-shaped', 'quad', 'open area'],
  },
  {
    id: 'move-resize',
    title: 'How do I move, resize, turn or lock a room?',
    answer: 'Drag a room to move it, and drag the handles on its edges to resize it. The round handle turns it in 45° clicks; the side panel has boxes for an exact size, position and angle. Rooms click flush against their neighbours as you drag. Press Lock this room in the side panel to stop a room moving, and Unlock this room to free it.',
    words: ['drag', 'bigger', 'smaller', 'larger', 'size', 'rotate', 'spin', 'position', 'snap', 'padlock', 'fix', 'freeze', 'dimension', 'change'],
  },
  {
    id: 'pick-several',
    title: 'How do I pick several rooms at once?',
    answer: 'Double-click (on a phone, double-tap) empty space to pick every room on the floor. Or double-click and drag a box over just some of them. On a computer Shift-click adds one more room. Then drag any of the picked rooms to move them all together.',
    words: ['select', 'multiple', 'group', 'many', 'all', 'together', 'box', 'shift', 'every'],
  },
  {
    id: 'delete-undo',
    title: 'How do I delete something, or undo a mistake?',
    answer: 'Pick the room, wall or piece of furniture and press Backspace or Delete; it asks you to confirm. To step back, use the ↶ button in the top bar, or Ctrl/Cmd + Z. ↷ or Ctrl/Cmd + Shift + Z steps forward again. The last 100 steps are kept, and a whole drag counts as one step.',
    words: ['remove', 'erase', 'redo', 'mistake', 'wrong', 'oops', 'revert', 'back', 'trash', 'backspace'],
  },
  {
    id: 'zoom-pan',
    title: 'How do I zoom and move around the plan?',
    answer: 'On a computer, scroll to zoom and drag empty space to move the plan. On a phone, pinch to zoom and drag empty space with one finger. The Reset view button above the zoom buttons brings the whole house back into view.',
    words: ['pan', 'scroll', 'pinch', 'lost', 'zoom in', 'zoom out', 'far', 'close', 'reset view', 'scale', 'navigate', 'scroll'],
  },
  {
    id: 'units',
    title: 'How do I change between feet and metres?',
    answer: 'Press the units button in the top bar (it shows the one in use, such as Feet) and choose Meters, Yards, Feet or Inches. Sizes are kept in metres underneath, so the plan itself does not change.',
    words: ['meters', 'metres', 'feet', 'ft', 'inches', 'yards', 'convert', 'measurement', 'unit', 'centimetres', 'cm'],
  },

  'The plan',
  {
    id: 'names-measurements',
    title: 'How do I show room names, measurements or a grid?',
    answer: 'The buttons above the zoom controls: Aa shows or hides each room\'s name and size, and ↔ writes the house\'s width and depth and the length of each wall of the rooms you picked. The # button turns on a grid that rooms click onto as you drag them.',
    words: ['label', 'labels', 'dimensions', 'size', 'length', 'width', 'depth', 'text', 'names', 'hide', 'show', 'snap', 'grid', 'measure', 'ruler'],
  },
  {
    id: 'north',
    title: 'How do I say which way north points?',
    answer: 'The card at the top-left of the plan has a scale bar and a compass. Open the compass and choose Up, Right, Down or Left, or any angle. The light and air hints and the optional Vastu checks need it.',
    words: ['compass', 'direction', 'orientation', 'facing', 'east', 'west', 'south', 'sun', 'vastu'],
  },
  {
    id: 'area',
    title: 'How do I see the floor area?',
    answer: 'The Area card in the side panel shows the carpet area (the floor you can walk on, inside the walls) and the built-up area (carpet plus the walls) for each floor and for the whole home, in the unit you chose. It is an estimate from the plan, not a measured figure.',
    words: ['square feet', 'sqft', 'sq ft', 'square metres', 'carpet', 'built-up', 'built up', 'size of house', 'total', 'how big', 'footage'],
  },
  {
    id: 'light-air',
    title: 'How do I check light, air or Vastu?',
    answer: 'The Light and air card in the side panel goes through the rooms and says which have a small window, a window on one side only, or no outside window. Set north first so it can say which way each window faces. The Vastu (optional) card below it holds the Vastu checks, which stay off until you ask for them.',
    words: ['ventilation', 'sunlight', 'windows', 'daylight', 'airflow', 'cross', 'dark room', 'vaastu', 'facing'],
  },
  {
    id: 'join-split',
    title: 'How do I join two rooms, or split one?',
    answer: 'Pick the room and open Join or split in the side panel. Join a neighbour makes it and a room that shares a wall into one room. Split in two puts a new wall across a room. It tells you plainly when a join or split is not possible.',
    words: ['merge', 'combine', 'divide', 'cut', 'wall between', 'knock down', 'one room', 'two rooms'],
  },
  {
    id: 'copy-flip',
    title: 'How do I copy a room or a flat, or flip it like a mirror?',
    answer: 'Open Copy and flip in the side panel and choose what to work on: the rooms you picked, this floor or the whole plan. Flip left-right or Flip top-bottom mirrors them about their middle (the whole plan takes its plot and north arrow with it). Make copies puts 1 to 20 copies beside them, each the same way round or a mirror image of the one before, the way flats sit along a corridor, or copies them onto another floor. One undo takes each back. Right-click a room for the quick versions. An L-shaped room flips and mirrors like any other: its corner ends up on the other side, and the app draws it turned a quarter, so its width and height trade places in the room\'s settings.',
    words: ['duplicate', 'clone', 'repeat', 'mirror', 'reverse', 'opposite', 'apartment', 'flat', 'building', 'block', 'floor plan', 'side by side', 'row', 'copies', 'paste', 'symmetric', 'handed', 'flip'],
  },
  {
    id: 'plot',
    title: 'How do I mark my plot of land?',
    answer: 'The Plot card in the side panel: press Add a plot, then set its width and depth. It is drawn as a dashed green line with its size on the plan, and as a patch of ground in 3D. You can move it and put the house in the middle of it, or remove it.',
    words: ['land', 'site', 'boundary', 'compound', 'garden', 'lot', 'property', 'yard'],
  },

  'Doors, windows, furniture and floors',
  {
    id: 'doors-windows',
    title: 'How do I add a door or window?',
    answer: 'Pick the room, open Doors and windows in the side panel, choose the kind (a main door, bedroom door, open doorway, a window, a sliding window…), choose the wall, and press + Add. To slide one along its wall, click the wall on the plan and drag the round handle on the door or window. Tick Opens the other way to swing a door out of the room.',
    words: ['doorway', 'opening', 'entrance', 'main door', 'gate', 'sliding', 'french', 'sill', 'swing', 'wall', 'width', 'move door', 'flip'],
  },
  {
    id: 'furniture',
    title: 'How do I add furniture?',
    answer: 'Pick a room and press Add furniture in the side panel. Choose a room (Living room, Bedroom, Kitchen…) to see its pieces with a small picture of each, or type a name in the search box (sofa, almirah, AC, mandir) to find a piece in any room. Press the piece to add it; the list then folds away. The room the piece is going into is at the top, marked This room. Drag the piece into place, drag a corner to resize, or double-click (double-tap) it to type its exact size. For your own piece, choose Custom item and type a name and size: it goes in as a box so you can see whether it fits. In 3D, double-click the floor and press Furniture there.',
    words: ['sofa', 'bed', 'table', 'chair', 'wardrobe', 'almirah', 'ac', 'fan', 'custom', 'fridge', 'tv', 'decor', 'item', 'place', 'people', 'car', 'tree', 'room', 'rooms', 'picture', 'preview', 'menu', 'list', 'this room'],
  },
  {
    id: 'add-floor',
    title: 'How do I add a second floor?',
    answer: 'In the side panel under Floors press + Add a floor above. The new floor starts as the outline of the one below, with the floor underneath shown as a faint dashed guide. Switch between floors from the same place. In 3D all the floors are stacked.',
    words: ['storey', 'story', 'level', 'upstairs', 'first floor', 'ground floor', 'duplex', 'multi', 'basement', 'upper'],
  },
  {
    id: 'natural-look',
    title: 'What is the Natural look, and how do I turn it off?',
    answer: 'Natural look adds slight variation, dirt and wear to the 3D view so surfaces look less flat: gentle patches on walls, scuffs at the foot, a few streaks under windows, a lawn with several greens, and trees where no two are alike. It only changes how things look in 3D and in saved pictures, never your plan. Turn it off in Sun & lights to see the exact paint colours.',
    words: ['natural', 'realistic', 'dirt', 'wear', 'weathered', 'texture', 'variation', 'flat', 'exact colour', 'exact color', 'plain'],
  },
  {
    id: 'stairs',
    title: 'How do I add stairs?',
    answer: 'Pick a room and open Stairs in the side panel, then press + Add stairs. Choose a shape (straight, L-shaped, U-shaped, either of those with fanned winder steps round the turn instead of a flat landing, or a spiral), which way it climbs and how wide it is, and drag it on the plan to where you want it. It stays with its room. For a stair outside the house, pick a side of the room and press + Add stairs outside: it stands against that wall and climbs toward it, so the floor above needs a way in at the top of it: an entrance in that wall, or an open area (terrace) there. Each stair can also be made of wood, concrete, stone or steel, with thin bars, glass, a solid wall or no railing, and solid or open (see-through) steps: you see this in 3D.',
    words: ['staircase', 'steps', 'spiral', 'winder', 'winders', 'wedge steps', 'climb', 'upstairs', 'go up', 'landing', 'outdoor stairs', 'external stairs', 'railing', 'handrail', 'glass', 'concrete', 'open stairs', 'terrace'],
  },
  {
    id: 'colours',
    title: 'How do I change the colour of walls and floors, or put a photo on a wall?',
    answer: 'Pick a room and open Colours and textures in the side panel: wall colour, floor colour, the floor finish (plain, wood, tiles, carpet, stone, concrete, flagstone, gravel or lawn; the last four also work on an open area used as a patio or garden) and the outside wall colour. Under Wall finish you can also pick Lap siding, Weathered plaster, Roughcast or Bare concrete. They are drawn patterns that show only in the 3D view, and the colour you pick tints them, so choose the colour first and the finish after. The Paint finish row above them (Matt, Satin, Glossy, Metallic, Velvet, Sand, Orange peel, Stipple) changes how the paint itself looks, and keeps the colour. In 3D, double-click a wall to change the colour of just that wall: it goes on the side you clicked (Inside, Outside, or Both is a button away), and the other side stays as it was. For a photo, double-click the wall in 3D, press + Choose photo under Add photo and pick the picture; it then asks how it should go on: as a Photo frame (it hangs in a frame you can move and resize), as a Wallpaper (stretched over the whole wall) or as a Pattern (repeated like tiles, as big as you set). A wallpaper or pattern goes on the side chosen under Paint which side, the paint colour stays under it, and Remove wallpaper takes it off.',
    words: ['paint', 'colour', 'color', 'tiles', 'wood', 'carpet', 'finish', 'wall colour', 'texture', 'material', 'outside', 'photo', 'wallpaper', 'pattern', 'photo frame', 'frame', 'stretch', 'repeat', 'fill the wall', 'upload'],
  },

  'The 3D view',
  {
    id: 'see-3d',
    title: 'How do I see my plan in 3D?',
    answer: 'Press 3D in the top bar. Drag to turn the view, scroll or pinch to zoom, and right-click and drag to move it. Press 2D to go back to the plan. The same rooms, doors, windows and furniture are there.',
    words: ['three d', '3d view', 'model', 'render', 'rotate', 'orbit', 'look', 'view', 'switch'],
    actions: ['view-3d'],
  },
  {
    id: 'views',
    title: 'How do I look from the top, the front or a corner?',
    answer: 'In 3D press Views at the top right: Corner, Top, Front, Side, or Look at the room you picked. The camera glides there. Save angle keeps the view you have under a name, so you can come back to it.',
    words: ['angle', 'camera', 'top view', 'front', 'side', 'above', 'bird', 'save view', 'viewpoint', 'perspective'],
    actions: ['view-3d'],
  },
  {
    id: 'walk',
    title: 'How do I walk through the house?',
    answer: 'In 3D press Walk through. Tap or click the floor to walk there, drag to look around, and use W A S D or the arrow keys to walk (Shift to run). Press Space to jump, and you can stand on furniture: hop onto a sofa, a bed or a table. On a phone use the on-screen joystick and the Jump button. Press E at a door to open or shut it. To change something while you walk, double-click (or double-tap) a wall, door, window or picture to open the wall panel, the floor to put furniture there, or a piece of furniture to resize it.',
    words: ['first person', 'tour', 'inside', 'roam', 'explore', 'virtual', 'joystick', 'wasd', 'stand', 'eye', 'jump', 'hop', 'space'],
    actions: ['view-3d'],
  },
  {
    id: 'cutaway',
    title: 'How do I see inside the house from above?',
    answer: 'In 3D, slide Walls to the left to lower every wall so the whole inside shows, like a dollhouse. With several floors, Show picks how many floors are drawn and Spread lifts them apart. Roof puts a flat roof or a terrace over the top.',
    words: ['dollhouse', 'cutaway', 'cut away', 'walls down', 'roof', 'terrace', 'floors', 'see inside', 'hide walls', 'transparent', 'spread'],
    actions: ['view-3d'],
  },
  {
    id: 'lighting',
    title: 'How do I change the light, or use dark mode?',
    answer: 'Press Lighting in the top bar. Choose neutral, warm or cold light for the 3D view and the walkthrough, or turn Dark mode on for the whole app.',
    words: ['night', 'dark', 'theme', 'warm', 'cold', 'bright', 'colour of light', 'color of light', 'lamp', 'mode'],
  },

  'Saving and sharing',
  {
    id: 'save',
    title: 'How do I save my plan?',
    answer: 'Your plan is kept in this browser as you work, so a refresh does not lose it. To keep it in your account and open it on other devices, press Save in the top bar and sign in or create a free account. Your saved designs are under My designs.',
    words: ['keep', 'store', 'account', 'sign in', 'login', 'log in', 'sign up', 'register', 'cloud', 'my designs', 'lost', 'autosave', 'backup', 'browser'],
    actions: ['sign-in'],
  },
  {
    id: 'share',
    title: 'How do I share my plan, or send it to someone?',
    answer: 'Press Share. It makes a link that holds your plan, with no account needed: copy it, send it by WhatsApp or email, or use More… on a phone. Whoever opens it can look around in 2D and 3D but cannot change yours. To send just one room or one floor, open Share just one room or floor in the same box.',
    words: ['sharing', 'link', 'whatsapp', 'email', 'family', 'friend', 'show', 'someone', 'publish', 'copy link', 'qr', 'single room', 'one room', 'part'],
    actions: ['share'],
  },
  {
    id: 'files',
    title: 'How do I download my plan as a file, a drawing or a shopping list?',
    answer: 'Press Share. There you can download the plan as a file (open it again later from Open design), a drawing (SVG), a file for CAD programs such as AutoCAD (DXF), and a shopping list and quantities as a spreadsheet.',
    words: ['export', 'download', 'pdf', 'dxf', 'cad', 'autocad', 'svg', 'json', 'csv', 'excel', 'spreadsheet', 'png', 'picture', 'image', 'quantities', 'bill'],
    actions: ['share'],
  },
  {
    id: 'open-sent',
    title: 'How do I open a plan someone sent me?',
    answer: 'Open the link in your browser, or press Open design and paste it. A plan file you saved opens from the same place with Open a plan file. What you open is a copy: changes you make do not reach the person who sent it.',
    words: ['received', 'link', 'paste', 'import', 'file', 'upload', 'load', 'open', 'shared'],
    actions: ['open-design'],
  },
  {
    id: 'print-architect',
    title: 'How do I print the plan, or give it to an architect?',
    answer: 'The ⎙ button above the zoom controls opens a printable sheet of the plan with its sizes; use your browser\'s print window to print it or save it as a PDF. For an architect, the For your architect card has Write the brief, and Share has a plan pack: pages with your brief, each floor, a 3D picture, the rooms and areas, and a checklist for measuring on site.',
    words: ['send', 'give', 'hand', 'pdf', 'paper', 'brief', 'architect', 'engineer', 'contractor', 'builder', 'checklist', 'pack', 'drawing', 'print out'],
  },
  {
    id: 'offline-install',
    title: 'Can I use HomeVision with no internet, or install it as an app?',
    answer: 'After one visit it opens with no connection, and your plan is kept on the device. Saving to your account waits until you are back online. To install it: where your browser offers it, press Install the app (at the bottom of this Help window, or in the ⋯ menu). On an iPhone tap the Share button in Safari, then Add to Home Screen.',
    words: ['offline', 'internet', 'connection', 'wifi', 'install', 'app', 'home screen', 'phone', 'iphone', 'android', 'pwa', 'travel', 'site visit'],
  },
  {
    id: 'shortcuts',
    title: 'What keyboard shortcuts are there?',
    answer: 'Arrow keys nudge a picked room or piece of furniture (Shift for a bigger step), Tab picks the next room, Ctrl/Cmd + D duplicates, Ctrl/Cmd + Z undoes, Backspace deletes, and ? shows the whole list. The list opens from the keyboard button over the plan too.',
    words: ['keys', 'keyboard', 'hotkey', 'shortcut', 'press', 'nudge', 'arrow', 'duplicate', 'copy'],
    actions: ['shortcuts'],
  },
]

const isHeading = (item) => typeof item === 'string'

const LISTED_TOPICS = LISTED.flatMap((item, i) =>
  isHeading(item) ? [] : [{ id: item.id, group: LISTED.slice(0, i).filter(isHeading).pop(), ...item }]
)

// the headings in the order they were first met: the ones above, then any new one a moved topic brings (see helpMoved/)
export const HELP_GROUPS = [...new Set([...LISTED.filter(isHeading), ...MOVED_TOPICS.map((t) => t.group)])]

// each group's topics together, the ones that were here first leading
export const HELP_TOPICS = HELP_GROUPS.flatMap((group) => [...LISTED_TOPICS, ...MOVED_TOPICS].filter((t) => t.group === group))
