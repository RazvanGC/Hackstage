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
  onAccent: '#1A1A1A',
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
  if (!Number.isFinite(c)) return colors.textFaint;
  const t = Math.max(0, Math.min(1, c));
  const from = [173, 226, 255];
  const to = [255, 160, 209];
  const [r, g, b] = from.map((v, i) => Math.round(v + (to[i] - v) * t));
  return `rgb(${r},${g},${b})`;
}

// Shared semantic colors used by the Live Map (heatmap + queue levels).
// Kept here so other screens (e.g. StageCard crowd meter) can reuse them.
export const crowdColors = {
  free: '#3DDC97', // Verde  — Liber
  moderate: '#F5D547', // Galben — Activitate moderată
  busy: '#FF9F43', // Portocaliu — Aglomerat
  veryBusy: '#FF5A5F', // Roșu — Foarte aglomerat
  extreme: '#D7263D', // Roșu intens — Densitate foarte ridicată
  unknown: '#8A8494', // Gri — Date indisponibile
};
