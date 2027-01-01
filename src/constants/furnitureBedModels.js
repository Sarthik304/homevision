// The 3D models of the catalogue's beds (see furnitureBedStorage.js), each dressed like a made-up bed from a shop: a padded headboard, a base with
// a visible skirt or legs, a quilted mattress with a piped edge, a cotton duvet over the lower part with its top edge folded back to show the
// sheet, plump pillows and an accent cushion or a throw. Each is a function of `m`, the modeller of furnitureFittings.js, and is written in metres
// at the size of its own entry: x runs across, y up from the floor and z to the foot of the bed (the headboard is at -z).
// The bed's own colour ('body') drives the headboard and the duvet (and a bunk bed's posts); sheets, pillows and mattresses stay white or cream.

// a thin darker cord along each top edge of a mattress (`hx` is half its width, `y` the middle of the cord): piping
export const pipingCords = (m, hx, y, [z0, z1]) => m.grid([[-hx - 0.007, -hx + 0.007], [hx - 0.007, hx + 0.007]], [y - 0.007, y + 0.007], [[z0, z1]], 'dim', m.cyl, 'z')

// slim and simple: two tall wooden posts holding a padded panel, a narrow wooden frame, one pillow and one small cushion
export const SINGLE_BED_MODEL = (m) => [
  ...m.grid([[-0.475, -0.425], [0.425, 0.475]], [0, 0.16], [[0.975, 1.025]], 'wood'), // two legs at the foot
  ...m.grid([[-0.475, -0.425], [0.425, 0.475]], [0, 0.9], [[-1.025, -0.975]], 'wood'), // two tall posts at the head
  m.box([-0.475, 0.475], [0.15, 0.27], [-0.975, 1.025], 'wood'), // the frame
  m.pad([-0.425, 0.425], [0.46, 0.85], [-1.0, -0.93], 'body', { mat: 'fabric', r: 0.033, k: 0.015 }), // the padded panel between the posts
  m.pad([-0.44, 0.44], [0.25, 0.37], [-0.95, 1.0], 'white', { mat: 'quilt', r: 0.04, k: 0.012 }), // the mattress
  m.pad([-0.455, 0.455], [0.2, 0.43], [-0.28, 1.0], 'body', { mat: 'cotton', r: 0.06, k: 0.022 }), // the duvet, hanging over the sides
  m.pad([-0.45, 0.45], [0.37, 0.45], [-0.31, -0.13], 'white', { mat: 'cotton', r: 0.035, k: 0.018 }), // its top edge folded back, showing the sheet
  m.pad([-0.3, 0.3], [0.36, 0.47], [-0.92, -0.52], 'white', { mat: 'cotton', r: 0.05, k: 0.04 }), // the pillow
  m.pad([-0.14, 0.14], [0.41, 0.5], [-0.08, 0.15], 'dim', { mat: 'velvet', r: 0.035, k: 0.03, ry: 10 }), // an accent cushion
]

// a padded headboard in two horizontal channels, a skirted divan base on short feet, a duvet that hangs well over the sides, two pillows and a cushion
export const DOUBLE_BED_MODEL = (m) => [
  ...m.grid([[-0.66, -0.61], [0.61, 0.66]], [0, 0.08], [[-0.9, -0.85], [0.93, 0.98]], 'wood'), // four short feet
  m.pad([-0.66, 0.66], [0.06, 0.26], [-0.93, 1.0], 'dim', { r: 0.03, k: 0.01 }), // the divan, skirted down to the feet
  m.pad([-0.73, 0.73], [0.12, 0.6], [-1.0, -0.93], 'body', { mat: 'velvet', r: 0.033, k: 0.02 }), // the headboard, in two padded channels
  m.pad([-0.73, 0.73], [0.62, 0.93], [-1.0, -0.93], 'body', { mat: 'velvet', r: 0.033, k: 0.02 }),
  m.pad([-0.65, 0.65], [0.26, 0.39], [-0.91, 0.96], 'white', { mat: 'quilt', r: 0.05, k: 0.012 }), // the mattress
  ...pipingCords(m, 0.65, 0.36, [-0.8, 0.88]),
  m.pad([-0.72, 0.72], [0.15, 0.44], [-0.3, 1.0], 'pale', { mat: 'cotton', r: 0.08, k: 0.03 }), // the duvet (a lighter tone of the bed's colour), draped over the sides of the base
  m.pad([-0.7, 0.7], [0.36, 0.45], [-0.33, -0.12], 'white', { mat: 'cotton', r: 0.04, k: 0.02 }), // its top edge folded back, showing the sheet
  m.pad([-0.63, -0.02], [0.32, 0.44], [-0.9, -0.52], 'white', { mat: 'cotton', r: 0.055, k: 0.04 }), // two plump pillows
  m.pad([0.02, 0.63], [0.32, 0.44], [-0.9, -0.52], 'white', { mat: 'cotton', r: 0.055, k: 0.04 }),
  m.pad([-0.2, 0.2], [0.4, 0.49], [-0.06, 0.2], 'gold', { mat: 'velvet', r: 0.04, k: 0.035, ry: -8 }), // an accent cushion
]

// a tall wooden frame round one big padded panel with a few buttons, a wooden base on a dark plinth (it seems to float), four pillows and a bolster, a throw
export const KING_BED_MODEL = (m) => [
  m.box([-0.72, 0.72], [0, 0.09], [-0.9, 0.95], 'dark'), // the plinth, set back so the bed seems to float
  m.box([-0.8, 0.8], [0.08, 0.28], [-1.0, 1.05], 'wood'), // the wooden base
  m.box([-0.9, 0.9], [0.08, 0.95], [-1.05, -1.0], 'wood'), // the headboard's frame
  m.pad([-0.82, 0.82], [0.3, 0.9], [-1.0, -0.93], 'body', { mat: 'fabric', r: 0.033, k: 0.02 }), // the padded panel
  ...[-0.6, -0.2, 0.2, 0.6].map((x) => m.sph([x - 0.022, x + 0.022], [0.83, 0.874], [-0.93, -0.89], 'dim')), // its buttons, in two staggered rows
  ...[-0.4, 0, 0.4].map((x) => m.sph([x - 0.022, x + 0.022], [0.7, 0.744], [-0.93, -0.89], 'dim')),
  m.pad([-0.78, 0.78], [0.28, 0.42], [-0.96, 1.0], 'white', { mat: 'quilt', r: 0.05, k: 0.012 }), // the mattress
  ...pipingCords(m, 0.78, 0.39, [-0.85, 0.92]),
  m.pad([-0.87, 0.87], [0.2, 0.49], [-0.34, 1.02], 'body', { mat: 'cotton', r: 0.08, k: 0.03 }), // the duvet, draped over the sides
  m.pad([-0.84, 0.84], [0.4, 0.49], [-0.37, -0.15], 'white', { mat: 'cotton', r: 0.04, k: 0.02 }), // its top edge folded back, showing the sheet
  m.pad([-0.8, -0.02], [0.33, 0.45], [-0.96, -0.56], 'white', { mat: 'cotton', r: 0.055, k: 0.04 }), // two large pillows
  m.pad([0.02, 0.8], [0.33, 0.45], [-0.96, -0.56], 'white', { mat: 'cotton', r: 0.055, k: 0.04 }),
  m.pad([-0.62, -0.16], [0.4, 0.5], [-0.66, -0.4], 'white', { mat: 'cotton', r: 0.04, k: 0.035, ry: 5 }), // two smaller ones in front
  m.pad([0.16, 0.62], [0.4, 0.5], [-0.66, -0.4], 'white', { mat: 'cotton', r: 0.04, k: 0.035, ry: -5 }),
  m.pad([-0.28, 0.28], [0.47, 0.55], [-0.08, 0.12], 'cream', { mat: 'velvet', r: 0.04, k: 0.03 }), // a bolster
  m.pad([-0.875, 0.875], [0.35, 0.53], [0.5, 0.8], 'gold', { mat: 'fabric', r: 0.03, k: 0.012 }), // a folded throw across the foot, hanging over the sides
]

// a bunk of two beds, each with a mattress and a cover in the bunk's colour, and a pillow on each
export const BUNK_BED_MODEL = (m) => [
  ...m.grid([[-0.485, -0.425], [0.425, 0.485]], [0, 1.7], [[-1.035, -0.975], [0.975, 1.035]]), // the four posts
  m.box([-0.425, 0.425], [0.28, 0.32], [-0.975, 0.975], 'dim'), // the lower bunk's base
  m.pad([-0.42, 0.42], [0.31, 0.45], [-0.97, 0.97], 'cream', { mat: 'cotton', r: 0.04, k: 0.012 }), // its mattress, and a cover over the lower part
  m.pad([-0.425, 0.425], [0.38, 0.52], [-0.3, 0.975], 'body', { mat: 'cotton', r: 0.05, k: 0.018 }),
  m.pad([-0.3, 0.3], [0.43, 0.52], [-0.93, -0.58], 'white', { mat: 'cotton', r: 0.04, k: 0.035 }),
  m.box([-0.425, 0.425], [1.0, 1.04], [-0.975, 0.975], 'dim'), // the top bunk's
  m.pad([-0.42, 0.42], [1.03, 1.17], [-0.97, 0.97], 'cream', { mat: 'cotton', r: 0.04, k: 0.012 }),
  m.pad([-0.425, 0.425], [1.1, 1.24], [-0.3, 0.975], 'body', { mat: 'cotton', r: 0.05, k: 0.018 }),
  m.pad([-0.3, 0.3], [1.16, 1.25], [-0.93, -0.58], 'white', { mat: 'cotton', r: 0.04, k: 0.035 }), // and one on the top one too
  ...m.grid([[-0.47, -0.44], [0.44, 0.47]], [1.3, 1.6], [[-0.975, 0.975]]), // a guard board along each side of the top bunk
  ...m.grid([[-0.19, -0.16], [0.16, 0.19]], [0, 1.35], [[1.0, 1.03]], 'dim'), // the ladder at the foot end: two uprights and two rungs
  ...m.shelves([-0.16, 0.16], [0.34, 0.68], 0.03, [1.0, 1.03], 'dim'),
]

// a baby cot: posts, rails and bars, a quilted mattress, a soft bumper pad along each side and a small blanket
export const COT_MODEL = (m) => [
  ...m.grid([[-0.35, -0.31], [0.31, 0.35]], [0, 0.95], [[-0.65, -0.61], [0.61, 0.65]]), // four corner posts
  m.pad([-0.3, 0.3], [0.28, 0.4], [-0.6, 0.6], 'white', { mat: 'quilt', r: 0.04, k: 0.01 }), // the mattress
  ...m.grid([[-0.35, -0.31], [0.31, 0.35]], [0.87, 0.93], [[-0.61, 0.61]]), // a rail along each side, and across each end
  ...m.grid([[-0.31, 0.31]], [0.87, 0.93], [[-0.65, -0.61], [0.61, 0.65]]),
  ...m.grid([[-0.34, -0.32]], [0.4, 0.87], [[-0.25, -0.23], [0.23, 0.25]], 'dim'), // the bars: two in each side, one across the foot
  ...m.grid([[0.32, 0.34]], [0.4, 0.87], [[-0.25, -0.23], [0.23, 0.25]], 'dim'),
  m.box([-0.01, 0.01], [0.4, 0.87], [0.63, 0.65], 'dim'),
  ...m.grid([[-0.3, -0.235], [0.235, 0.3]], [0.39, 0.63], [[-0.56, 0.56]], 'pale', m.pad, { mat: 'fabric', r: 0.03, k: 0.015 }), // a bumper pad along each side
  ...m.grid([[-0.23, 0.23]], [0.39, 0.63], [[-0.6, -0.53], [0.53, 0.6]], 'pale', m.pad, { mat: 'fabric', r: 0.03, k: 0.015 }), // and across each end
  m.pad([-0.25, 0.25], [0.37, 0.45], [-0.05, 0.5], 'glass', { mat: 'quilt', r: 0.03, k: 0.012 }), // a small blanket
]
