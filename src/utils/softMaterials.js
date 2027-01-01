// The cloths a soft part can be made of (the `mat` of a 'pad' part, see constants/furnitureFittings.js): which picture gives the grain and how big
// one repeat of it is (metres), how strongly it shows as bumps, and how the surface takes light: `roughness` (cloth is never shiny), and the
// `sheen`, a soft glow at grazing angles that is what fibres do, tinted toward white by `sheenTint`. Plain numbers, so they can be checked.
export const SOFT_MATERIALS = {
  fabric: { texture: 'weave', tile: 0.2, bump: 0.7, roughness: 0.95, sheen: 0.75, sheenRoughness: 0.45, sheenTint: 0.4 }, // woven upholstery
  velvet: { texture: 'pile', tile: 0.35, bump: 0.45, roughness: 0.9, sheen: 1, sheenRoughness: 0.3, sheenTint: 0.7 }, // short dense pile, catching light at the edges
  cotton: { texture: 'cotton', tile: 0.4, bump: 1.0, roughness: 0.92, sheen: 0.6, sheenRoughness: 0.5, sheenTint: 0.6 }, // sheets, duvet covers, pillowcases
  quilt: { texture: 'quilt', tile: 0.5, bump: 2.2, roughness: 0.92, sheen: 0.7, sheenRoughness: 0.5, sheenTint: 0.6 }, // a quilted cover or mattress top
  pile: { texture: 'pile', tile: 0.35, bump: 2.4, roughness: 1, sheen: 0.4, sheenRoughness: 0.7, sheenTint: 0.3 }, // a rug's tufted pile
}
export const SOFT_MATERIAL_KEYS = Object.keys(SOFT_MATERIALS)
