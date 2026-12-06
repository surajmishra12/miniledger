/**
 * Monochrome surfaces, semantic status colors and shared typography.
 * Components consume these semantic names; raw hex values never appear in screens.
 */

export type ColorTokens = {
  canvas: string;
  surface: string;
  surfaceMuted: string;
  surfaceRaised: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  outline: string;
  outlineStrong: string;
  glass: string;
  glassRim: string;
  glassHighlight: string;
  heroSurface: string;
  /** Lighter top-left and deeper bottom-right stops of the card's tonal shading. */
  heroTop: string;
  heroBottom: string;
  onHero: string;
  onHeroMuted: string;
  /** Repaid segment and dot on the summary card. */
  heroPositive: string;
  /** Overdue segment and dot on the summary card. */
  heroAlert: string;
  brandPrimary: string;
  brandPressed: string;
  onBrand: string;
  brandSubtle: string;
  focusRing: string;
  lentText: string;
  lentSurface: string;
  borrowedText: string;
  borrowedSurface: string;
  successText: string;
  successSurface: string;
  warningText: string;
  warningSurface: string;
  dangerText: string;
  dangerSurface: string;
  scrim: string;
  /** Neutral black behind full-screen receipt photos in both themes (design.md §6.1 S11). */
  viewerCanvas: string;
  /** Controls and captions on the receipt viewer. */
  onViewer: string;
};

export const lightColors: ColorTokens = {
  canvas: '#F4F4F5',
  surface: '#FFFFFF',
  surfaceMuted: '#EAEAEC',
  surfaceRaised: '#FFFFFF',
  textPrimary: '#141415',
  textSecondary: '#525254',
  textTertiary: '#656569',
  outline: '#DADADC',
  outlineStrong: '#858589',
  glass: 'rgba(252, 252, 253, 0.90)',
  glassRim: 'rgba(30, 30, 31, 0.17)',
  glassHighlight: 'rgba(255, 255, 255, 0.94)',
  heroSurface: '#1B1B1D',
  heroTop: '#29292B',
  heroBottom: '#151516',
  onHero: '#FFFFFF',
  onHeroMuted: '#CBCBCD',
  heroPositive: '#7FCB98',
  heroAlert: '#FF8A7A',
  brandPrimary: '#18181A',
  brandPressed: '#39393C',
  onBrand: '#FFFFFF',
  brandSubtle: '#E4E4E7',
  focusRing: '#1C1C1E',
  lentText: '#2E7048',
  lentSurface: '#E7F3EB',
  borrowedText: '#525254',
  borrowedSurface: '#EEEEEF',
  successText: '#2F6B45',
  successSurface: '#E8F3EB',
  warningText: '#8A5710',
  warningSurface: '#FCF1DC',
  dangerText: '#B3203F',
  dangerSurface: '#FDECEF',
  scrim: 'rgba(0, 0, 0, 0.48)',
  viewerCanvas: '#000000',
  onViewer: '#F5F5F5',
};

export const darkColors: ColorTokens = {
  canvas: '#0C0C0D',
  surface: '#171718',
  surfaceMuted: '#222224',
  surfaceRaised: '#29292B',
  textPrimary: '#F5F5F6',
  textSecondary: '#BEBEC2',
  textTertiary: '#A2A2A7',
  outline: '#343436',
  outlineStrong: '#77777B',
  glass: 'rgba(37, 37, 39, 0.91)',
  glassRim: 'rgba(255, 255, 255, 0.22)',
  glassHighlight: 'rgba(255, 255, 255, 0.14)',
  heroSurface: '#EDEDEE',
  heroTop: '#F5F5F5',
  heroBottom: '#DEDEE1',
  onHero: '#171718',
  onHeroMuted: '#48484B',
  heroPositive: '#2E7048',
  heroAlert: '#B3203F',
  brandPrimary: '#F4F4F5',
  brandPressed: '#D9D9DC',
  onBrand: '#18181A',
  brandSubtle: '#3E3E42',
  focusRing: '#F4F4F5',
  lentText: '#7FCB98',
  lentSurface: '#13211A',
  borrowedText: '#C7C7CB',
  borrowedSurface: '#252527',
  successText: '#7FCB98',
  successSurface: '#13211A',
  warningText: '#F2C46B',
  warningSurface: '#241E12',
  dangerText: '#FF6F82',
  dangerSurface: '#2C1318',
  scrim: 'rgba(0, 0, 0, 0.68)',
  viewerCanvas: '#000000',
  onViewer: '#F5F5F5',
};

/** Spacing and radii in dp (design.md §4). */
export const space = {
  s1: 4,
  s2: 8,
  s3: 12,
  s4: 16,
  s5: 20,
  s6: 24,
  s8: 32,
  s10: 40,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  full: 999,
} as const;

/** Minimum touch target (design.md §4). */
export const MIN_TOUCH_TARGET = 48;

type TextStyleToken = {
  fontSize: number;
  lineHeight: number;
  fontWeight: '400' | '500' | '600' | '700';
  letterSpacing?: number;
};

/** Type scale in sp (design.md §3.2). Numerals use tabular figures where amounts are shown. */
export const typography: Record<
  | 'hero'
  | 'title'
  | 'section'
  | 'cardAmount'
  | 'tileAmount'
  | 'body'
  | 'rowTitle'
  | 'secondary'
  | 'overline'
  | 'button',
  TextStyleToken
> = {
  hero: { fontSize: 40, lineHeight: 48, fontWeight: '700', letterSpacing: -0.5 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.3 },
  section: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  cardAmount: { fontSize: 22, lineHeight: 29, fontWeight: '700' },
  tileAmount: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  rowTitle: { fontSize: 15, lineHeight: 22, fontWeight: '600' },
  secondary: { fontSize: 14, lineHeight: 21, fontWeight: '400' },
  overline: { fontSize: 12, lineHeight: 17, fontWeight: '600', letterSpacing: 0.6 },
  button: { fontSize: 15, lineHeight: 22, fontWeight: '600' },
};

/**
 * Two-layer warm shadows (design.md §2.6), light mode only. Ink is espresso #2A1B17.
 * S2-up lifts the bottom bar off the content above it.
 */
const ink = (alpha: number) => `rgba(0, 0, 0, ${alpha})`;
export const shadowRecipes = {
  s1: `0px 1px 2px ${ink(0.04)}, 0px 2px 8px ${ink(0.04)}`,
  s2: `0px 2px 6px ${ink(0.06)}, 0px 10px 24px ${ink(0.1)}`,
  s2up: `0px -6px 20px ${ink(0.06)}`,
  s3: `0px 4px 12px ${ink(0.08)}, 0px 16px 40px ${ink(0.14)}`,
} as const;
export type ShadowLevel = keyof typeof shadowRecipes;

export type Theme = {
  scheme: 'light' | 'dark';
  colors: ColorTokens;
};

export const lightTheme: Theme = { scheme: 'light', colors: lightColors };
export const darkTheme: Theme = { scheme: 'dark', colors: darkColors };
