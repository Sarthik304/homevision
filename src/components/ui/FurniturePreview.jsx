import { radius } from '../../theme'

// A small picture of a piece of furniture for the furniture picker (see FurnitureCatalog.jsx): `preset` is a catalogue entry, `size` the
// width in pixels. First draft: a swatch of the piece's colour, held at the size the picture will have so the list does not jump about.
export default function FurniturePreview({ preset, size = 56 }) {
  return <span aria-hidden="true" data-furniture-preview style={{ display: 'block', width: size, height: Math.round(size * 0.75), borderRadius: radius.sm, background: preset.color, flexShrink: 0 }} />
}
