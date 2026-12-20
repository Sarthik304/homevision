 export const lightColors = {
  bg: '#FFFFFF',
  workspace: '#F7F7F7',
  surface: '#F5F5F5',
  border: '#DFDFDF',
  borderInput: '#767676',
  text: '#111111',
  muted: '#6B6B6B',
  brand: '#0058A3',
  onBrand: '#FFFFFF', // text on the brand colour
  brandTint: '#F0F5FA',
  danger: '#E00751',
  accent: '#FFDB00', // IKEA yellow, used sparingly next to the blue
  onAccent: '#111111',
  ceiling: '#FAFAFA',
  trim: '#F6F4F0', // skirting boards and door/window frames in 3D
  door: '#C9A27A', // door leaves in 3D
  gridCell: '#E8E8E8',
  gridSection: '#D4D4D4',
  window: '#8ecae6',
  glass: '#bfe3f0',
  picture: '#b5834f',
}

export const darkColors = {
  bg: '#1B1B1F',
  workspace: '#121214',
  surface: '#26262B',
  border: '#33333A',
  borderInput: '#70707A',
  text: '#F2F2F2',
  muted: '#9A9AA2',
  brand: '#4C9AE8',
  onBrand: '#0B1520', // the lighter blue needs dark text: white on it is only 2.9:1
  brandTint: '#1E2A38',
  danger: '#FF6B8B',
  accent: '#FFDB00',
  onAccent: '#111111',
  ceiling: '#2A2A30',
  trim: '#D9D9DE',
  door: '#9A7B5B',
  gridCell: '#26262B',
  gridSection: '#38383F',
  window: '#5fb4dd',
  glass: '#3a5f70',
  picture: '#c99a63',
}

export function getColors(darkMode) {
  return darkMode ? darkColors : lightColors
}

export const font =
  "'Noto Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"

export const radius = { sm: 4, md: 8, pill: 999 }
