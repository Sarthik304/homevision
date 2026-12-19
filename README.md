# 🏠🦖 HomeVision

An interactive home configurator. Design your floor plan in 2D, then walk through the same house in 3D.

**Live:** [homevision-beta.vercel.app](https://homevision-beta.vercel.app)

## What it does right now

- **Starts with a sample home** — a 3-bedroom apartment (living room, open kitchen/dining, three bedrooms, toilets, deck) pre-built from a real floor plan drawn in feet (the app starts in feet; switch units from the navbar), with doors, windows and furniture. The 2D canvas shows just the plan — no room or furniture labels, so there's something to explore straight away. The 2D view opens framed on the whole house, and the ⤢ button re-frames it
- **2D floor plan editor** — drag rooms to reposition them, resize via edge handles, pan and zoom the canvas
- **Rectangle & L-shaped rooms** — pick a shape when adding a room; L-shaped rooms get a draggable notch with its own resize handles
- **Rotation** — spin a room in 45° clicks via its drag handle, or type an exact degree in the sidebar
- **Multi-select** — shift-click rooms or shift-drag a marquee box to select several, then drag any one to move the whole group together
- **Smart snapping** — drag a room near another and it snaps flush edge-to-edge, or corner-to-corner when the two just touch diagonally, so walls line up straight
- **New rooms spawn where you're looking** — adding a room or floor drops it at the center of your current 2D view instead of a fixed corner
- **Interior walls** — add walls inside a room, drag their endpoints to rotate/stretch them, place doors and windows on them
- **Boundary walls, doors & windows** — toggle any of a room's four outer walls on/off, add doors and windows with configurable width/position (and height for windows)
- **Wall & floor color picker** — click a wall or floor to select it, double-click (or double-tap) a wall in 3D to change just that wall's color, with an eyedropper to sample a color from another wall; the same popup also lets you add, resize, reposition and remove doors and windows on that wall
- **Furniture** — drop in beds, sofas, tables, chairs, and wardrobes from presets, drag to reposition, resize by dragging a corner, or double-click (double-tap) a piece to type its exact width/depth/height
- **Meters or feet** — toggle the display unit from the navbar; room geometry is still stored in meters underneath
- **Delete with Backspace** — select a room, wall, interior wall or piece of furniture (in 2D or 3D) and press Backspace (or Delete); you're asked to confirm first. Shift-select several rooms to delete them together
- **Room management** — add rooms or open areas (no walls), rename, resize, and delete them from the sidebar (with a confirmation before deleting)
- **Accounts & saved designs** — sign up/sign in, save the current design to your account, and load, delete, or bulk-delete-all of your saved designs from "My designs" to free up space (needs a Supabase project — see [Set up accounts & saved designs](#set-up-accounts--saved-designs-optional) below; the app runs fine without one, it just shows a setup hint instead)
- **Your work is kept** — the house you're editing is saved in your browser as you go (rooms, unit and dark mode), so a refresh or a closed tab doesn't lose it. "Start over" in the menu brings back the sample layout. (Sign in to save designs to your account and share them.)
- **Tidy up** — "Tidy up rooms" in the sidebar nudges rooms that are a few centimetres off (a small gap, overlap or misaligned edge) into line with their neighbours, taking shared doorways with them. It only moves rooms, never resizes them, and leaves bigger gaps alone
- **Print the plan with dimensions** — the ⎙ button on the 2D view opens a printable sheet (use the browser's print dialog to "Save as PDF"): the plan with each room's name, size and floor area written on it, the overall width and depth marked along its edges, and a table of rooms with the total area
- **Save the plan** — a button on the 2D view downloads the whole plan as a PNG (and 3D has "Save image" too)
- **Several floors** — "Floors" in the sidebar: add a floor above (it starts as the outline of the floor below, with no furniture, doors or windows), switch between floors, remove one. The 2D plan edits one floor at a time with the floor below shown as a faint dashed guide; the 3D view stacks all the floors with a slab between them and a "Show" switch to hide the upper floors and look inside the lower ones. Walls, doorways and tidy-up work within each floor, and the walkthrough walks the floor you are on
- **Stairs** — add a straight flight to a room ("Stairs" in the sidebar): choose which way it climbs and how wide and long it is, and drag it around the room on the 2D plan. It climbs to the floor above, which gets an opening for it (shown as a dashed guide on that floor's plan, and as a real opening in 3D). In the walkthrough you walk up and down the flight between floors; its sides are railed, so you can only get on or off at the ends
- **Works offline** — after one visit the app opens with no connection, 2D and 3D included (a service worker saves the app's own files; your work is already kept in the browser). Saving to your account, sharing and photo import still need a connection. A new version arrives the next time you're online
- **Installable on a phone** — "Add to Home Screen" opens HomeVision like an app, without the browser bars
- **Outside wall colour** — each room can have a different colour on the outside of its walls from the inside ("Outside wall colour" in the sidebar); where two rooms share a wall each side keeps its own room's colour
- **Real doors** — every doorway has a wooden door standing open square to the wall and swung into the room (once per shared doorway, in the same room the 2D plan draws its swing), and in the walkthrough the open door is something you can bump into
- **Depth in 3D** — skirting boards, door and window frames with sills, and a soft shadow on the floor where it meets each wall, so rooms read as built rather than extruded
- **Floor finishes** — pick plain, wood planks, tiles or carpet for each room (tinted by its floor colour); the sample plan has tiles in the wet areas and kitchen, wood in the living areas and carpet in the bedrooms
- **Drawn like an architect's plan** — in 2D, walls are solid masonry at their real thickness (the same walls the 3D view builds, so two rooms share one wall), doors show their swing, and windows are drawn as three thin lines across the gap
- **Undo, redo and duplicate** — buttons in the top bar, or Ctrl/Cmd + Z undoes, Ctrl/Cmd + Shift + Z (or Ctrl + Y) redoes, and Ctrl/Cmd + D (or the sidebar button) duplicates the selected room. A whole drag counts as one step, and the last 100 steps are kept
- **Save a 3D picture** — "Save image" in the 3D view downloads the current view as a PNG
- **Shareable design links** — mark a saved design public to get a link anyone can open (and fork their own copy of) without needing an account
- **3D house viewer** — the same house rendered in Three.js, walls cut out around doors/windows, auto-centered on the grid regardless of where rooms sit in 2D space
- **First-person walkthrough** — hit "Walk through" in the 3D view to drop to eye height and roam the house: tap or click the floor to walk there (any key, the joystick or a look-drag stops it), drag to look, WASD or arrow keys to walk (Shift to run), scroll (or pinch) to zoom the view in or out, or use the on-screen joystick on touch screens (push further to walk faster, and tap Run to run). Walls, interior walls and furniture block you; doorways let you through and windows don't
- **Dark mode** — toggle from the navbar, applied across both views
- **Mobile-friendly** — touch pinch-to-zoom and pan on the 2D canvas (no zoom buttons on touch screens — just a reset-view button — and a thin margin so the plan fills the screen), a 3D view that frames the whole house to fit the screen, a bottom-sheet properties drawer and collapsed navbar menu on small screens (including phones held sideways), clear of notches and home bars, with fields sized so iOS doesn't zoom in on them and popups that stay on-screen. Turned sideways, the properties panel slides in from the right beside the plan, the top bar slims down, and the walkthrough gets a smaller joystick and a Run button
- **Switch views** — jump between the 2D plan and 3D view with one click
- **Crash recovery** — an error boundary catches render crashes instead of showing a blank page, with options to retry or reload

## Tech stack

| Part | Technology |
|---|---|
| UI framework | React + Vite |
| 3D engine | Three.js via React Three Fiber |
| 3D helpers | Drei (orbit controls, lighting, grid) |
| 2D editor | Konva.js via react-konva |
| Color picker | react-colorful |
| State management | Zustand |
| Accounts & saved designs | Supabase (Postgres + Auth) |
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

Other scripts: `npm run build` (production build), `npm run preview` (preview the build), `npm run lint` (oxlint), `npm test` (run the Vitest suite).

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

## Project structure

```
src/
├── components/
│   ├── 3d/
│   │   ├── HouseViewer.jsx      # 3D canvas/scene, camera, grid, color picker popup + eyedropper
│   │   ├── Room3D.jsx           # A single room in 3D (walls, floor, ceiling, door/window cutouts, furniture)
│   │   ├── OptionalEnvironment.jsx # The soft reflected lighting, loaded in the background so a slow or blocked download never blanks the 3D view
│   │   ├── QuietBoundary.jsx       # Shows nothing (rather than crashing the page) if what it wraps fails
│   │   ├── FirstPersonControls.jsx # Walkthrough camera: keyboard/touch movement, look, collisions each frame
│   │   ├── WalkJoystick.jsx     # Touch joystick for walking: push further to go faster
│   │   └── WalkOverlay.jsx      # Walkthrough on-screen layer: drag-to-look, controls hint, Exit, Run button
│   ├── editor/
│   │   └── FloorPlanEditor.jsx  # 2D top-down floor plan view (drag, resize, rotate, snapping, multi-select, furniture, pinch/pan/zoom)
│   ├── ui/
│   │   ├── Navbar.jsx           # Top bar: 2D/3D toggle, unit toggle, dark mode switch, account controls (collapses to a menu on mobile)
│   │   ├── Sidebar.jsx          # Room list, color/size/rotation controls, doors/windows/interior walls, furniture (a bottom-sheet drawer on mobile)
│   │   ├── Modal.jsx            # Shared centered-dialog wrapper (used by the auth/designs panels)
│   │   ├── OpenDesignModal.jsx  # Paste a shared design link (or bare id) to open someone else's design
│   │   ├── SharedDesignBanner.jsx # Shown when viewing a design via share link; lets the visitor save their own copy
│   │   └── DimensionInput.jsx   # Number input for exact width/depth/height, clamped on blur
│   ├── auth/
│   │   ├── AuthModal.jsx            # Sign in / create account form (or a Supabase setup hint if unconfigured)
│   │   ├── DesignsPanel.jsx         # Save the current design; list/load/delete/share your saved designs
│   │   └── DeleteAccountSection.jsx # "Danger zone" account deletion, gated behind typing a confirmation word
│   └── ErrorBoundary.jsx        # Catches render crashes, offers retry/reload instead of a blank page
├── store/
│   ├── useHouseStore.js         # Central data store (all rooms, walls, doors, windows, furniture live here)
│   ├── useAuthStore.js          # Signed-in user + sign up/in/out/delete, backed by Supabase Auth
│   ├── installAutosave.js       # Saves the house to the browser shortly after each edit (skipped while viewing a shared design)
│   └── useDesignsStore.js       # Saved-design list + save/load/delete/share against Supabase
├── lib/
│   └── supabaseClient.js        # Supabase client (null if VITE_SUPABASE_* env vars aren't set)
├── hooks/
│   ├── useMediaQuery.js         # Live-updating `matchMedia` hook the two below are built on
│   ├── useIsMobile.js           # True on phones in either orientation — drives the mobile layouts above
│   ├── useIsLandscapePhone.js   # True on a phone held sideways — side panel, slim bar, compact tips
│   ├── useDeleteSelectionShortcut.js # Backspace/Delete removes the selection after a confirmation
│   └── useEditShortcuts.js      # Ctrl/Cmd + Z / Shift+Z / Y / D: undo, redo, duplicate room
├── constants/
│   ├── floors.js                # The floor finishes a room can have
│   ├── floorPlan.js             # Shared 2D scale/padding constants (editor <-> store)
│   ├── levels.js                # Floors: a room's level, floor heights, how many levels a house has
│   ├── lshape.js                # L-shaped room edge/wall-key geometry
│   └── furniture.js             # Furniture presets (type, size, color) offered in the sidebar
├── utils/
│   ├── roomGeometry.js          # Drag-snap math for the 2D editor
│   ├── wallGeometry.js          # 3D wall/opening layout math (rect + L-shaped rooms)
│   ├── planSheet.js             # The printable plan sheet: room areas and sizes, dimension lines, label layout, the page itself
│   ├── tidyRooms.js             # "Tidy up": nudges rooms that are a few cm off into line with their neighbours
│   ├── floorTextures.js         # Wood / tile / carpet floor patterns, drawn once on a canvas and tinted by the floor colour
│   ├── mergeGeometries.js       # Joins a wall's many boxes into one geometry, so 3D needs far fewer draw calls
│   ├── contactShadow.js         # The soft floor shadow strip drawn beside each room-facing wall in 3D
│   ├── doorLeaf.js              # The door itself: which room owns a shared doorway's door, and the leaf's size
│   ├── wallTrim.js              # Skirting boards, door/window frames and sills as plain boxes, for the 3D walls
│   ├── autosave.js              # Reads/writes the house kept in the browser (localStorage), guarded against full/blocked storage
│   ├── wallPlan2d.js            # The planned walls as flat rectangles for the 2D plan, plus door-swing arcs
│   ├── wallPlan.js              # Plans every room's walls together: one shared wall between rooms, clean corners, no overlaps
│   ├── cameraFit.js             # Where to put the 3D camera so the whole house just fits the screen
│   ├── joystick.js              # Joystick math: thumb offset -> walk/strafe speed, dead zone, knob position
│   ├── stairs.js                # Stairs: footprint, how high the flight is at a point, the openings they make, their edges
│   ├── walkLevels.js            # Walking between floors: which floor you are on and the ground height under you
│   ├── walkSteering.js          # Tap-to-walk: where a tap lands on the floor, and how to turn and step toward it
│   ├── walkGeometry.js          # Walkthrough collision math: walls/doors/furniture as segments, push-out + sliding
│   ├── interiorWallGeometry.js  # Interior wall drag/stretch/snap math
│   ├── furnitureGeometry.js     # Corner-drag resize math for furniture
│   ├── viewFit.js               # Pan/zoom that frames every room in the 2D canvas
│   ├── popupPosition.js         # Keeps 2D/3D popups inside the view, even on a short phone screen
│   ├── pointerPosition.js       # Reads clientX/Y from either a mouse or touch event
│   ├── units.js                 # Meters <-> feet conversion/formatting for display
│   ├── shareLink.js             # Builds a design's shareable URL
│   ├── sanitizeRooms.js         # Validates a loaded design (saved or shared) before it reaches the editor
│   ├── imageResize.js           # Shrinks uploaded pictures/photos in the browser before they're stored or sent
│   ├── keyboardTarget.js        # Shared checks for keyboard shortcuts: typing in a field, dialog open
│   └── id.js                    # Unique id generation for rooms/walls/doors/windows/furniture
├── theme.js                      # Color palette + tokens (light/dark)
├── App.jsx                      # Root component — layout shell
└── main.jsx                     # Entry point

sw/
└── service-worker.template.js   # The offline service worker; the build fills in its file list and writes it out as /sw.js

scripts/
└── serviceWorkerPlugin.js       # Vite plugin that produces /sw.js from the template

supabase/
└── schema.sql                   # `designs` table, row-level security and get_public_design — run in Supabase's SQL editor
```

Most files under `utils/`, `constants/`, and `store/` have a matching `*.test.js` alongside them.

## Coming next (Phase 2)

- Upload floor plan image → AI reads dimensions
- Real 3D furniture models (furniture today is placeholder colored boxes, sized to scale)
