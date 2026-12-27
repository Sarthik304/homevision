# 🏠🦖 HomeVision

An interactive home configurator. Design your floor plan in 2D, then walk through the same house in 3D.

**Live:** [homevision-beta.vercel.app](https://homevision-beta.vercel.app)

## What it does right now

- **Starts with a sample home** — a 3-bedroom apartment (living room, open kitchen/dining, three bedrooms, toilets, deck) pre-built from a real floor plan drawn in feet (the app starts in feet; switch units from the navbar), with doors, windows and furniture. The 2D canvas shows just the plan — no room or furniture labels, so there's something to explore straight away. The 2D view opens framed on the whole house, and the ⤢ button re-frames it
- **2D floor plan editor** — drag rooms to reposition them, resize via edge handles, pan and zoom the canvas (the + and − buttons switch off, with a tooltip and a "max"/"min" note, at the 300% and 25% limits)
- **Rectangle, L-shaped and four-sided rooms** — pick a shape when adding a room; L-shaped rooms get a draggable notch with its own resize handles, and four-sided ("Quad") rooms let you drag each of the four corners anywhere. Their walls meet in clean mitred corners at any angle, and where such a room sits flush against a neighbour (even a rotated one) the two share one wall instead of doubling it
- **Rotation** — spin a room in 45° clicks via its drag handle, or type an exact degree in the sidebar
- **Multi-select** — double-click (on a touch screen, double-tap) empty space to select every room on the floor, or double-click and drag a box over some rooms to select just those; shift-click rooms and shift-drag a box work too. Then drag any one of them to move the whole group together
- **Smart snapping** — drag a room near another and it snaps flush edge-to-edge, or corner-to-corner when the two just touch diagonally, so walls line up straight
- **Grid and alignment guides** — turn on the `#` button for a grid that rooms snap to as you drag or resize them (1, 3 or 6 inches, or 1, 5 or 10 cm on a plan in metres). Whether the grid is on and how fine it is are remembered by the browser, not saved with a design. Rooms also click into line with the edges and middles of nearby rooms, with dashed guide lines while you drag. The grid and guides are for editing only: they are left out of the saved picture, the printed sheet and the SVG drawing
- **New rooms spawn where you're looking** — adding a room or floor drops it at the center of your current 2D view instead of a fixed corner
- **Interior walls** — add walls inside a room, drag their endpoints to rotate/stretch them, place doors and windows on them
- **Boundary walls, doors & windows** — toggle any of a room's four outer walls on/off, add doors and windows with configurable width/position (and height for windows) A doorway or window in a wall two rooms share is one opening through both rooms, added, moved and removed together — and only where it is wholly over the other room's stretch of the wall: slid along a wall that borders a room and then open space, it stops being shared once it leaves that room, so no stray doorway is left in the neighbour
- **Doors and windows by name** — beside "+ Add" for doorways and windows (in the side panel, and in the popup you get by double-clicking a wall in 3D) a list gives the kind to put in, each with the size it usually is in the unit shown: Main door (3.5 ft / 1 m), Bedroom door (3 ft / 0.9 m), Toilet door (2.5 ft / 0.75 m), **Open doorway** (4 ft / 1.2 m — a gap in the wall with no door in it, for rooms that run into each other: no leaf, no swing drawn in 2D, nothing to bump into or to open with E in the walkthrough, and no "Opens the other way" tick), Window (4 × 4 ft / 1.2 × 1.2 m), Sliding window (6 × 4 ft / 1.8 × 1.2 m) and French window (5 × 7 ft / 1.5 × 2.1 m, down to the floor like a door onto a balcony). Each opening is named by its kind on its row, and a window now has a **Sill** — how far up the wall it starts (3 ft unless changed; 0 for a window that reaches the floor, which is framed like a doorway, with no ledge under it). Which way a door swings is still the "Opens the other way" tick, and its place along the wall the slider. Older designs load as they were: a door or window without a kind is just a door or window; the kind and sill are carried to both halves of a shared opening
- **No dead end in an open-plan room** — a room with every wall switched off (like the sample home's Dining) used to say "No walls to place one on" under Doorways and Windows. It now says there is no wall for a doorway or window yet and offers what to do: **Switch on the top / right / bottom / left wall** (one button per side), or **Add a partial wall inside the room**, which doors and windows can go on like any interior wall (the message then points to it under Interior walls). It does not yet offer an archway marker or joining two rooms into one
- **Wall & floor color picker** — click a wall or floor to select it, double-click (or double-tap) a wall in 3D to change just that wall's color, with an eyedropper to sample a color from another wall; the same popup also lets you add, resize, reposition and remove doors and windows on that wall
- **Furniture** — drop in beds, sofas, tables, chairs, and wardrobes from presets, drag to reposition, resize by dragging a corner, or double-click (double-tap) a piece to type its exact width/depth/height
- **Meters or feet** — toggle the display unit from the navbar; room geometry is still stored in meters underneath
- **Delete with Backspace** — select a room, wall, interior wall or piece of furniture (in 2D or 3D) and press Backspace (or Delete); you're asked to confirm first. Shift-select several rooms to delete them together
- **Start blank** — **Start over** in the top bar asks whether to begin again from a blank plan or from the sample home (replacing the old browser pop-up; saved designs are never touched). A blank plan shows "Your plot is empty" over the plan with one-tap Living room, Bedroom, Kitchen and Toilet buttons, each already a usual size for that room in the unit you use (15 × 12 ft, 12 × 12 ft, 10 × 10 ft, 5 × 7 ft; or 5 × 4 m, 3.5 × 3.5 m, 3 × 3 m, 1.5 × 2 m) and numbered if you add a second one; the first room is framed at a comfortable size. The 3D view of an empty plot says what to do instead of showing an empty grid
- **Room management** — add rooms or open areas (no walls), rename, resize, and delete them from the sidebar (with a confirmation before deleting). A new room starts at a round size (12 ft, or 4 m when the plan is in metres), in free space as near as possible to where you are looking, flush against a neighbour if that is the nearest free place and never on top of another room; it is selected straight away with a brief highlight on the plan, its name ready to type over (on a computer; on a phone the settings sheet folds away so you can see where it landed, and ⚙ brings it back), and the plan re-frames to show it if it landed off-screen
- **Save, in the top bar for everyone** — signed out it reads "Save free — create account" (your plan is already kept in this browser meanwhile) and opens the sign-up; once you are in, the plan is saved straight away. Signed in, it saves to your account and says where things stand beside it: Saving… / Saved 2:41 pm / Unsaved changes / Not saved yet / Couldn't save (on a phone the button itself says Save or Saved ✓). On a screen narrower than about 1400 px the other top-bar controls fold into the ⋯ menu, and Save stays in sight
- **Accounts & saved designs** — sign up/sign in, save the current design to your account, and load, delete, or bulk-delete-all of your saved designs from "My designs" to free up space (needs a Supabase project — see [Set up accounts & saved designs](#set-up-accounts--saved-designs-optional) below; the app runs fine without one, it just shows a setup hint instead)
- **My designs as a grid** — signed in, **My designs** shows each saved design as a card with a small drawing of its plan (drawn in the browser from the saved rooms; the lowest floor), its name, carpet and built-up area in the unit you view, rooms and floors, when it was last edited ("Edited 3 hours ago") and whether its link is on, off or has expired. Search by name, sort (last edited, oldest edited, name A–Z or Z–A, shared first), rename in place (Enter saves, Escape cancels; only the name is written, which also counts as an edit), copy, share, and delete (asks first, in the card, naming the design). A card's drawing is read from the database only when it scrolls into view, a few at a time. It says plainly when there are no designs yet, while they load, and when they cannot be loaded (with Try again). On a phone each design is one row, with the picture on the left. Archive needs a new database column and is not built. Tested against a mock of the database, not a live Supabase account
- **Forgot password and an Account area** — **Forgot password?** on the sign-in form asks for your email and says "Check your email" in the same words whether or not that address has an account; the link in the email opens the app on **Choose a new password** (two boxes, each with a Show button, at least 6 characters, then you are signed in). A link that has expired or been used says so plainly and lets you ask for another. Every password box has a Show button. **Account** (in the top bar or the ⋯ menu, signed in) shows your email, has **Download all my designs** (one JSON file with every saved design in the plan-file form: name, rooms, units, north, wall cut height and when it was last edited, plus your email; progress while it reads; nothing is downloaded if any design can't be read), **Change my password**, and **Delete my account** (type DELETE). Needs a Supabase project; the reset email needs the Site URL and Redirect URLs set in its Authentication settings. Tested against a mock of Supabase and in a browser with a fake Supabase address, not with a live account or a real email
- **Your work is kept** — the house you're editing is saved in your browser as you go (rooms, unit, dark mode, the light colour, and whether room names and measurements show on the plan), so a refresh or a closed tab doesn't lose it. "Start over" in the menu brings back the sample layout. (Sign in to save designs to your account and share them.)
- **Tidy up** — "Tidy up rooms" in the sidebar nudges rooms that are a few centimetres off (a small gap, overlap or misaligned edge) into line with their neighbours, taking shared doorways with them. It only moves rooms, never resizes them, and leaves bigger gaps alone
- **Room names and sizes on the plan** — each room on the 2D view has its name and size (like "12 × 10 ft") written on it, in the chosen unit, at a size that stays readable as you zoom; a room too small to hold them at the current zoom is left blank until you zoom in. The **Aa** button above the zoom controls hides and shows them (the choice is kept), and the saved picture has them on when they are showing
- **Keep the plan as a file** — **Share** has **Download the plan as a file**: a readable JSON file (`my-floor-plan.homevision.json`) with every room, door, window, wall and piece of furniture, and its units and scale written in it (sizes in metres, `1 unit = 1 metre`, x to the right and y down from each room's corner, rotation in degrees clockwise, plus the unit you were viewing in). **Open design → Open a plan file…** reads one back (it replaces the plan you have open, is kept in this browser as you edit, and keeps its name for a later save); a file that is not a plan, is damaged, was saved by a newer version, or is too big says so and changes nothing. What is read is cleaned the way a design from a link is, so a hand-edited file cannot break the editor. Needs no account.
- **Save the plan as a drawing (SVG)** — **Share → Download as a drawing (SVG)** (while the 2D plan is on screen; it has the floor you are looking at) makes a vector file that stays sharp at any size and opens in a browser, Inkscape, Illustrator or a CAD tool that reads SVG. It is the same walls, doors, windows, furniture and stairs as on the screen (nothing selected, no handles or locks), with each room's name, size and area, the house's overall width and depth, a scale bar, the title, the north arrow when north is set, and the small print. It is drawn to scale: one unit in the file is one centimetre of the real plan, and the file's size in millimetres makes it 1:N on paper (the smallest of 1:50, 1:100, 1:200… at which it fits an A4 sheet on its side; 1:100 for a usual home). The scale, the unit one file unit is, and the unit the sizes are shown in are written in the file (`data-scale`, `data-user-unit`, and the description). Needs no account
- **Save the plan for CAD (DXF)** — **Share → Download for CAD (DXF)** (from 2D or 3D; with several floors you pick which) makes a DXF release 12 file that AutoCAD, BricsCAD, LibreCAD and QCAD open. It has the walls (joined into real outlines, cut for doors and windows), door leaves and swing arcs, windows, furniture, stairs, room outlines, room names with size and area, the overall dimensions and the north arrow, each on its own layer. It is at true scale in millimetres (a 4 m room is 4000, origin at the house's lower-left corner), with the units, scale and small print in a note on the drawing. It is made from the plan's data, so it needs no account and no 2D canvas. It was read and measured with two independent DXF readers, but not opened in AutoCAD itself
- **North and scale** — the card in the top-left corner of the 2D plan has a scale bar and a compass. The bar is a round length in the unit you are viewing (1, 2, 5, 10, 20… of feet, metres, yards or inches) and is as long on the screen as that length is on the plan, so it changes as you zoom. The compass opens a small panel to say which way north points: **Up / Right / Down / Left**, or any angle with a slider (whole degrees, clockwise from the top of the plan). North is **not set** until you say, and an unset plan never claims north is up. The saved picture and the printed sheet get a strip under the plan with the scale bar and, when north is set, the north arrow. North is kept with the plan: in this browser as you edit, in a plan link, in the plan file (`north`, degrees clockwise from the top, `null` when not set) and in a saved design — as `{ rooms, north }` in the design's `rooms` column once it is set (a plain list of rooms, as always, while it is not), so no database change is needed. Turning north counts as an unsaved change. Not drawn in 3D
- **Lock a room** — select a room and press **Lock this room** (it becomes **Unlock this room**): the room shows a small padlock on the plan and in the room list, has no resize or turn handles, and does not move when dragged — a drag that starts on it pans the plan instead and a short note says why. A group that has a locked room in it does not move either (the note names the locked room). A locked room is not nudged by Tidy up, cannot be deleted from the keyboard or the room editor until it is unlocked, and starts unlocked when copied or when a floor above is added. The lock is against *dragging*: its furniture, doors and windows, its name and the sizes typed in the editor can still be changed. It is saved with the plan (`locked: true` on the room, so in the browser copy, links, files and saved designs) and can be undone. The padlock is left out of the saved picture
- **Dollhouse cutaway** — in 3D, the **Walls** slider lowers every wall to a height you choose (down to about a foot) so the whole inside of the house shows from above, like a dollhouse; slide all the way right for full walls. Doors, windows and pictures are trimmed to match, every floor is cut at the same height above its own floor, and the walkthrough always has full walls. The setting is remembered with the design: in this browser while signed out, in your account when saved (as `{ rooms, north, cutHeight }` in the design's `rooms` column, so no database change), and in share links and plan files
- **Roof and terrace** — in 3D, the **Roof** control puts a flat roof (a low edge, a screeded top) or a terrace (a tiled floor and a tall parapet) over every part of the house that has no room above it, so a smaller upper floor leaves the lower floor's open part as a terrace, with an opening over any stair that comes up to it. The edge wall is painted like the rooms' outside walls. **Off** (the start) leaves the house open to look into from above. The roof steps aside by itself while the walls are lowered or only some floors are shown, and the ceilings follow it; a walkthrough always keeps its ceilings. The choice is a view preference kept in this browser, not saved with a design
- **Wall thickness** — the **Walls** card in the sidebar (just above the Area card) sets how thick the outer and the inner walls are, for the whole plan or, under a room's wall toggles, for one room: presets (4.5, 6, 9, 12 in, or 10, 11.5, 20, 23 cm) or a typed size in your unit, between 2 in and 23.6 in. The plan, the 3D walls and their door and window frames, the walkthrough, the carpet and built-up areas and the SVG, DXF and plan-file exports all follow, and designs saved without a setting look exactly as before (9 in outside, 4.5 in partitions). A wall stretch counts as inner where another room stands against it. Turned and four-corner rooms use their outer thickness all round
- **Join two rooms, or split one** — select a room and open **Join a neighbour** (under **Join or split** in the side panel) to make it and a room that shares a wall one room, or pick two rooms together on the plan and use the **Join into one room** panel at the top of the side panel. The first room keeps its name, colours and floor (**Keep …'s instead** swaps them; the name is editable), the wall between them goes with its doors, windows and pictures, and everything else stays where it is on the plan. It works for rectangles and L-shapes standing square on the plan that make a rectangle or an L with its missing corner at the top right; anything else (locked, on different floors, turned, four-sided, only touching at a corner, a T or U, an L pointing another way) is refused with the reason in plain words. **Split in two** divides a rectangle by a wall running down or across it, where you type or slide it (at least 1 m from either side, and not through a door, window, picture or inner wall); doors and windows go to the room whose wall they are on, furniture to the room it stands in (a piece on the line goes to the bigger side and is moved clear), and the new room is named "Bedroom 1 (2)". Each is one undo
- **Furniture list with search** — the furniture list in the room editor (and the 3D "Add furniture" popup) now has 32 pieces in nine groups (the extra three are described next), searchable by name or other words (fan, AC, mandir, pankha, even in Hindi): pooja unit, curtains, ceiling light, pendant light, ceiling fan, split AC, chimney, geyser, washing machine, fridge, kitchen counter, toilet, wash basin and TV unit, besides the bed, sofa, table, chair and wardrobe. Wall and ceiling pieces are drawn dashed in 2D, hang at the right height in 3D (and hide when the Walls slider is lowered below them), don't block walking or a doorway, and a wall piece added from the list goes flush against a wall. Nothing matches? It says so and offers to show everything. Pieces have a fixed colour; there is no colour picker for furniture yet
- **Plot** — the **Plot** card in the sidebar (between Walls and Area) marks the land the house stands on: **Add a plot** (width and depth, suggested from the house plus a margin, centred round it), then change the size, move it **To the left** / **Above**, put the house in the middle of it, or remove it. It is a dashed green line with its size written on the 2D plan, and a ground patch with a low kerb in 3D. The Area card gains **Plot area**, **Built-up on the ground floor** (and its share of the plot) and **Open space outside**, and a plain red warning names any room that sticks out past the plot ("Bedroom 2 is outside the plot by 0.3 m"). Ready-made homes set their plot to the size they were drawn on, a blank plan from **Start over** gets 30 × 40 ft (9 × 12 m), and the sample home has none. It is in the saved picture, the print sheet, the SVG, the DXF (layer `PLOT`), plan files and plan links, and saved designs (`{ rooms, north, cutHeight, plot }` in the design's `rooms` column, so no database change). Rectangles only for now: no odd-shaped plots, setbacks or dragging the plot with the mouse
- **Keyboard and mouse on a computer** — click a room or a piece of furniture on the plan and nudge it with the **arrow keys** (1 in, or 1 cm on a metres plan; **Shift** for 6 in or 10 cm; with the grid on, one grid step, landing on a grid line). Holding a key is one **Undo**. A locked room says so and stays put. **Left** and **Top** boxes in the room's side panel, and **From left wall** and **From top wall** in a furniture piece's size popup, take an exact position (Enter sets it, Escape puts it back). **Tab** steps through the rooms in reading order once the plan has focus. **G** turns the grid on and off, and **?** (or the keyboard button) lists every key. Pointing at a room, a piece of furniture, a wall, a door or a window with the mouse softly highlights it, the toolbar buttons show a tooltip with their shortcut, and **right-click** (or the Menu key) opens a menu: Rename, Duplicate, Lock, Delete for a room; Size and position, Turn a quarter, Duplicate, Delete for furniture; Add a door or window for a wall. None of it shows on a phone or tablet, where touch works exactly as before, and none of it is in the saved picture, SVG or print. Tested in Chrome with a mouse and emulated touch, not on real phones
- **Architect pack** — the **For your architect** card in the sidebar has three things. **Write the brief** is a short form (who will live there, bedrooms and bathrooms, must-haves, nice-to-haves, budget, style, the site, and a free note; at most 2,000 letters in all) that saves as you type and is kept with the plan: in this browser, in a plan link (the Share sheet has a box to leave it out; it is the first thing dropped if the link would be too long), in the plan file, and in a saved design (as `{ rooms, north, cutHeight, plot, brief }` in the design's `rooms` column, so no database change). It is only text, never shown as HTML, and anyone who opens a shared link can read it. **Measuring checklist** lists every width and depth, door and window, the wall thickness and the plot to check on site, each with a box to tick and a place to write what you measured (kept in this browser only, per design), and prints on its own. **Plan pack for my architect** opens a landscape A4 page to print or **Save as PDF** from the browser's print window: the cover with the brief, a plan of each floor with room names, overall sizes, scale bar and north, a 3D picture, rooms and areas, the doors and windows schedule, the checklist, and the not-a-construction-drawing note at the foot of every page. To take the two pictures it briefly switches between 2D and 3D and then puts the view back. Tested in Chrome's print engine, not on a printer or in Safari or Firefox
- **Your plan survives signing up, and a short tour** — after you sign in or create an account with a plan on screen that the account does not have, **Your plan is still here** offers to keep working on it and save it to your account (the default), to open one of your saved designs instead (after a warning that the plan on screen will be replaced, and a second question), or to leave it for now; the plan and its copy in this browser are never touched until you say. **Save free — create account** saves straight after you sign in. A save that fails says so, keeps the plan on screen and offers Try again. **Open** in My designs and **Start over** ask first when the plan on screen has changes the account does not have (the plan, its north, wall cut, plot or brief). A first-time visitor who picks a start (a ready-made home, a blank plan or the sample) gets a five-step tour of the plan, a room, **+ Add room**, 2D/3D and Save/Share, with Next, Back, **Skip tour** and Esc; it is shown once, never for a shared link or an open design, and can be replayed from **More tips** or the ⋯ menu. Small icon buttons now have tooltips, and a floor with no rooms and a room with no furniture say what to do next. Tested with a mock of Supabase and a fake Supabase address in the browser, not with a real account or a real confirmation email
- **Gentler wheel and trackpad zoom** — on the 2D plan the wheel zooms by how far it turned, anchored on the pointer: one notch of a mouse wheel is about the size of a zoom button, a trackpad's many small scrolls zoom smoothly, and a trackpad pinch is a little livelier. One gesture (events less than 0.3 s apart) never zooms by more than 2.5 times, and never goes past the zoom that fits the whole plan: stop, pause for a moment and carry on. The zoom buttons and touch pinch are as before. Tried in Chrome with a mouse wheel, not on a real trackpad
- **Roomier side panel on a computer, and an accessibility pass** — from 1200 px wide the room list and settings panel is 360 px instead of 280 px, and from 1600 px wide it splits in two columns (the room list and the Walls, Plot, Area and architect cards on the left, the selected room's settings beside them, each scrolling by itself); the plan keeps at least about 740 px. The room editor's parts (Colours and floor, Size and position, Walls of this room, Doors and windows, Interior walls, Stairs, Furniture) fold to a chevron heading (a real button, Enter or Space, 44 px on touch) and each fold is remembered in this browser (`homevision:sections`); everything starts open. Phones keep the bottom sheet and the sideways panel, and a touch tablet keeps the narrow panel. Every dialog is a labelled `role="dialog"` that takes focus when it opens, keeps Tab inside it and gives focus back to the button that opened it; room rows and the per-wall and interior-wall colour swatches are real buttons, and each swatch says what colour it shows; the Open design box has a label; there is a `main` landmark, a hidden heading and a labelled side panel; the keyboard focus ring is the lighter blue on the dark theme and the red warning text is a shade deeper for contrast. Checked in Chrome's accessibility tree and focus behaviour, not with a screen reader
- **Light and air hints, and optional Vastu checks** — the **Light and air** card in the sidebar opens a list, room by room, of which way its outside windows face (once north is set: it says **Set north first** and offers Up, Right, Down and Left rather than guessing), small windows (under about a tenth of the floor), windows on one side only (poor cross-ventilation), kitchens and bathrooms with no outside window, and morning or afternoon sun notes. They are rules of thumb, not building codes. **Vastu (optional)** is off every time the app opens; **Show Vastu checks** lists kitchen, pooja room, main entrance, master bedroom and toilets as Matches, Differs or Not checked, in neutral colours, with a line saying it is a traditional guideline and not a building rule and that opinions differ. A room's use is read from its name (rooms store no kind), so an unusual name just gets no hint. Both are worked out from the plan and never saved, exported or used to block anything
- **3D Views, saved angles, Just this floor and Spread** — the **Views** button at the top right of the 3D view opens Corner (how it opens), Top, Front and Side, and **Look at <room>** for the selected room; the camera glides there (and jumps under reduced motion), and stops the moment you grab the view. **Save angle** keeps the camera under a name (up to 10 per design, kept in this browser, not in the plan: `homevision:views`); one tap goes back, × removes it, and a ★ makes the plan pack draw its 3D picture from that angle. For a home with several floors, **Just this floor** (once a floor chip is picked) shows only that floor, and the **Spread** slider (0 to 4 m) lifts the floors apart with name tags, view only: the roof steps aside with a note, Walls and Roof still work with it, and a walkthrough always shows the floors stacked. Checked in Chrome with software 3D, not on a real GPU or phone
- **Your own furniture, people for scale, and things outside** — the furniture list starts with a **Custom item**: type a name and a width, depth and height (in the plan's unit; 20 cm to 10 m, up to 4 m high) and it goes in the room as a box with its name on it, in 2D and in 3D, to see whether a sofa, cot or fridge you own fits (a note says when it is bigger than the room). **People for scale** (an adult, a tall adult, a child) are drawn dashed, never count as in the way of a door and never block the walkthrough, and one switch in the list hides them on the plan, in 3D and in the saved picture, print and SVG (kept in this browser, `homevision:hide-people`; the DXF always leaves them out). **Outside** has a car, a two-wheeler, a tree, a pine tree, a shrub, a gate and a compound wall: they stand on the ground beyond the walls, are put in a row below the house when added, can be dragged and resized anywhere (up to 40 m from their room), and are kept with a ground-floor room the way stairs are, so they move with that room. The plan view and the pictures are framed to include them. Saved with the plan like any furniture. Not on a real phone: touch-dragging a car was not tried
- **Shopping list and quantities** — **Shopping list and quantities** in the **For your architect** card counts what the plan holds, with no prices: floors by finish and colour (the total is the Area card's carpet area), brick walls by thickness (length, area, volume; shared walls once), inside and outside paint by colour after taking out doors and windows, doors, windows and stairs by size, and every piece of furniture and fitting by kind and size with the rooms it is in. It prints or saves as a PDF, downloads as a spreadsheet (CSV, with a blank Price column to fill in), and is a section of the plan pack and a button in the Share sheet. Counted from the plan, to be checked on site; nothing is added for waste (5 to 10 per cent extra is usual); walls are counted at 3 m unless one has been set lower, and a lowered wall is counted at its own height; outside paint can read about 3 per cent high where a turned room sits flush against another. Not opened in real Excel or Sheets, and the print dialog itself was not tried
- **Cost estimate** — **Cost estimate** in the **For your architect** card, next to the shopping list, gives a low-to-high cost range for the whole home and for each room, worked out from rates you type in yourself (a low and a high per kind of item: each floor finish, inside and outside paint, brick walls, doors, windows, stairs and furniture by kind). There are no built-in prices and no city rates, because there is no price data and nothing is made up: until you type a rate it lists what each room holds and says so. A **Rate set name** (for example a city or a contractor) is printed on the page, the currency symbol is your choice (₹ uses 12,34,567 grouping; no conversion), a wall shared by two rooms is split half and half between them (written in the dialog), and **Inclusions and exclusions** are written from what was counted (land, approvals, design fees, structure, tax, waste and labour unless your rates include it are left out), under a plain "Indicative only — not a quote" line. It prints or saves as a PDF and downloads as a spreadsheet. Rates and notes stay in this browser only (`homevision:rates`), never in the plan, its link or file. Not done: real per-city rates, adding it to the plan pack, a Share-sheet button. Not tried: a real phone keyboard, the print dialog or a PDF file, dark mode, a screen reader
- **Columns and structural notes** — a **Structure** card in the room editor (between Interior walls and Stairs) adds up to 40 square or round columns to a room (9, 12 or 18 inch / 23, 30 or 45 cm, or an exact size, with typed From-left-wall and From-top-wall fields, Copy and Delete); a column is drawn solid on the plan (and in the saved picture and SVG), can be dragged inside its room, is built up to the wall height in 3D (and follows the Walls slider), and blocks you in the walkthrough. Any wall can be ticked **Load-bearing — do not move** (in the Walls card, on each inside wall's card and in the 3D wall popup): it gets an orange dashed stripe and a label on the plan and an orange band in 3D, and the app asks first, naming the wall, before it is deleted, switched off, dragged or resized, or its room is deleted (a drag asks when you let go, and No puts it back; moving a whole room does not ask). It is only a note you make: the app does not check structure, and an architect or structural engineer must confirm it. Columns and marks are listed under **Structural notes** in the measuring checklist and the plan pack, columns count in the shopping list, and the DXF has a COLUMNS layer and a dashed LOAD-BEARING layer. Beams are in the next item. Not opened: the plan pack and checklist in a browser or on paper, dark mode, signed in, a real phone
- **Beams, and a mark on lowered walls** — **+ Add a beam** in the Structure card puts a straight beam across the room (23 × 30, 23 × 45 or 30 × 60 cm, or an exact width and depth; where it **Starts at** and **Ends at** is typed as a distance from the walls in the plan's unit; up to 20 per room; Copy and Delete; a beam that would be under 0.3 m long is refused). It is a faint purple dashed band labelled **Beam** on the plan (in the saved picture and SVG), a box just under the ceiling in 3D that goes away when the **Walls** slider is lowered past it, and a line in the Structural notes (checklist and plan pack), the shopping list (count and length) and the DXF (a BEAMS layer). Splitting a room cuts a crossing beam at the wall, joining carries them over, a new floor's outline copy leaves them out, and beams do not stop you in the walkthrough. A wall you have set lower now shows a dotted blue line with its height ("Low 4 ft") on the plan and in the saved picture and SVG, and a LOW-WALLS layer in the DXF; if it is also load-bearing the two marks sit on opposite sides. Beams are chosen from the card, not by clicking on the plan, and their ends cannot be dragged; the cost estimate does not include beams or columns. It is only a note: an architect or structural engineer must confirm it. Not opened: a DXF in CAD, dark mode of the marks, a split or join with beams by eye
- **A plain "How it works" page** — `/how-it-works/` is a page with no JavaScript (what HomeVision does in three steps, the four ready-made homes with their plot, area and room count drawn as small plans, and a short list of questions and answers on accuracy, files, where your plan is kept, offline use and units), written by `scripts/buildPublicPages.mjs` from the app's own constants and committed; `npm run build` rewrites it first and a test fails if it differs from `constants/templates.js`. It has no pricing, About, testimonials, contact or legal text, because those need the owner's own words. With it come `robots.txt`, `sitemap.xml`, a canonical link, structured data and a no-JavaScript note in `index.html`. The offline copy keeps it under its own address, never the editor's page (visiting it online used to overwrite the editor's offline copy; fixed), and a small link to it is in the Help window. Not checked on the real Vercel site: how the address without a trailing slash behaves (every link uses the slash and no redirect is set), or the social card and structured data in Google's and a chat app's tools
- **Responsive QA matrix** — `npm run qa` opens the built app in Chrome at nine sizes (1920×1080 down to a phone held sideways at 667×375), takes the key screens, checks for sideways scrolling, over-wide elements, covered controls and page errors, and writes the pictures and a contact sheet outside the project; `docs/QA-CHECKLIST.md` is the by-hand list for a real phone and tablet. Screenshots from a computer's browser cannot show a notch, a keyboard or a thumb, so they do not replace trying a real device
- **Help, install, and share just one room or floor** — a **Help** window (in the ⋯ menu, under **More tips**, and in the keyboard-shortcuts list) has a search box over 30 plain answers written into the app (how to draw a room, set north, add stairs, share, print, and so on), each with an **Open it for me** button that opens the right panel; it works with no internet because the answers are part of the app. **Install HomeVision** in the top bar adds the app to the home screen or desktop where the browser allows it, and on an iPhone it shows the Add-to-Home-Screen steps; a small note says when you are offline (the plan itself keeps working and saving in the browser). The Share sheet has a folded **Share just one room or floor** section: pick a room or a floor and it makes a link that carries only that part (the plot and brief are left out); whoever opens it sees it on its own floor. Not done: syncing and conflict handling when you come back online, and a way to reach a person. Not tried on a real phone or by installing on a real device
- **Auto-furnish, furniture sets and layout suggestions** — in a room's **Furniture** section, **Auto-furnish this room** picks a set that suits what the room is called (bedroom, living, dining, study, kitchen, pooja, bathroom, balcony), falls back to a smaller one if it will not fit, and shows the plan with the pieces placed back to a wall and clear of doors, windows, stairs and walkways before anything is added; **Try another arrangement** cycles up to six, and **Add N pieces** puts them in as one undo step. **+ Add a set** opens the same dialog with 16 ready-made sets (Compact bedroom, Family living room and so on) and five colour styles (catalogue, modern, traditional, minimal, Scandinavian) that colour furniture only. It only adds: nothing already placed is moved or removed, a locked room is left alone, and a four-sided room is not supported (the dialog says so). A **Suggestions** list under the room's furniture offers gentle ideas (room beside the bed, in front of wardrobe doors, a blocked window, a missing piece for the room's use) and never changes anything itself; the sizes are rules of thumb. The catalogue has no side table, desk or armchair, so sets resize the table, wardrobe and chair. Not tried: dragging an auto-added piece on a real phone, dark mode, a screen reader
- **Wall by wall and finish by finish** — in **Walls of this room** (and on each inside wall's card, and in the popup when you double-click a wall in 3D) a **Wall height** control lowers one wall at a time: **Full**, **Half** or **Low** wall, or an exact height (up to the 3 m everything else is built to). The selected wall is tinted in 3D, a cutaway still cuts taller walls down, a door or window is kept within a lowered wall, a wall shared with a neighbour is mirrored only where the two cover each other end to end, and the shopping list, areas and measuring checklist use each wall's own height. A height is saved with the room (a wall at full height stores nothing, so old plans are unchanged). Colours now have a picker with a hex box, **R/G/B** boxes, a name and a code written next to the colour (kept as a note beside the hex, never in place of it, and shown only while the colour is exactly that hex), **Colour names** (32 plain names such as Cream and Sage green — not a paint maker's range and with no brand codes), **Recent** and **Favourites** (kept in this browser only) and **Use this wall colour in other rooms**; the names show on the shopping list. **Floor materials** is a gallery of 18 plain-named finishes (wood, tiles, stone, carpet) with a real preview each, which sets the room's floor finish and colour on this room, this floor or every room (marble, granite and Kota stone are drawn by pattern, not photographed). Not done: wall textures, furniture and countertop finishes, walls taller than 3 m, (a lowered wall now has a dotted **Low** mark on the plan, see the item after Columns); walking still cannot pass a half wall. Not tried: dark mode, the 3D view and wall popup on a phone held sideways
- **Layouts follow the screen, and the plan says where it is saved** — picking a room (from the list or the plan) scrolls the side panel to its settings under a heading that stays at the top, with a **Done** button that closes it; on a big screen the plan grows to fill its canvas (the zoom limit grows with the canvas) and keeps its zoom and middle when a phone is turned. On a phone held sideways the plan hint is one line that goes after your first touch, leaving a **Tips** button, and the sign-in button stays at the bottom of the dialog. Signed out, the top bar (from 1700 px) or the ⋯ menu says **Saved on this device** or **Not saved on this device**, the Save button's tooltip explains device versus account, and a one-time toast says if the browser refuses to store the plan. A bad link in **Open design** now gives one message, not two; the logo has no white box in dark mode; warm light is a cream beige, not orange; the printed sheet has a **Print, or save as PDF** button and a blocked pop-up gives a message, not an alert. Not tried: a real notched phone, an on-screen keyboard, a printer or PDF file, Safari or Firefox; the unit is still metres, yards, feet or inches (no centimetres, no 12'6" form), and from 1350 to 1699 px the save note is only a tooltip
- **Sun and lights in 3D** — the **Sun & lights** button beside **Views** opens a **Time** slider (6 am to 6 pm) with **Morning**, **Noon** and **Evening** chips that move the sun, its shadows and the sky colour. It follows the plan's north when that is set ("The sun is in the south-east, 35° up") and says plainly that it is only a guess when it is not; the model is simple (east at 6 am, south and 70° up at noon, west at 6 pm; no date, season or place). **Shadows** can be switched off to make the view lighter (they are on by default, as before); with the roof on, or on a walk, ceilings stop the sun so it comes in through windows and doorways only. **Night view** dims the sun and sky so a room with its light on glows (floor, ceiling lights, a glowing disc where a room has no fitting, window glass), with a real light, without shadows, in only the 3 (phone) or 4 (laptop) biggest lit rooms; each room's light can be switched off. The time, the shadows switch and which rooms are dark are kept in this browser (`homevision:light`, `homevision:roomlights`), not in the plan, the plan link or the file; Night view resets when you leave 3D. Not done: warmth per room, wall lights, a date or place. Checked in Chrome with software 3D, not on a real GPU or phone
- **Copy a design to try an option** — in **My designs**, **Copy…** on any saved design asks what to call the copy (filled in as "Plan A copy", or "Plan A copy 2" if that is taken) and adds it to the list as it was last saved, leaving the editor where it is; while a saved design is open, **Save as a copy…** saves the plan on screen, changes not yet saved included, as a new design and carries on editing the copy, so the original stays as you last saved it. Each copy is its own design, so Option A and Option B can be loaded, compared and shared separately. A short message says what was made. Tested against a mock of the database, not a live Supabase account
- **Share a plan with no account** — **Share** in the top bar makes a link that carries the plan itself (squeezed into the part after the "#", so no server or account is involved and the browser never sends it to the site): copy it, send it by WhatsApp or email, or use the phone's own share menu, with a short message already written and a name you can change. Whoever opens it lands on the plan in 2D and 3D, with "Sign in to save a copy"; their own work is untouched until they save one. The link holds the plan as it is when it is made, so later changes need a new link, and it cannot be switched off once sent (signed-in people can still share a design from My designs with a link that can be turned off). A plan with pictures on its walls drops them if they would make the link too long to send; a plan too big for any link says so and points to an account. "Open design" accepts these links too
- **Floor area** — an **Area** card in the side panel gives the carpet area (the floor you can walk on, inside the walls) and the built-up area (carpet plus all the walls, out to the outer face) for each floor and for the whole home, in the unit shown, with a "How these are worked out" note and the carpet of each room on the floor being edited. The walls are the ones the plan draws, so the figures follow wall thickness, walls switched off, partition walls and open areas; doors and windows are not taken out of the walls. The printed sheet lists the floor's carpet and built-up area under the room total. It measures the drawing, not a legal figure
- **Measurements on the plan** — the **↔** button above the zoom controls writes the house's overall width (along the top) and depth (down the left) outside it, and the length of every wall of the selected rooms just inside them; they follow a room as it is dragged, resized or turned (and so do the room names, which used to wait for the room to be let go), keep clear of the room names, and drop out of walls too short on screen to hold them. The choice is kept, and the saved picture carries the house's width and depth when they are showing (the printed sheet always does)
- **Print the plan with dimensions** — the ⎙ button on the 2D view opens a printable sheet (use the browser's print dialog to "Save as PDF"): the plan with each room's name, size and floor area written on it, the overall width and depth marked along its edges, and a table of rooms with the total area
- **An honest note on every picture of the plan** — HomeVision shows an idea; it is not a construction drawing, so the saved 2D picture, the saved 3D picture, the printed sheet and the email that goes with a share link all say so in one plain line ("measure on site and check every dimension with your architect before building or buying anything"), and so does the bar across the top of a plan someone has sent you. The wording is in one place, `constants/disclaimer.js`. The printed sheet also prints its totals once, at the end of the table, instead of at the foot of every page
- **Save the plan** — a button on the 2D view downloads the whole plan as a PNG (and 3D has "Save image" too)
- **Import from a photo (on hold)** — the top bar's "Import from photo" button only says "coming soon" for now. The code that will read a photo or scan of a floor plan with Google's Gemini and draft a room layout from it is kept in the project but not switched on, see [Photo import](#photo-import-on-hold) below
- **Several floors** — "Floors" in the sidebar: add a floor above (it starts as the outline of the floor below, with no furniture, doors or windows), switch between floors, remove one. The 2D plan edits one floor at a time with the floor below shown as a faint dashed guide; the 3D view stacks all the floors with a slab between them and a "Show" switch to hide the upper floors and look inside the lower ones. Walls, doorways and tidy-up work within each floor, and the walkthrough walks the floor you are on
- **Stairs** — add stairs to a room ("Stairs" in the sidebar) and pick a shape: straight, L-shaped (turning left or right at a landing), U-shaped (coming back alongside) or a spiral round a post; set which way it climbs and how wide it is, and drag it around the 2D plan — inside its room, into the next one, or outside the house, where it settles flush against a wall (it stays with its room, so it moves with it). It works in rotated rooms too. It climbs to the floor above, which gets an opening of the same shape (shown as a dashed guide on that floor's plan, and as a real opening in 3D). In the walkthrough you walk up and down between floors; the stairs are railed along their sides, so you can only get on and off at the ends
- **Works offline** — after one visit the app opens with no connection, 2D and 3D included (a service worker saves the app's own files; your work is already kept in the browser). Saving to your account and sharing still need a connection. A new version arrives the next time you're online
- **Installable on a phone** — "Add to Home Screen" opens HomeVision like an app, without the browser bars
- **Outside wall colour** — each room can have a different colour on the outside of its walls from the inside ("Outside wall colour" in the sidebar); where two rooms share a wall each side keeps its own room's colour
- **Real doors** — every doorway has a wooden door, standing open in the 3D view and drawn with its swing on the plan (once per shared doorway, in the room it swings into). Tick "Opens the other way" to swing it out of the room instead. A door right at the end of a wall is hung a little further in (or, failing that, at its other end), so the open leaf rests against the wall beside it instead of standing inside it. In the walkthrough every door starts shut and blocks its doorway: face a door and press E to swing it open (a button appears on touch screens), and press E again to shut it; it stays as you leave it, and an open door is something you can bump into. Doors on interior walls work the same way
- **Depth in 3D** — skirting boards, door and window frames with sills, and a soft shadow on the floor where it meets each wall, so rooms read as built rather than extruded
- **Floor finishes** — pick plain, wood planks, tiles or carpet for each room (tinted by its floor colour); the sample plan has tiles in the wet areas and kitchen, wood in the living areas and carpet in the bedrooms
- **Drawn like an architect's plan** — in 2D, walls are solid masonry at their real thickness (the same walls the 3D view builds, so two rooms share one wall), doors show their swing, and windows are drawn as three thin lines across the gap
- **Undo, redo and duplicate** — buttons in the top bar, or Ctrl/Cmd + Z undoes, Ctrl/Cmd + Shift + Z (or Ctrl + Y) redoes, and Ctrl/Cmd + D (or the sidebar button) duplicates the selected piece of furniture if one is selected, otherwise the selected room. A whole drag counts as one step, and the last 100 steps are kept
- **Save a 3D picture** — "Save image" in the 3D view downloads the current view as a PNG
- **Shareable design links** — "Share…" on a saved design (in "My designs") opens one share sheet: turn sharing on for a link anyone can open (and fork their own copy of) without needing an account, then Copy link (it says "Link copied"), send it by WhatsApp or email with a short message already written, or use the phone's own share menu. "Stop sharing" turns the link off again
- **Duplicate furniture, and a warning when it blocks a door** — each piece of furniture has a **Duplicate** button (in its size pop-up in the 2D and 3D views, and as ⧉ beside it in the room's furniture list) and Ctrl/Cmd + D copies the selected piece; the copy lands a hand's width along, stays inside the room, keeps the size, colour and turn, and is selected. A piece that stands in front of a door of a rectangular room is outlined in red dashes on the plan, and its size pop-up and its row in the room list say "In the way of the Main door" (the patch kept clear is as deep as the door is wide, up to a metre; a doorway with no door in it keeps a 0.9 m walkway). The sample home and the ready-made homes never trigger it. Not warned about: walkways between rooms, doors in interior walls, and rooms that are not rectangles
- **Finger-sized controls on a touch screen** — on a phone or tablet, every control you have to hit is at least 44 px to the touch: in the settings sheet and panel, dialogs and the top bar's menu the buttons, fields, drop-downs, sliders, tick boxes and the little × buttons are really that size; the top bar's own buttons (2D/3D, undo, redo, Save, ⋯) keep their look and get an invisible 44 px area around them, since the bar's height is fixed. Rows in the room list are real buttons too (reachable with the keyboard, read as buttons by a screen reader), 44 px high. A phone held sideways keeps its settings panel *under* the top bar, so the bar's ⋯ menu stays reachable while it is open. Checked with a browser script that taps around every control, in portrait and landscape, with the sheet, a doorway row, the menu and a dialog open
- **Nothing sits on top of anything else** — checked in a real browser at nine screen sizes (a 1366×768 laptop, 1024×700, a tablet, phones 390×844, 360×640 and 320×568, and sideways phones 844×390, 932×430 and 667×375) in the 2D plan, the 3D view and the walkthrough: every button can be reached and nothing is covered or off the screen. What that fixed: the phone's ⚙ button no longer sits on the walkthrough's **Run** button (it steps aside while you walk), the 3D view's Walk through / Save image buttons wrap clear of it on the narrowest phones, the top bar's ⋯ button no longer runs off the edge of a 320 px phone (the logo gives up its room), and the hint under the 2D plan is one short line that stays clear of ⚙, with the full list of gestures behind a **More tips** button (a list of its own, by mouse or by finger) instead of a paragraph lying over the plan; the walkthrough hint on a phone is shorter and a rounded card instead of an oval
- **The phone's settings sheet is easy to put away** — on a phone held upright, the sheet that rises from the bottom has a visible **×** (a full-size touch target) as well as folding away when its top bar is swiped down or tapped, or when you tap the plan above it; the top bar with 2D/3D, undo/redo, Save and the ⋯ menu stays bright and usable above the dimmed plan, so you can switch to 3D, undo or open the menu without closing the sheet first
- **Start over says what it costs, and what happened** — the box names what will go ("This replaces your plan (14 rooms on 2 floors) and clears undo", then whether it is kept only in this browser, saved in your account, has changes since the last save, or was never saved) and offers **Copy a link to this plan first**: a link that carries the plan, to paste into Open design later to bring it back (shown, selected, to copy by hand where the browser will not copy; too big a plan is told to use Save instead). After choosing, a short message at the top of the screen says "Started over with a blank plot / the sample home / the 3 BHK home" (it goes by itself after five seconds, or with its ×, and keeps clear of the plan's tool buttons on a phone)
- **A start screen on the first visit** — instead of dropping everyone into the sample home with a small tip, a first visit asks where to begin: **Start from a ready-made home** (the 1-4 BHK list below), **Start with a blank plot**, or **Explore the sample home** (also what closing the box with × does); **Upload my floor plan** is shown but greyed out, "Coming soon", since importing a photo or PDF is paused. It shows once (remembered in the browser; with site data blocked it simply shows each visit), and never to someone who opened a link to a plan, or whose browser already holds a plan of theirs. It is the same list of choices **Start over** offers later
- **Ready-made homes** — Start over → **A ready-made home** offers a furnished **1, 2, 3 or 4 BHK** (on a 20 × 30, 30 × 40, 40 × 50 and 40 × 60 ft plot), each card with a small drawing of the plan, the plot size, its area and its room count. Picking one replaces the plan you have open (designs saved to your account are not touched) with rooms that tile the plot, doors between them (open doorways where rooms run into each other), windows on the outside walls, and a bed and wardrobe in each bedroom, a sofa and table in the living room, a table and chairs in the dining room, all placed clear of the doors; after that it is an ordinary plan to change. Plots are written in feet whatever the unit, and shown in metres on a metric plan. Written as data in `src/constants/templates.js`
- **Slide a door or window along its wall on the plan** — click a wall to select it (a side of a room, or an interior wall) and each door and window on it gets a round handle, held a little way into the room on a short stem so it never sits under the room's own resize handle; drag it along the wall and the opening follows, staying wholly on the wall (a doorway two rooms share moves in both, whichever room's wall you select). The Start/End slider in the side panel still does the same, and on a phone the settings sheet that opens when you tap a wall needs folding away (× on the sheet, a swipe down on its top bar, or a tap above it) before the handles can be reached
- **Link controls, and a QR code, for a shared design** — in the Share sheet of a saved design (My designs → Share…), **Link works for** sets how long the link stays open (until you turn sharing off, or 1, 7 or 30 days from now; changing it again later counts from then), and says when it stops; an expired link shows nothing to whoever opens it ("…its link may have expired, been turned off…") and the sheet offers to switch it back on, and turning sharing off and on again always starts a fresh link with no end date. It also says how many times the link has been opened and when last — only counted, nobody is named — and the opens do not move the design to the top of My designs or change its "last saved" time. **Show a QR code to scan** shows a code for the link, with **Download QR code** (a PNG), and the printed sheet carries the same code, with the link, whenever the design being edited is a saved design whose link is on and has not expired. Links made with **Share** in the top bar (which carry the plan itself) have none of this: they cannot expire, be counted or be switched off, and are too long for a scannable QR code. All this needs the latest `supabase/schema.sql` run in Supabase (three new columns, and the lookup function now enforces the end date and counts the opening); until it is, the sheet says so, offers no expiry, and sharing carries on as before
- **3D house viewer** — the same house rendered in Three.js, walls cut out around doors/windows, auto-centered on the grid regardless of where rooms sit in 2D space
- **First-person walkthrough** — hit "Walk through" in the 3D view to drop to eye height and roam the house: tap or click the floor to walk there (any key, the joystick or a look-drag stops it), drag to look, WASD or arrow keys to walk (Shift to run), scroll (or pinch) to zoom the view in or out, or use the on-screen joystick on touch screens (push further to walk faster, and tap Run to run). Walls, interior walls and furniture block you; doorways let you through and windows don't
- **Walkthrough from the front door, with a map and full screen** — with nothing selected, **Walk through** starts you just inside the house's front door (the Main door if there is one, otherwise the outer door lowest on the plan), facing in, with "At the entrance" under the room's name for a few seconds; with a room selected it still starts in that room, and a floor with no outside door starts in its first room. The room you are in is named at the top left, and a small map of the floor you are on (rooms in their floor colours, you as a dot with a cone for the way you face) sits in a corner clear of the joystick, Run and door buttons: tap or click another room on it to go there, and hide or show it with **Map** or **M** (the choice is kept in this browser). **Full screen** (or **F**) fills the screen with the walk, without the editor; the first Esc leaves full screen and the next leaves the walk, and the button is not offered where the browser has no full screen (iPhones). On a phone held upright, the Open the door button sits above Run, no longer over the joystick. Checked in Chrome for overlaps at eight window sizes, not on real phones
- **Lighting** — one navbar button: neutral, warm or cold light in the 3D view and walkthrough, and dark mode (applied across both views; at night a soft lamp, tinted to match, goes with you in the walkthrough so rooms stay visible)
- **Mobile-friendly** — touch pinch-to-zoom and pan on the 2D canvas (no zoom buttons on touch screens — just a reset-view button — and a thin margin so the plan fills the screen), a 3D view that frames the whole house to fit the screen, a bottom-sheet properties drawer and collapsed navbar menu on small screens (including phones held sideways), clear of notches and home bars, with fields sized so iOS doesn't zoom in on them and popups that stay on-screen. Turned sideways, the properties panel slides in from the right beside the plan, the top bar slims down, and the walkthrough gets a smaller joystick and a Run button

  How the layout follows the screen (all the sizes are in one place, `src/constants/breakpoints.js`):

  | Layout | When | What you get |
  |---|---|---|
  | Phone, upright | width up to 760 px | The top bar shows 2D/3D, undo, redo and Save, the rest behind ⋯. Room settings are a bottom sheet. At 350 px and under the logo is dropped. |
  | Phone, sideways | touch and height up to 500 px (844×390, 932×430, 667×375) | A slimmer bar, settings in a side panel, a one-line hint, tools in two columns. Chosen by height, not width. |
  | Tablet | 761 px and up, touch | The desktop layout with finger-sized controls. The panel stays narrow (280 px). |
  | Small laptop | 761 px up to 1350 signed out, 1496 signed in, 1616 signed in with a public design open | The desktop layout with the bar's buttons folded into ⋯; Save is always visible. |
  | Laptop | from those widths | Everything across the bar. Panel 280 px, 360 px from 1200 px. |
  | Desktop | from 1600 px | The panel in two columns: the rooms, then the selected room's settings. |
  | Big desktop | from 1700 px | The bar also shows a one-line plan hint and where the plan is kept. |

  Not part of the table and left as separate rules: touch-only rules (44 px targets, 16 px fields) are `(pointer: coarse)` blocks in `index.css`; the dialog's sticky button is a `(pointer: coarse) and (max-height: 500px)` block; `designGrid.css` uses `(max-width: 600px), (max-height: 500px)`; the printed plan pack uses `(max-width: 720px)`; hover aids use `(hover: hover) and (pointer: fine)`; a few components ask `matchMedia('(pointer: coarse)')` or read `window.innerWidth` directly.
- **Switch views** — jump between the 2D plan and 3D view with one click
- **Crash recovery** — an error boundary catches render crashes instead of showing a blank page, with options to retry or reload

## Tech stack

| Part | Technology |
|---|---|
| UI framework | React + Vite |
| 3D engine | Three.js via React Three Fiber |
| 3D helpers | Drei (orbit controls, lighting, grid) |
| 2D editor | Konva.js via react-konva (Konva is pinned to 10.3.3: from 10.4.0 on, dragging with one finger on a touch screen does nothing, and the browser test covers it, so try a newer one only after `npm run e2e` passes) |
| Color picker | react-colorful |
| State management | Zustand |
| Accounts & saved designs | Supabase (Postgres + Auth) |
| Photo import (on hold) | Vercel serverless function calling Google Gemini |
| Hosting | Vercel (headers and caching in `vercel.json`) |
| Testing | Vitest + React Testing Library |
| Linting | oxlint |

## Getting started

### 1. Install dependencies
```bash
npm install
```

### 2. Start the dev server
```bash
npm run dev
```

### 3. Open in browser
Visit `http://localhost:5173`

Other scripts: `npm run build` (production build), `npm run preview` (preview the build), `npm run lint` (oxlint), `npm test` (run the Vitest suite), `npm run e2e` (a real browser walks through the built app: run `npm run build && npm run preview` first, see [`e2e/smoke.mjs`](e2e/smoke.mjs)).

## Set up accounts & saved designs (optional)

Everything else in the app works with zero setup. Accounts and saved designs are backed by
[Supabase](https://supabase.com) and only need configuring if you want that feature:

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the SQL editor in your project and run [`supabase/schema.sql`](supabase/schema.sql) — it creates the `designs` table, its row-level security policies (each user can only see/edit their own) and the `get_public_design` function that serves shared links one design at a time. Re-run it after updating the app: older copies let anyone list every public design.
3. In **Project Settings → API**, copy the **Project URL** and **anon public** key.
4. Copy `.env.example` to `.env.local` and fill in those two values:
   ```bash
   cp .env.example .env.local
   ```
5. Restart the dev server (`npm run dev`) so Vite picks up the new env vars.

Without this, "Sign in" and "My designs" still appear in the navbar, but open a panel explaining
how to connect Supabase instead of a working form — the rest of the app is unaffected.

## Photo import (on hold)

Not switched on yet: the top bar's "Import from photo" button opens a "coming soon" note, and nothing in the app opens the real dialog. The pieces are kept — the dialog ([`ImportPhotoModal.jsx`](src/components/ui/ImportPhotoModal.jsx)), the code that turns what Gemini finds into rooms ([`importLayout.js`](src/utils/importLayout.js)) and the function below — so that switching it on means putting `<ImportPhotoModal />` back in place of that note in [`Navbar.jsx`](src/components/ui/Navbar.jsx). The rest of this section is how it is set up.

Photo import runs through one serverless function, [`api/analyze-layout.js`](api/analyze-layout.js), on Vercel. It needs a Google Gemini API key kept **on the server only**:

1. Create a key at [Google AI Studio](https://aistudio.google.com/).
2. In your Vercel project, add it under Settings → Environment Variables as `GEMINI_API_KEY` (do not prefix it with `VITE_`: anything with that prefix is put into the browser bundle).
3. The function checks the caller's Supabase sign-in, so the Supabase variables above must be set there too (it reads `SUPABASE_URL` / `SUPABASE_ANON_KEY`, falling back to the `VITE_` ones).

Each signed-in person can import about ten photos an hour (a best-effort limit kept in memory on each server instance). Without the key, the rest of the app is unaffected and the import shows an error.

## Hosting notes

`vercel.json` sets the security headers (a strict Content-Security-Policy that allows only the app's own files and your Supabase project, plus `nosniff`, framing and referrer rules) and long-lived caching for the build's hashed files. The font and the 3D lighting file are kept with the app (`src/assets/fonts`, `public/env`), so the page makes no requests to other websites. If you add a new outside service, add its address to the policy there.

## Project structure

```
src/
├── components/
│   ├── 3d/
│   │   ├── HouseViewer.jsx      # 3D canvas/scene, camera, grid, color picker popup + eyedropper
│   │   ├── Room3D.jsx           # A single room in 3D (walls, floor, ceiling, door/window cutouts, furniture)
│   │   ├── WallCutSlider.jsx    # The Walls slider over the 3D view (dollhouse cutaway)
│   │   ├── ViewsControl.jsx     # The Views button, its panel and the saved angles (utils/cameraViews.js, savedViews.js)
│   │   ├── LightControl.jsx     # The Sun & lights button and its panel: time of day, shadows, Night view, a light in each room
│   │   ├── RoomBeams3D.jsx      # A room's beams as boxes just under the ceiling in the 3D view
│   │   ├── SceneLights.jsx      # The sky, sun, fill light and backdrop of the 3D view, from those choices
│   │   ├── RoomLights.jsx       # Night view's rooms: tells each room if it is lit, and holds the few real lights (roomLightContext.js is what a room needs to know)
│   │   ├── RoomColumns3D.jsx    # A room's columns in the 3D view
│   │   ├── CameraRig.jsx        # Glides the camera to a chosen angle
│   │   ├── FloorControls.jsx    # The Show chips, Just this floor and the Spread slider
│   │   ├── FloorLift.jsx        # Lifts the floors apart and hangs their name tags (utils/floorSpread.js, floorLabel.js)
│   │   ├── RoofControl.jsx      # The Roof choice over the 3D view: Off, Flat roof, Terrace
│   │   ├── FurnitureParts.jsx   # Draws a piece of furniture's 3D model from boxes and cylinders
│   │   ├── Roof3D.jsx           # The roof's surface and edge wall in 3D (a few draw calls)
│   │   ├── Plot3D.jsx           # The ground patch and kerb of the plot in 3D
│   │   ├── OptionalEnvironment.jsx # The soft reflected lighting, loaded in the background so a slow or blocked download never blanks the 3D view
│   │   ├── QuietBoundary.jsx       # Shows nothing (rather than crashing the page) if what it wraps fails
│   │   ├── FirstPersonControls.jsx # Walkthrough camera: keyboard/touch movement, look, collisions each frame
│   │   ├── WalkHud.jsx          # Walkthrough room name, Map and Full screen buttons, the M and F keys, jump-to-room
│   │   ├── WalkMinimap.jsx      # The walkthrough's map of the floor: you, your heading, tap a room to go there
│   │   ├── DoorLeaf.jsx         # A door in 3D: open in the orbit view, shut until you come near in the walkthrough
│   │   ├── walkerPresence.js    # Where the walker is, shared with the scene so doors know when to open
│   │   ├── WalkJoystick.jsx     # Touch joystick for walking: push further to go faster
│   │   └── WalkOverlay.jsx      # Walkthrough on-screen layer: drag-to-look, controls hint, Exit, Run button
│   ├── editor/
│   │   ├── FloorPlanEditor.jsx  # 2D top-down floor plan view (drag, resize, rotate, snapping, grid and guides, multi-select, furniture, pinch/pan/zoom)
│   │   ├── EmptyPlanCard.jsx    # "Your plot is empty": the quick-add rooms for a blank plan
│   │   ├── PlanHint.jsx         # the one-line hint under the plan, and the "More tips" list behind it
│   │   ├── PlanKey.jsx          # the scale bar and the compass (which way is north) in the plan's top-left corner
│   │   ├── PlotBoundary.jsx     # The dashed plot line and its label on the 2D plan
│   │   ├── StructureMarks.jsx   # Columns and the load-bearing stripes and labels on the 2D plan
│   │   ├── LowWallMark.jsx      # The dotted Low mark and its height on a lowered wall in the 2D plan (utils/lowWallMark.js places it)
│   │   ├── PlanContextMenu.jsx  # The right-click menu on the plan (what it offers is in utils/planMenu.js)
│   │   ├── HoverAid.jsx         # The soft highlight on what the mouse points at (utils/hoverAid.js, hoverShapes.js); never in exports
│   │   ├── ShortcutsHelp.jsx    # The list of keyboard shortcuts, opened with ? (open state in store/useShortcutsHelp.js)
│   │   ├── SnapAids.jsx         # The 2D grid and alignment guide lines (editing aids, left out of exports)
│   │   ├── FurniturePlanArt.jsx # Draws a piece of furniture's 2D drawing on the plan
│   │   ├── GridOptions.jsx      # The grid button's icon and the "Snap to" size choice
│   │   ├── RoomLabels.jsx       # Each room's name and size written on the 2D plan, at a readable size at any zoom
│   │   ├── DimensionLines.jsx   # The house's width and depth, and the selected rooms' wall lengths, drawn on the 2D plan
│   │   └── RoomFlash.jsx        # The brief highlight that fades over a room just added
│   ├── ui/
│   │   ├── Navbar.jsx           # Top bar: 2D/3D toggle, unit toggle, lighting menu (warm/cold/neutral light, dark mode), the Save button, account controls (the rest collapses to a menu on phones and below ~1400 px)
│   │   ├── Sidebar.jsx          # Room list, color/size/rotation controls, doors/windows/interior walls, furniture (a bottom-sheet drawer on mobile)
│   │   ├── WallThickness.jsx    # The Walls card and the per-room thickness picker
│   │   ├── PlotCard.jsx         # The Plot card in the side panel
│   │   ├── LightAirCard.jsx     # The Light and air card and its hints dialog
│   │   ├── VastuCard.jsx        # The optional Vastu card (off until asked for)
│   │   ├── SetNorthPrompt.jsx   # The Set north first prompt the two cards show when north is not set
│   │   ├── CollapsibleSection.jsx # A side-panel part that folds to a chevron heading (a real button); the choice is kept per part (utils/sectionState.js)
│   │   ├── ColourNote.jsx       # The hidden "Currently light blue (#8ecae6)" text a colour swatch points at (utils/colourName.js)
│   │   ├── PositionFields.jsx   # Typed Left/Top boxes for a room and From-left-wall/From-top-wall for furniture (utils/typedLength.js)
│   │   ├── BriefCard.jsx        # The For your architect card: the brief, the measuring checklist and the plan pack
│   │   ├── BriefDialog.jsx      # The brief form (14 plain questions, saved as you type)
│   │   ├── MeasureChecklist.jsx # The measuring checklist to tick off on site
│   │   ├── QuantitiesDialog.jsx # The Shopping list and quantities dialog
│   │   ├── CostEstimateDialog.jsx # The Cost estimate dialog: your rates, the range by room, inclusions and exclusions (CostParts.jsx holds its pieces)
│   │   ├── Structure.jsx        # The Structure card (columns) and the Load-bearing — do not move ticks
│   │   ├── HelpDialog.jsx       # The Help window: a search box over the local answers, each with an Open it for me button (answers in constants/helpTopics.js)
│   │   ├── FurnishCard.jsx      # The Auto-furnish this room and + Add a set buttons and their dialog (FurnishPreview.jsx draws the plan in it)
│   │   ├── WallHeight.jsx       # The Wall height control: Full, Half, Low or an exact height, for a room wall, an inside wall or the 3D wall popup
│   │   ├── ColourPicker.jsx     # The colour picker: hex, R/G/B, name and code, plain colour names, recent and favourites
│   │   ├── MaterialLibrary.jsx  # The Floor materials gallery: 18 finishes with a canvas preview each
│   │   ├── SuggestionsCard.jsx  # The gentle Suggestions list under a room's furniture
│   │   ├── InstallApp.jsx       # The Install HomeVision button, and the Add-to-Home-Screen steps for an iPhone
│   │   ├── OfflineNote.jsx      # The small note shown while the device is offline
│   │   ├── Tooltip.jsx          # A small tooltip with the shortcut key, for mouse hover and keyboard focus only
│   │   ├── Tour.jsx             # The first-run tour's cards (steps in utils/tourSteps.js, placement in utils/tourPlacement.js)
│   │   ├── RoomJoinSplit.jsx    # Join a neighbour / Split in two panels in the room editor, and the join panel for two selected rooms
│   │   ├── StairsSection.jsx    # The sidebar's Stairs controls: shape, direction, width, length
│   │   ├── Modal.jsx            # Shared centered-dialog wrapper (used by the auth/designs panels)
│   │   ├── AreaSummary.jsx      # The Area card: carpet and built-up per floor and for the whole home, and how they are worked out
│   │   ├── StartOverModal.jsx   # Start over: a blank plan or the sample home
│   │   ├── OpenDesignModal.jsx  # Paste a plan link, a shared design link (or bare id) to open someone else's design
│   │   ├── SaveButton.jsx       # The top bar's Save: offers a free account when signed out, shows Saving… / Saved 2:41 pm when signed in
│   │   ├── SharedDesignBanner.jsx # Shown when viewing a design via share link; lets the visitor save their own copy
│   │   ├── DimensionInput.jsx   # Number input for exact width/depth/height, clamped on blur
│   │   ├── FurnitureCatalog.jsx # Furniture presets as little cards (colour, name, size), shared by the sidebar and the 3D view's add-furniture picker
│   │   ├── CustomItemForm.jsx   # The Custom item form (name, width, depth, height) in the furniture list
│   │   ├── OpeningRows.jsx      # The rows of doors, windows and pictures on a wall, shared by the sidebar and the 3D wall popup
│   │   ├── PopupParts.jsx       # What the small pop-up panels share (furniture size, wall length, add furniture, wall editor)
│   │   ├── uiStyles.js          # Styles shared by the pop-up panels, dialogs and buttons
│   │   ├── Toasts.jsx           # The short message that says what just happened (from store/useToastStore.js)
│   │   ├── StartScreen.jsx      # The first-visit "where would you like to begin?" screen; once closed it stays closed (remembered in the browser)
│   │   └── ImportPhotoModal.jsx # Photo import's dialog — kept, but nothing opens it yet (see "Photo import")
│   ├── auth/
│   │   ├── AuthModal.jsx            # Sign in / create account form (or a Supabase setup hint if unconfigured)
│   │   ├── KeepPlanPrompt.jsx       # The Your plan is still here dialog after signing in or up
│   │   ├── DesignsPanel.jsx         # Save the current design, and open My designs (the grid below)
│   │   ├── DesignGrid.jsx           # My designs as cards: search, sort, empty / loading / error states
│   │   ├── DesignCard.jsx           # One saved design: picture, area, last edited, share status; rename, copy, share, delete in the card
│   │   ├── designGrid.css           # The grid's layout: columns on a laptop, one row per design on a phone
│   │   ├── CopyForm.jsx             # Asks what to call a copy of a design, then makes it
│   │   ├── PasswordField.jsx        # A password box with a Show button (aria-pressed, 44 px on touch)
│   │   ├── ForgotPasswordForm.jsx   # Asks for an email and sends the reset link; the same answer for every address
│   │   ├── NewPasswordForm.jsx      # New password + type it again, each with Show; used after a reset link and in Account
│   │   ├── AuthLinkHandler.jsx      # What opens when an email link returns: Choose a new password, or "This link doesn't work"
│   │   ├── AccountModal.jsx         # Account: email, download all designs, change password, delete account
│   │   ├── DownloadDesignsSection.jsx # Download all my designs: what is in the file, progress, plain failure
│   │   ├── ChangePasswordSection.jsx # Account's Change my password (the new-password form)
│   │   ├── ShareSheet.jsx           # One place to send a design from: copy link, WhatsApp, email, the phone's share menu; turn sharing on or off
│   │   ├── ShareActions.jsx         # The link field and the ways to send it (copy, WhatsApp, email, the phone's share menu), used by both share sheets
│   │   ├── PlanLinkSheet.jsx        # Share this plan with no account: a link that carries the plan itself, and what such a link cannot do
│   │   ├── PartShare.jsx            # Share just one room or floor: a folded section of the Share sheet (the part is cut out by utils/planPart.js)
│   │   └── DeleteAccountSection.jsx # Account deletion (shown in Account), gated behind typing a confirmation word
│   └── ErrorBoundary.jsx        # Catches render crashes, offers retry/reload instead of a blank page
├── store/
│   ├── useHouseStore.js         # Central data store (all rooms, walls, doors, windows, furniture live here)
│   ├── useAuthStore.js          # Signed-in user + sign up/in/out/delete, reset and change password, backed by Supabase Auth
│   ├── useGridStore.js          # Grid on/off and snap size, kept in the browser
│   ├── useRoofStore.js          # The roof choice, kept in the browser
│   ├── usePeopleStore.js        # The show or hide people switch, kept in the browser
│   ├── usePlanPromptStore.js    # Asks for the keep-your-plan dialog, and says whether the plan on screen is only in this browser
│   ├── useTourStore.js          # The first-run tour: when it starts, where it is, and the seen mark (utils/tourFlag.js)
│   ├── useHelpStore.js          # Whether the Help window is open, and what it is searching for
│   ├── useInstallStore.js       # The browser's install offer, kept until the Install button is pressed
│   ├── useColourStore.js        # Recent and favourite colours, kept in the browser
│   ├── useColumnStore.js        # Which column is picked
│   ├── useLightStore.js         # Sun time, shadows, Night view and each design's rooms with their light off, kept in the browser
│   ├── installAutosave.js       # Saves the house to the browser shortly after each edit (skipped while viewing a shared design)
│   ├── useAutosaveStatus.js     # Whether the last save to this browser worked (for the Saved on this device note)
│   └── useDesignsStore.js       # Saved-design list + save/load/delete/share against Supabase
├── lib/
│   └── supabaseClient.js        # Supabase client (null if VITE_SUPABASE_* env vars aren't set)
├── hooks/
│   ├── useMediaQuery.js         # Live-updating `matchMedia` hook the two below are built on
│   ├── useIsMobile.js           # True on phones in either orientation — drives the mobile layouts above
│   ├── useFullscreen.js         # Full screen for the walk, left again when it ends
│   ├── useDesktopPanel.js       # How wide the side panel is on a computer: 280, 360 from 1200 px, two columns from 1600 px
│   ├── useWalkPlace.js          # Which floor and room the walker is in, a few times a second
│   ├── useElementWidth.js       # An element's width, kept up to date (lays out the walk's top row)
│   ├── useIsLandscapePhone.js   # True on a phone held sideways — side panel, slim bar, compact tips
│   ├── useIsTouchScreen.js      # True when the main pointer is a finger (pinching zooms, so the zoom buttons are left out)
│   ├── useDeleteSelectionShortcut.js # Backspace/Delete removes the selection after a confirmation
│   ├── usePlanKeys.js           # Arrow-key nudging, Tab through the rooms, G and ? on the plan
│   ├── useWhenSeen.js           # Calls back once when an element first scrolls into view
│   ├── useNow.js                # The time now, looked at again every minute
│   ├── useOnline.js             # Whether the device is online, kept up to date
│   └── useEditShortcuts.js      # Ctrl/Cmd + Z / Shift+Z / Y / D: undo, redo, duplicate furniture or room
├── constants/
│   ├── floors.js                # The floor finishes a room can have
│   ├── floorPlan.js             # Shared 2D scale/padding constants (editor <-> store)
│   ├── levels.js                # Floors: a room's level, floor heights, how many levels a house has
│   ├── lshape.js                # L-shaped room edge/wall-key geometry
│   ├── quad.js                  # Four-sided (freeform) room corners: the keys, and the starting rectangle
│   ├── disclaimer.js            # The "not a construction drawing" wording used on saved pictures, the printed sheet, share emails and the shared-plan bar
│   ├── helpTopics.js            # The 30 Help answers, each with the words it is found by and what Open it for me does
│   ├── furnitureSets.js         # The named parts, the 16 furniture sets and the five colour styles
│   ├── paintColours.js          # The 32 plain colour names (no brand, no codes)
│   ├── breakpoints.js           # The screen sizes the layout changes at, documented in one place (the table under Mobile-friendly)
│   ├── materials.js             # The 18 floor finishes in four groups, with the colour and pattern each sets
│   ├── openings.js              # The named doors and windows (main door, bedroom door, open doorway, sliding window, French window…): usual sizes in metres and in feet, the usual sill
│   ├── roomKinds.js             # The rooms a blank plan offers (living room, bedroom, kitchen, toilet): names, usual sizes, numbering
│   ├── environment.js           # Where the 3D view's soft reflected lighting file lives (public/env)
│   ├── initialLayout.js         # The sample house the app opens with (a 3-bedroom flat redrawn from its plan)
│   ├── templates.js             # The ready-made 1-4 BHK homes (rooms on a grid of feet, doors, windows, furniture) and `buildTemplate`, which turns one into rooms
│   ├── furniture.js             # Furniture presets (type, size, color) offered in the sidebar, grouped, with search words
│   ├── furnitureExtras.js       # The custom item, people for scale and outside pieces in the catalogue
│   └── furnitureFittings.js     # The 14 added pieces: size, search words, 2D drawing, 3D model, wall or ceiling mounting
├── utils/
│   ├── roomGeometry.js          # Drag-snap math for the 2D editor
│   ├── quadGeometry.js          # Corner-dragging for four-sided rooms, plus room outline and wall-angle helpers for every shape
│   ├── boundaryWallGeometry.js  # Changing a room's own wall by typing its length (plain, L-shaped and four-sided rooms)
│   ├── houseBounds.js           # The box round the whole house (stairs standing outside it count), for framing the view
│   ├── roomPlacement.js         # Where and how big a new room starts: a tidy size, in free space nearest the view
│   ├── roomAdjacency.js         # Which plain rooms sit flush edge to edge, so a shared doorway stays in step
│   ├── wallGeometry.js          # 3D wall/opening layout math (rect, L-shaped and four-sided rooms, mitred corners)
│   ├── roomLabels.js            # Where each room's name and size go on the 2D plan, and what fits at the current zoom
│   ├── areas.js                 # Room area, and the carpet and built-up area of a floor and of the whole home (walls taken from the wall plan)
│   ├── dimensionLines.js        # Each wall's length and where it is written, the house's overall size, and which labels fit at the current zoom
│   ├── qrCode.js                # A QR code for a link: its squares, and a PNG of them (the library that works them out loads only when one is wanted)
│   ├── shareExpiry.js           # How long a shared design's link works and what the owner is told: the choices, whether it is live or expired, the words
│   ├── planSheet.js             # The printable plan sheet: room areas and sizes, dimension lines, label layout, the page itself
│   ├── footnote.js              # A line of small print along the foot of a saved picture (wraps to the picture's width)
│   ├── tidyRooms.js             # "Tidy up": nudges rooms that are a few cm off into line with their neighbours
│   ├── floorTextures.js         # Wood / tile / carpet floor patterns, drawn once on a canvas and tinted by the floor colour
│   ├── mergeGeometries.js       # Joins a wall's many boxes into one geometry, so 3D needs far fewer draw calls
│   ├── contactShadow.js         # The soft floor shadow strip drawn beside each room-facing wall in 3D
│   ├── lighting.js              # The colour of the light in 3D: neutral, warm or cold, each with a day and a night (dark mode) version
│   ├── doorLeaf.js              # The door itself: which room draws a shared doorway's door (and a shared window), and the leaf's size
│   ├── doorSwing.js             # How a door swings open as you walk up to it and shuts behind you (the maths)
│   ├── sharedWalls.js           # Where a four-sided or rotated room's wall lies flush against a neighbour's, so the two share one wall
│   ├── sharedDoors.js           # Finds the wall flush against a room's wall (any shape or turn) and carries a door's place across
│   ├── sharedOpenings.js        # Doorways and windows in a wall two rooms share: one opening through both halves, kept in step
│   ├── doorInteraction.js       # Which door the walker is at, for opening and shutting it with the E key
│   ├── wallTrim.js              # Skirting boards, door/window frames and sills as plain boxes, for the 3D walls
│   ├── saveStatus.js            # The words beside the Save button: Saving…, Saved 2:41 pm, Unsaved changes, Couldn't save
│   ├── autosave.js              # Reads/writes the house kept in the browser (localStorage), guarded against full/blocked storage
│   ├── wallPlan2d.js            # The planned walls as flat rectangles for the 2D plan, plus door-swing arcs
│   ├── wallPlan.js              # Plans every room's walls together: one shared wall between rooms, clean corners, no overlaps
│   ├── cameraFit.js             # Where to put the 3D camera so the whole house just fits the screen
│   ├── roofPlan.js              # Where the roof goes: each floor's open part (rooms above and stairs taken away) and its edge wall
│   ├── roofGeometry.js          # The roof's plan as 3D shapes, joined into a few geometries
│   ├── roomSplitMerge.js        # Join two rooms into one / split one in two: geometry, doors, windows and furniture carried over, plain-language refusals
│   ├── plot.js                  # The plot: size, position, sides, which rooms are outside it, the open space left, and the wording
│   ├── furnitureMount.js        # Wall and ceiling mounting: height, whether it blocks the floor, placement against a wall
│   ├── furnitureSearch.js       # Search and grouping for the furniture list
│   ├── furnitureOutside.js      # Outside pieces (car, tree, gate, wall): where they go, kept with a ground-floor room, not held inside the room
│   ├── customItem.js            # The Custom item form's checks and limits; furnitureLabel.js fits its name to its box
│   ├── wallThickness.js         # Wall thickness limits, presets, plan-wide and per-room setting
│   ├── wallKinds.js             # Which stretches of a wall are outer and which have a room beside them
│   ├── plannable.js             # Which rooms get wall strips (moved out of wallPlan.js)
│   ├── cutaway.js               # The cut height (cleaning, limits) and how a lowered wall trims its frames, glass and pictures
│   ├── wallSolids.js            # Splits a wall into solid boxes around its doors and windows, up to the wall top or the cut
│   ├── joystick.js              # Joystick math: thumb offset -> walk/strafe speed, dead zone, knob position
│   ├── stairs.js                # Stairs (straight, L, U, spiral): their parts, how high they are at a point, the openings they make, their edges and rails
│   ├── walkLevels.js            # Walking between floors: which floor you are on and the ground height under you
│   ├── walkPlaces.js            # Which room a spot is in, a roomy spot in a room, and the front door to start at
│   ├── planAtRisk.js            # Whether the plan on screen exists only in this browser (so it must be asked about before it is replaced)
│   ├── compass.js               # Compass directions from north (never guessed when north is not set)
│   ├── roomUse.js               # What a room is for, read from its name
│   ├── outsideOpenings.js       # Which walls face outside, and the windows and doors in them
│   ├── daylight.js              # The light and air hints
│   ├── vastu.js                 # The optional Vastu checks
│   ├── sectionState.js          # Which side-panel parts are folded away (localStorage `homevision:sections`)
│   ├── colourName.js            # A hex colour in plain words ("light blue") for screen readers
│   ├── walkMinimap.js           # Fits a floor into the map's box and draws it, with you on it
│   ├── fullscreen.js            # The full screen API with Safari's older names, and the Escape rule
│   ├── walkSteering.js          # Tap-to-walk: where a tap lands on the floor, and how to turn and step toward it
│   ├── walkGeometry.js          # Walkthrough collision math: walls/doors/furniture as segments, push-out + sliding
│   ├── interiorWallGeometry.js  # Interior wall drag/stretch/snap math
│   ├── furnitureGeometry.js     # Corner-drag resize math for furniture
│   ├── clearance.js             # Is a piece of furniture standing in front of a door? (the patch a door needs clear)
│   ├── snapGrid.js              # Grid steps by unit, grid snapping and line spacing
│   ├── snapRooms.js             # Snapping a dragged room or edge to rooms and the grid, and the guides
│   ├── designsFile.js           # All saved designs as one JSON file, each in the plan-file form plus lastEdited
│   ├── authLink.js              # What a Supabase email link left in the address (reset link or expired link)
│   ├── authMessages.js          # Supabase errors as plain words; the one answer for "check your email"
│   ├── passwordRules.js         # The one new-password rule (6 characters)
│   ├── designNames.js           # The name for a copy of a design ("Plan A copy", "Plan A copy 2"…)
│   ├── designList.js            # Search, sort and the words for a design card (edited, share status, rooms)
│   ├── designSummary.js         # What a card shows of a saved design, worked out from its rooms: area, rooms, floors, the drawing
│   ├── planFile.js              # The plan as a downloadable JSON file, and reading one back safely
│   ├── planKey.js               # North (degrees, or not set) and the scale bar's round length; draws both onto a saved picture
│   ├── konvaSvg.js              # Turns what is drawn on a Konva layer (rectangles, lines, circles, arrows) into SVG elements
│   ├── planSvg.js               # The 2D plan as one SVG drawing to scale: room writing, overall sizes, scale bar, north, title, small print, units written in
│   ├── planExport.js            # How the Share sheet asks the 2D editor to save the drawing (the editor registers itself while it is on screen)
│   ├── planDxf.js               # The floor as a layered DXF (release 12, millimetres, true scale) for CAD tools, and downloading it
│   ├── outlineUnion.js          # Joins touching and overlapping polygons into clean outline loops (used for the DXF's walls)
│   ├── pictureGeometry.js       # Moving and resizing a wall picture by dragging it or one of its corners
│   ├── viewFit.js               # Pan/zoom that frames every room in the 2D canvas
│   ├── wheelZoom.js             # How much a wheel or trackpad event zooms the plan by, and the limits of one zoom gesture
│   ├── popupPosition.js         # Keeps 2D/3D popups inside the view, even on a short phone screen
│   ├── pointerPosition.js       # Reads clientX/Y from either a mouse or touch event
│   ├── doubleTap.js             # Tells a double-tap or double-click from two separate taps (2D: double-tap empty space, then drag to select rooms)
│   ├── units.js                 # Meters <-> feet conversion/formatting for display
│   ├── shareLink.js             # Builds a design's shareable URL
│   ├── planLink.js              # Packs a plan into a link (#plan=…) and opens one again, checked like any design from outside
│   ├── shareMessage.js          # The short message that goes with a share link, and the WhatsApp and email addresses that carry it
│   ├── sanitizeRooms.js         # Validates a loaded design (saved or shared) before it reaches the editor
│   ├── storedPlan.js            # What a saved design keeps in its rooms column: the rooms, or {rooms, north, cutHeight, plot} once any of them is set
│   ├── imageResize.js           # Shrinks uploaded pictures/photos in the browser before they're stored or sent
│   ├── importLayout.js          # Photo import: turns the rooms the AI found into full HomeVision rooms (kept for when import is switched on)
│   ├── keyboardTarget.js        # Shared checks for keyboard shortcuts: typing in a field, dialog open
│   ├── nudge.js                 # Nudge step sizes by unit and grid, and the move itself; roomOrder.js is the reading order for Tab, menuPosition.js keeps the menu in the window, deleteSelection.js is the delete shared by the key and the menu
│   ├── brief.js                 # The brief's questions, limits and cleaning (plain text only), and the check that two briefs are the same
│   ├── measureList.js           # What to measure on site, and the doors and windows schedule
│   ├── packHtml.js              # Writes the plan pack's page (and the checklist's) as HTML to print
│   ├── quantities.js            # The counting behind the shopping list and bill of quantities; quantitiesFile.js is its spreadsheet (CSV), quantitiesHtml.js its printed tables
│   ├── roomQuantities.js        # The plan counted room by room (adds up to the shopping list); costRates.js keeps your rates in the browser and converts per m² to the shown unit
│   ├── structure.js             # Columns and load-bearing marks: sizes, positions, sanitising, the wording and the Structural notes
│   ├── costEstimate.js          # Prices the counts at your low and high rates, rounds each line, writes the inclusions and exclusions; costMoney.js formats the money (₹ grouping), costFile.js is its spreadsheet, costHtml.js and costPrint.js its printed page
│   ├── helpSearch.js            # Finds Help answers for what was typed; helpActions.js is what Open it for me does
│   ├── roomSpace.js             # The free space in a room for furnishing: walls, door and window patches, notch, stairs
│   ├── wallHeight.js            # How high each wall is: the rules, the cutaway limit, and the wording
│   ├── sunModel.js              # A simple sun: where it is at a time of day and which way it shines on the plan
│   ├── sceneLight.js            # The 3D light as numbers, from the Lighting menu, dark mode, the sun and Night view
│   ├── roomLights.js            # Which rooms are lit, where each light shines from, which few get a real light
│   ├── paintColours.js          # The colour note beside a hex (name and code) and the plain colour names
│   ├── editingAids3d.js         # Hides edit-only drawings (the selected-wall tint) from saved 3D pictures
│   ├── autoFurnish.js           # Places a set of furniture in a room, the same every time, with arrangement choices; furnitureSet.js cleans a set for the store and words the toast
│   ├── layoutSuggestions.js     # The gentle per-room suggestion rules
│   ├── installApp.js            # The install offer and how an iPhone is told apart
│   ├── planPart.js              # Cuts one room or one floor out of a plan for Share just one room or floor
│   ├── planPack.js              # Gathers the pictures, opens the pack window and asks the browser to print; planPictures.js lets the 2D and 3D views hand over pictures
│   ├── selectionDeletion.js     # What Backspace should delete for the current selection, and the confirmation to show
│   └── id.js                    # Unique id generation for rooms/walls/doors/windows/furniture
├── assets/
│   └── fonts/noto-sans-latin.woff2  # The app's font, kept with the app so the page asks no other site for it
├── test/
│   ├── setup.js                 # Runs before every test file: matchers, clean-up, a stand-in for matchMedia
│   ├── dxfCheck.js              # A strict reader of the DXF files the app writes, for tests
│   └── fixtureRooms.js          # The small two-room house many tests are written against
├── index.css                    # Global styles: the font, phone safe areas, touch-screen sizes, button flourishes
├── theme.js                      # Color palette + tokens (light/dark)
├── App.jsx                      # Root component — layout shell
└── main.jsx                     # Entry point

e2e/
└── smoke.mjs                    # A real browser walks through the built app (`npm run e2e`; CI runs it too)

public/                          # Served as they are: the icons, the web-app manifest, the share-card picture, the 3D lighting file (env/), the how-it-works/ page, robots.txt and sitemap.xml

docs/
└── QA-CHECKLIST.md              # What to try by hand on a real phone and tablet, and how to run the QA matrix

.github/
└── workflows/ci.yml             # On every push: lint, tests, build, a security check, and the browser test

sw/
└── service-worker.template.js   # The offline service worker; the build fills in its file list and writes it out as /sw.js

scripts/
├── serviceWorkerPlugin.js       # Vite plugin that produces /sw.js from the template
├── buildPublicPages.mjs         # Writes public/how-it-works/index.html from the app's own constants (run by npm run build); publicPages.js builds the page
├── qaMatrix.mjs                 # The responsive QA matrix (npm run qa): key screens at nine sizes, with automatic checks and a contact sheet
└── manifest.test.js             # Checks the web-app manifest (name, icons, id, install fields)

api/
├── analyze-layout.js            # Photo import (on hold): a Vercel serverless function that reads a floor-plan photo with Gemini
└── _rateLimit.js                # The small in-memory limit on how many photos one person can import an hour

vercel.json                      # Security headers, the content policy and caching rules

supabase/
└── schema.sql                   # `designs` table, row-level security and get_public_design — run in Supabase's SQL editor
```

Most files under `utils/`, `constants/`, and `store/` have a matching `*.test.js` alongside them.

## Coming next

- Real 3D furniture models (furniture today is placeholder colored boxes, sized to scale)
