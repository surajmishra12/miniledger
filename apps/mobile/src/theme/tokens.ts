/**
 * Material tonal surfaces, semantic status colors and shared typography.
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
  heroSurface: string;
  onHero: string;
  onHeroMuted: string;
  onHeroPositive: string;
  onHeroOutgoing: string;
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
  canvas: '#FAFAFB',
  surface: '#FFFFFF',
  surfaceMuted: '#EBEBEE',
  surfaceRaised: '#F0F0F2',
  textPrimary: '#171719',
  textSecondary: '#505054',
  textTertiary: '#626266',
  outline: '#DADADD',
  outlineStrong: '#7F7F84',
  heroSurface: '#202023',
  onHero: '#FFFFFF',
  onHeroMuted: '#CDCDD1',
  onHeroPositive: '#A3DDB7',
  onHeroOutgoing: '#F1A7B0',
  brandPrimary: '#202023',
  brandPressed: '#363639',
  onBrand: '#FFFFFF',
  brandSubtle: '#E5E5E8',
  focusRing: '#202023',
  lentText: '#24633E',
  lentSurface: '#E5F4EA',
  borrowedText: '#8B3F50',
  borrowedSurface: '#F8EBEE',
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
  surfaceRaised: '#262628',
  textPrimary: '#F5F5F6',
  textSecondary: '#BEBEC2',
  textTertiary: '#A2A2A7',
  outline: '#343436',
  outlineStrong: '#77777B',
  heroSurface: '#29292D',
  onHero: '#F7F7F8',
  onHeroMuted: '#CBCBCD',
  onHeroPositive: '#A3DDB7',
  onHeroOutgoing: '#F1A7B0',
  brandPrimary: '#F4F4F5',
  brandPressed: '#D9D9DC',
  onBrand: '#18181A',
  brandSubtle: '#3B3B40',
  focusRing: '#F4F4F5',
  lentText: '#7FCB98',
  lentSurface: '#13211A',
  borrowedText: '#EBA4B0',
  borrowedSurface: '#2B1D23',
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
  sm: 10,
  md: 16,
  lg: 20,
  xl: 28,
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
  hero: { fontSize: 40, lineHeight: 48, fontWeight: '700', letterSpacing: -1 },
  title: { fontSize: 30, lineHeight: 37, fontWeight: '700', letterSpacing: -0.55 },
  section: { fontSize: 20, lineHeight: 27, fontWeight: '700', letterSpacing: -0.2 },
  cardAmount: { fontSize: 22, lineHeight: 29, fontWeight: '700' },
  tileAmount: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  rowTitle: { fontSize: 16, lineHeight: 23, fontWeight: '600' },
  secondary: { fontSize: 14, lineHeight: 21, fontWeight: '400' },
  overline: { fontSize: 12, lineHeight: 17, fontWeight: '600', letterSpacing: 0.6 },
  button: { fontSize: 15, lineHeight: 22, fontWeight: '600' },
};

/**
 * Light-mode elevation for controls that lift away from their surrounding surface.
 */
const ink = (alpha: number) => `rgba(0, 0, 0, ${alpha})`;
export const shadowRecipes = {
  s1: `0px 1px 3px ${ink(0.08)}`,
  s2: `0px 2px 8px ${ink(0.12)}`,
  s2up: `0px -2px 8px ${ink(0.08)}`,
  s3: `0px 4px 16px ${ink(0.16)}`,
} as const;
export type ShadowLevel = keyof typeof shadowRecipes;

export type Theme = {
  scheme: 'light' | 'dark';
  colors: ColorTokens;
};

export const lightTheme: Theme = { scheme: 'light', colors: lightColors };
export const darkTheme: Theme = { scheme: 'dark', colors: darkColors };
