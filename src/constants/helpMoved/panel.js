// Help topics moved out of the side panel (room, walls, colours, furniture, stairs, cards): the long notes that used to sit under its controls.
// Each is { id, group, title, answer, words? }: see the top of ../helpTopics.js.
export const PANEL_TOPICS = [
  // ---- getting started
  {
    id: 'panel-first-steps',
    group: 'Getting started',
    title: 'What can I do once I have a room?',
    answer: 'Click a room to change its name, size, doors, windows and furniture. Drag a room in 2D to move it, or its edge handles to resize it. In 3D, double-click a wall to put in doors, windows or pictures, and double-click the floor to drop in furniture. Select anything and press Backspace to delete it; Ctrl/Cmd + Z undoes, Shift + Z redoes, and D duplicates the selected furniture or room.',
    words: ['nothing to edit', 'click a room', 'edit', 'select', 'panel', 'side panel', 'empty', 'first', 'next', 'drag', 'duplicate', 'undo', 'redo'],
  },

  // ---- the plan
  {
    id: 'panel-lock-room',
    group: 'The plan',
    title: 'What does Lock this room do?',
    answer: 'A locked room will not move, resize or turn when you drag it, so it is not shifted by accident while you work on the rooms around it. Its furniture, doors and windows can still be edited. A padlock shows next to it in the room list; unlock it to move it by typing a position, or to delete it.',
    words: ['lock', 'unlock', 'padlock', 'freeze', 'fix', 'stuck', 'cannot move', 'cannot delete', 'locked'],
  },
  {
    id: 'panel-room-walls',
    group: 'The plan',
    title: 'How do I add or remove one wall of a room, or reshape a four-sided room?',
    answer: 'In the Walls part of the side panel, under This room\'s walls, switch a side on or off to add or remove that wall wherever the floor is present. In the 2D view, double-click a wall to type its exact length. For a four-sided room, drag a corner in the 2D view: inward for a rhombus, kite, trapezoid or parallelogram, or outward past the box for a dart or arrow point. The corner snaps to an edge\'s midpoint or the centre along the way, and when you type a wall\'s length its far corner slides to match. Reset to rectangle puts the room back.',
    words: ['wall', 'walls', 'side', 'toggle', 'remove wall', 'add wall', 'open side', 'quad', 'four-sided', 'four free corners', 'rhombus', 'kite', 'trapezoid', 'parallelogram', 'corner', 'exact length', 'type length', 'reset'],
  },
  {
    id: 'panel-position-boxes',
    group: 'The plan',
    title: 'What do the position boxes mean, and how do I turn a room by an exact angle?',
    answer: 'For a room, Left and Top are where its top-left corner sits on the plan: type a number and press Enter, or use the arrow keys on the plan. For a piece of furniture they are its distance from the room\'s left and top walls, kept inside the room, except that a car or a tree may stand outside, where a number below zero is past its wall. Rotation turns a room by the degrees you type; you can also drag the handle above a selected room in the 2D view, and it clicks into 45° steps.',
    words: ['position', 'left', 'top', 'distance', 'from left wall', 'from top wall', 'coordinates', 'where', 'rotation', 'rotate', 'angle', 'degrees', 'turn', 'spin', 'enter', 'arrow keys', 'outside'],
  },
  {
    id: 'panel-interior-walls',
    group: 'The plan',
    title: 'How do I draw a wall inside a room?',
    answer: 'Press + Add interior wall in the Walls part of the side panel, then drag the wall or its endpoints in the 2D view to position and resize it.',
    words: ['interior', 'partition', 'inside wall', 'divider', 'endpoints', 'resize wall'],
  },
  {
    id: 'panel-no-walls',
    group: 'The plan',
    title: 'What can I do when a room has no wall for a doorway or window?',
    answer: 'A doorway or window needs a wall to sit on. In a room that is open on every side, use Switch on the top wall (or another side) to bring a wall back, or the button for a partial wall inside the room; a doorway or window can go on a partial wall too. The wall height box waits until the room has a wall.',
    words: ['open plan', 'open room', 'no walls', 'no wall', 'partial wall', 'open area', 'switch on', 'dead end', 'wall height'],
  },
  {
    id: 'panel-wall-thickness',
    group: 'The plan',
    title: 'How do I change how thick the walls are?',
    answer: 'The Walls part of the side panel sets, at the top, how thick the outer walls (the ones that face outdoors) and the inner walls (the ones between rooms, and the ones drawn inside a room) are, for every room on every floor. Thicker walls take more floor, so the Area card follows. To change just one room, select it and use Wall thickness lower down in Walls: it sets all the walls of that room. A room that is turned or has four free corners is built with its outer thickness all round.',
    words: ['thick', 'thickness', 'thin', 'outer walls', 'inner walls', 'mixed', 'nine inch', '9 inch', 'brick', 'width of wall', 'wall size', 'every room'],
  },
  {
    id: 'panel-wall-height',
    group: 'The plan',
    title: 'How do I lower a wall, for a half wall or a counter wall?',
    answer: 'In the Walls part of the side panel, pick a wall in Wall height (or click one in the plan or the 3D view), then lower it for a half wall or a counter wall. It is tinted in both views while it is picked. A wall drawn inside the room has its height on its own card.',
    words: ['height', 'lower', 'half wall', 'counter', 'low wall', 'short wall', 'parapet', 'full height', 'tinted', 'pick a wall'],
  },
  {
    id: 'panel-plot',
    group: 'The plan',
    title: 'What is the Plot card for, and how do I move the plot round my house?',
    answer: 'The Plot card marks the land your house stands on. Its edge shows as a dashed line on the plan and in 3D, and the Area card then tells you how much open land is left over for parking or a garden. A new plot goes round your house with the house in the middle (on an empty plan, in the middle of the view), and you can move it afterwards. The boxes for the space to the left and above set where the plot sits; if a room sticks out past its edge, move the plot or enlarge it, or move the room back inside.',
    words: ['plot', 'land', 'site', 'boundary', 'dashed line', 'open land', 'parking', 'garden', 'space between', 'over the edge', 'outside the plot', 'middle of the plot', 'centre'],
  },
  {
    id: 'panel-columns-beams',
    group: 'The plan',
    title: 'What are columns and beams, and how are they placed?',
    answer: 'A column is a post that holds up the floor above. It is drawn on the plan and built in 3D up to the ceiling. A beam is a bar under the ceiling between two points in the room: it is drawn dashed on the plan (it is above you) and built in 3D just under the ceiling. Where a column or beam stands is measured to its middle and kept inside the room, and you can also drag a column on the plan. A beam\'s width is across and its depth is down from the ceiling.',
    words: ['column', 'beam', 'post', 'pillar', 'structure', 'ceiling', 'dashed', 'copy', 'delete', 'round', 'square', 'section', 'starts at', 'ends at'],
  },
  {
    id: 'panel-join-split',
    group: 'The plan',
    title: 'What happens to doors and colours when I join or split rooms?',
    answer: 'Join a neighbour needs a room on the same floor that touches this one; if none does, drag a room so that it sits against this one, then join them. The wall between them, and any doors, windows or pictures on it, go, while furniture stays where it is. The joined room keeps the colours and floor of the room you started from unless you choose the other\'s instead. In Split in two, Down is a wall running down the room (a room on the left and one on the right) and Across a wall running across it (a room above and one below); doors and windows go to the room whose wall they are on, and furniture to the room it stands in.',
    words: ['join', 'split', 'merge', 'divide', 'neighbour', 'touch', 'down', 'across', 'new wall', 'keep colours', 'joined room', 'furniture stays'],
  },
  {
    id: 'panel-set-north',
    group: 'The plan',
    title: 'Why does it ask me to set north first?',
    answer: 'The Light and air hints and the optional Vastu checks need to know which way north points on your plan, so they ask and never guess. Press Up, Right, Down or Left for which way north points; for another angle, use the compass at the top left of the plan (in the 2D view). Once it is set, each room can say which way its windows face and where the sun comes in, and Vastu, which is about compass directions, can run its checks. The other light and air hints work without it.',
    words: ['north', 'set north', 'compass', 'direction', 'which way', 'facing', 'sun', 'vastu', 'orientation', 'angle'],
  },

  // ---- doors, windows, furniture and floors
  {
    id: 'panel-floors',
    group: 'Doors, windows, furniture and floors',
    title: 'How do I add or remove a floor, or line the rooms up?',
    answer: '+ Add a floor above adds one above the top floor, starting from the outline of the floor below. Remove this floor (it shows when there is more than one) takes the floor and everything on it away, and asks first. Tidy up rooms nudges rooms that are a few centimetres off into line, so neighbours sit flush, and says how many it lined up.',
    words: ['floor', 'floors', 'level', 'storey', 'remove floor', 'delete floor', 'upstairs', 'tidy', 'tidy up', 'align', 'line up', 'flush', 'neighbours', 'straighten', 'nudge'],
  },
  {
    id: 'panel-stairs-move',
    group: 'Doors, windows, furniture and floors',
    title: 'How do I move stairs, and where do they lead?',
    answer: 'Drag the stairs in the 2D view to move them, into another room or outside the house, where they settle against the wall. They stay with their room: they move with it, and go if it is removed. Stairs inside the house climb to the floor above, which gets an opening wherever they come up through it; with no floor above they have nowhere to lead. A stair outside climbs to the floor above along the wall, so put a door on that wall upstairs, or an open area (terrace) on that floor, for it to arrive at.',
    words: ['stairs', 'staircase', 'move stairs', 'opening', 'stairwell', 'outside stairs', 'door upstairs', 'terrace', 'floor above', 'hole', 'climb'],
  },
  {
    id: 'panel-furniture-list',
    group: 'Doors, windows, furniture and floors',
    title: 'What are Outside, People for scale and Custom item in the furniture list?',
    answer: 'Lights, fans & AC are for any room, and a piece such as a rug or a curtain is in every room it suits. Outside pieces stand on the ground, beyond the walls. People for scale are figures to judge how big a room or a door is, and the Show people switch hides them on the plan and in 3D. Custom item is for something you already have, like a sofa or a cot: type its name and size to see if it fits, and if it is bigger than the room it still goes in and sticks out of a wall. If a search finds nothing, try a shorter word, like “fan” or “sofa”, or press Show everything to go back to the rooms.',
    words: ['outside', 'lights', 'fans', 'ac', 'rooms', 'car', 'tree', 'people', 'person', 'scale', 'human', 'figure', 'custom', 'own', 'size', 'fits', 'search', 'nothing matches', 'find', 'show everything'],
  },
  {
    id: 'panel-furnish',
    group: 'Doors, windows, furniture and floors',
    title: 'What do Auto-furnish and the set button below it do, and why can I not use Auto-furnish?',
    answer: 'Auto-furnish puts in a set of furniture suited to what the room is for, and the button below it lets you pick any ready-made set by name. The set is placed with its back to a wall, with doors, windows and walkways kept clear; nothing goes in until you press the button, and one Undo takes it all back. If the room already has pieces, the new ones are fitted around them and nothing you placed is moved or taken out. Auto-furnish needs a room named Bedroom, Living Room, Kitchen and so on, and nothing is suggested for a store, passage or utility room; if a set will not fit, try a smaller one from the list, or pick pieces one at a time from the furniture list.',
    words: ['auto furnish', 'autofurnish', 'furnish', 'set', 'sets', 'ready-made', 'bedroom set', 'kitchen', 'living room', 'undo', 'smaller set', 'does not fit', 'no room', 'colours', 'arrangement', 'utility', 'store', 'passage'],
  },
  {
    id: 'panel-finishes',
    group: 'Doors, windows, furniture and floors',
    title: 'What are Wall finish, Paint finish and Floor materials, and what do Inside and Outside mean?',
    answer: 'Wall finish puts brick, stone, wood, tiles, plaster, siding, roughcast or concrete on the walls, in the 3D view only: the 2D plan keeps showing the wall colour. They are drawn patterns, not photographs, and the wall colour tints them, so change the colour to change how a finish looks. Inside means the faces that look into the room, and both faces of a wall drawn inside it; Outside means the faces that look away from the room, to the garden or to a neighbouring room on a wall this room builds, and where two rooms share a wall the room that builds it decides. Paint finish is how the paint itself looks, also in the 3D view only: Matt is the usual flat paint, Satin and Glossy are shinier, Metallic is pearly, Velvet has a soft sheen when seen at a slant, and Sand, Orange peel and Stipple have a grain you can see in the light. The wall colour stays the colour you chose, and a paint finish goes on the same side and the same rooms as a wall finish; a side has one or the other, so picking a paint finish takes a brick or tile finish off it. Floor materials are everyday names for common materials, with a picture of each, not a maker\'s catalogue: the pattern and colour they set are the Floor finish and Floor colour, which you can still change.',
    words: ['finish', 'wall finish', 'texture', 'brick', 'stone', 'cladding', 'panelling', 'plaster', 'siding', 'roughcast', 'concrete', 'plain paint', 'paint finish', 'matt', 'matte', 'satin', 'glossy', 'gloss', 'metallic', 'velvet', 'sand', 'orange peel', 'stipple', 'shiny', 'sheen', 'bumpy', 'inside', 'outside', 'both faces', 'floor materials', 'floor finish', 'wood', 'tiles', 'carpet', 'gallery', 'put it on', 'every room'],
  },
  {
    id: 'panel-wallpaper',
    group: 'Doors, windows, furniture and floors',
    title: 'What do the three choices after + Choose photo do?',
    answer: 'In the wall panel in 3D, the three choices are Photo frame, Wallpaper and Pattern. A Photo frame hangs on the wall in a frame you can move and resize; a Wallpaper is stretched to fill the whole wall; a Pattern is repeated like tiles to fill the whole wall. A wallpaper or pattern goes on the side chosen under Paint which side, and takes the place of the wallpaper already there; the paint colour is still under it, so painting that side does not take the wallpaper off, and taking it off shows the paint. A plan can hold up to 10 wallpapers, one for each side of a wall.',
    words: ['frame', 'stretch', 'fill the wall', 'tile', 'remove wallpaper', 'change photo', 'paint which side', 'limit', 'hangs'],
  },
  {
    id: 'panel-colour-picker',
    group: 'Doors, windows, furniture and floors',
    title: 'What are the name, paint code, Recent and Favourites in the colour picker?',
    answer: 'Under the picker you can type a colour name and a paint code: they are notes for you and your painter, shown next to the colour and on the shopping list, and the colour itself is always saved as its hex code. Colour names lists plain names for common colours, not a paint maker\'s range, so type your maker\'s name and code under the colour if you have one. Recent lists colours you used and Favourites the ones you keep with Keep this colour; both are kept in this browser, not with the design. Use this colour in other rooms copies it to the rooms you tick, and a wall with a colour of its own keeps it.',
    words: ['colour', 'color', 'picker', 'hex', 'rgb', 'name', 'paint code', 'code', 'painter', 'favourite', 'favorite', 'recent', 'keep this colour', 'other rooms', 'copy colour', 'shopping list', 'browser'],
  },

  // ---- estimates and checks
  {
    id: 'panel-area-sums',
    group: 'Estimates and checks',
    title: 'How are the carpet, built-up and plot areas worked out?',
    answer: 'Carpet area is the floor you can walk on: each room inside its walls, without the walls themselves (the outside walls and any partition walls drawn inside a room). Built-up area is the carpet area plus all the walls, out to the outer face of the outside walls. Rooms total is each room\'s width × depth as drawn, from the middle of one wall to the middle of the next, for all floors. With a plot set, Plot area is the size of the land you marked, Built-up on the ground floor is what the ground floor covers (upper floors stand on top of it, so they use no more land) and Open space outside is the plot less that, the land left over for parking, a garden or a path. Rooms are measured to the middle of their walls, so a house drawn right up to the plot\'s edge counts as inside it, and if part of the house is outside the plot only the part inside is taken off. Doors and windows are not taken out of the walls, and open areas (no walls) count in full. This measures the drawing; it is not a legal figure, so check it with your architect before quoting it.',
    words: ['carpet', 'built-up', 'built up', 'area', 'square feet', 'sqft', 'how worked out', 'walls', 'plot area', 'open space', 'coverage', 'rooms total', 'legal', 'architect', 'estimate', 'by room', 'partition'],
  },
  {
    id: 'panel-light-air-rules',
    group: 'Estimates and checks',
    title: 'What are the Light and air hints based on?',
    answer: 'They say which way each room\'s windows face, and where a room may be short of daylight or fresh air, worked out from where the windows are. They are common rules of thumb, not building rules and not a verdict on your plan, and nothing is changed, saved, printed or exported. The rules: windows of about a tenth of the floor area or more; windows on more than one side (opposite sides are best) so air can cross; an outside window, or else an exhaust fan, in a kitchen, toilet or bathroom; sun from the west is hot in the afternoon and sun from the east is gentle. The sun notes suit the northern half of the world, India for one. A room is left out if its name does not say what it is for, so name it Bedroom, Living Room, Kitchen, Toilet and so on to get hints for it.',
    words: ['light', 'air', 'hints', 'daylight', 'ventilation', 'windows', 'window area', 'tenth', 'cross ventilation', 'exhaust fan', 'kitchen', 'toilet', 'bathroom', 'sun', 'west', 'east', 'rule of thumb', 'room names', 'left out', 'not sure'],
  },
  {
    id: 'panel-vastu',
    group: 'Estimates and checks',
    title: 'What is the optional Vastu check, and how does it place a room?',
    answer: 'Vastu is a traditional guideline that some families like to follow. It is not a building rule, and opinions differ on it, so it stays off unless you press Show Vastu checks. A room\'s place comes from its middle, with the house cut into nine equal parts lined up with north. Nothing on your plan is blocked or changed, and none of it is saved with the plan, printed or exported.',
    words: ['vastu', 'vaastu', 'tradition', 'belief', 'directions', 'north-east', 'pooja', 'kitchen', 'entrance', 'matches', 'differs', 'nine parts', 'compass', 'optional'],
  },
  {
    id: 'panel-load-bearing',
    group: 'Estimates and checks',
    title: 'What does Load-bearing — do not move mean?',
    answer: 'To note that a wall holds the building up, tick “Load-bearing — do not move” on the wall. It is only a note you make on the plan, not an engineering check. An architect or structural engineer must confirm which walls, columns and beams hold the building up before anything is moved or removed.',
    words: ['load bearing', 'load-bearing', 'structural', 'engineer', 'architect', 'hold up', 'remove wall', 'knock down', 'safe', 'note', 'do not move', 'check'],
  },
  {
    id: 'panel-suggestions',
    group: 'Estimates and checks',
    title: 'What are the Suggestions for a room?',
    answer: 'Under Furniture, Suggestions lists a few ideas for the selected room, worked out from the plan each time. They are ideas to think about, not rules: nothing is changed unless you change it, and they are not kept with the plan.',
    words: ['suggestions', 'ideas', 'tips', 'advice', 'layout', 'clearance', 'in the way', 'not rules'],
  },

  // ---- saving and sharing
  {
    id: 'panel-architect-card',
    group: 'Saving and sharing',
    title: 'What is in the For your architect card?',
    answer: 'Write the brief is where you write down what you want from the home, then print the plan with it. Shopping list and quantities gives what the plan needs: floor, walls, paint, doors, windows and every piece of furniture, to print or open in a spreadsheet. Cost estimate gives a rough cost range, room by room, from rates you type in: indicative only, not a quote. Plan pack for my architect puts the plan, the brief and the checklist on pages to print, or save as a PDF.',
    words: ['architect', 'brief', 'quantities', 'shopping list', 'cost', 'estimate', 'quote', 'plan pack', 'pdf', 'print', 'spreadsheet', 'rates', 'contractor'],
  },
  {
    id: 'panel-measure-checklist',
    group: 'Saving and sharing',
    title: 'How do I use the Measuring checklist on site?',
    answer: 'Take it to the site. Measure each thing, tick it off and write down what you find; where it is not what the plan says, tell your architect before anything is built or bought. Your ticks are kept in this browser, and they go into the printed checklist and the plan pack. Print it to take on paper, or tick it on a phone while standing in the room.',
    words: ['measure', 'measuring', 'checklist', 'site', 'site visit', 'tick', 'measured', 'print', 'phone', 'browser', 'clear ticks'],
  },
]
