<<<<<<< Updated upstream
// Design tokens, pulled from the Nibiru site (pink and blue sampled from the screenshots).
export const colors = {
  bg: '#000000',
  surface: '#111111',
  surfaceRaised: '#1A1A1A',
  border: '#292929',
  pink: '#FFA0D1',
  pinkDim: 'rgba(255,160,209,0.14)',
  blue: '#ADE2FF',
  blueDim: 'rgba(173,226,255,0.14)',
  text: '#FFFFFF',
  textMuted: '#A3A3A3',
  textFaint: '#6B6B6B',
  onAccent: '#1A1A1A', // dark text on pink/blue, as on the ticket cards
  occupancyLow: '#168A4C',
  occupancyMedium: '#E8B500',
  occupancyHigh: '#C3263E',
};

export const fonts = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
};

export const radius = {
  sm: 12,
  md: 18,
  lg: 24,
  pill: 999,
};

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

// Heat colour for a crowd level 0–1: blue (calm) → pink (packed).
export function heatColor(c) {
  const t = Math.max(0, Math.min(1, c));
  const from = [173, 226, 255];
  const to = [255, 160, 209];
  const [r, g, b] = from.map((v, i) => Math.round(v + (to[i] - v) * t));
  return `rgb(${r},${g},${b})`;
}
=======
// Design tokens, pulled from the Nibiru site (pink and blue sampled from the screenshots).
export const colors = {
  bg: '#000000',
  surface: '#111111',
  surfaceRaised: '#1A1A1A',
  border: '#292929',
  pink: '#FFA0D1',
  pinkDim: 'rgba(255,160,209,0.14)',
  blue: '#ADE2FF',
  blueDim: 'rgba(173,226,255,0.14)',
  text: '#FFFFFF',
  textMuted: '#A3A3A3',
  textFaint: '#6B6B6B',
  onAccent: '#1A1A1A', // dark text on pink/blue, as on the ticket cards
};

export const fonts = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
};

export const radius = {
  sm: 12,
  md: 18,
  lg: 24,
  pill: 999,
};

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

// Heat colour for a crowd level 0–1: blue (calm) → pink (packed).
export function heatColor(c) {
  const t = Math.max(0, Math.min(1, c));
  const from = [173, 226, 255];
  const to = [255, 160, 209];
  const [r, g, b] = from.map((v, i) => Math.round(v + (to[i] - v) * t));
  return `rgb(${r},${g},${b})`;
}
>>>>>>> Stashed changes
