/**
 * Design tokens for the Bible-Leader Coaching dashboard (Home / Sessions / Trends, and the admin
 * views that share them).
 *
 * The screens follow a dedicated handoff (design_handoff_coaching_dashboard): a warm-cream,
 * Newsreader-serif look, its own surface rather than the app's `vmTokens`. It was light only, so a
 * coach who reads the app in the dark got a white portal. It now has a dark set too and follows the
 * app's Auto / Light / Dark setting (the `dark` class AppContext puts on <html>; inside the mobile
 * app, the app's own theme: see coachInApp). Printing is always light.
 *
 * `dt` holds CSS variables, so every inline style that uses it changes with the theme. The values
 * live in LIGHT and DARK below, injected once as a style element; nothing else defines them.
 *
 * Everything is wired to the real /coach API (see coachService); where the mock in the handoff
 * showed a /55 letter grade, we present the real /100 weighted composite + status label instead.
 */

import { spreadOver } from '@/services/rubric';

/** The handoff's palette ("Design Tokens"), light. */
const LIGHT = {
  // Backgrounds (shades of white)
  pageBg: '#ECECEA',
  cardBg: '#FFFFFF',
  cardBorder: '#E4E4E2',
  innerBg: '#FAFAF9',
  fill1: '#F2F2F0',
  fill2: '#F5F5F3',
  inputBg: '#FFFDF8',

  // Dark panels (the program summary and the like): dark in both themes
  darkBg: '#211E18',
  darkText: '#F3ECDD',
  darkMuted: '#B7AD98',
  darkMuted2: '#8F856F',
  darkBorder: '#33302A',
  // Gold text on a dark panel, and dark text on a gold button: the same in both themes
  darkGold: '#F4EAD4',
  onGold: '#211E18',

  // Text
  textPrimary: '#211E18',
  textMuted: '#6B6455',
  textLight: '#8A8272',
  textLighter: '#9A9484',
  textFaint: '#B0A992',
  chevron: '#BCAD8E',
  body: '#4C463B',
  body2: '#5A5344',
  // Strong body text on a card or a tinted panel (a headline, a strength, a
  // comment): a shade softer than textPrimary. Not darkBorder, which is a
  // border on the dark panels and turns near-black in the dark set.
  ink: '#33302A',

  // Borders / tracks
  border2: '#EAEAE8',
  rowDivider: '#EDEDEB',
  barTrack: '#E9E9E7',
  gridLine: '#E6E6E4',
  inputBorder: '#DADAD8',
  dashed: '#E4E4E2',

  // Accents
  gold: '#9A6E1F',
  gold2: '#8A6A22',
  goldChip: '#F4EAD4',
  goldChipBorder: '#E4D3A6',
  goldTint: '#F6EFD8',
  goldTint2: '#FBF7EE',
  brightGold: '#C9A24B',
  goldHover: '#7D5915',

  green: '#3E7A54',
  greenBg: '#E8EFE6',
  greenText: '#3A5A42',
  rust: '#A94E2B',
  rustBg: '#F4E1D7',
  amber: '#C2620F',
  blue: '#3E6E9A',
  blueBg: '#E4ECF3',
  purple: '#8A5A9A',
  purpleBg: '#EFE4F3',
  teal: '#2F8F86',
  bronze: '#B07A3D',
  greenBorder: '#CFE0CC',

  // Chart bands (oversight charts), best first
  band1: '#E1EAF4',
  band2: '#E2EEE2',
  band3: '#F7EDD6',
  band4: '#F2E2D5',
  band5: '#F4DFD5',
  chartLine: '#4A453B',

  shadow: '0 18px 48px -30px rgba(50,40,20,.4)',
};

/**
 * The same, dark: the app's near-black page, warm dark cards, and accents lifted so they keep
 * their contrast (gold #C9A24B, green #7FB58F on #1C1B19 and the like).
 */
const DARK: typeof LIGHT = {
  pageBg: '#121212',
  cardBg: '#1C1B19',
  cardBorder: '#2E2C28',
  innerBg: '#191816',
  fill1: '#24221F',
  fill2: '#211F1C',
  inputBg: '#1A1917',

  darkBg: '#2A2620',
  darkText: '#F3ECDD',
  darkMuted: '#B7AD98',
  darkMuted2: '#958B75',
  darkBorder: '#3A362F',
  darkGold: '#F4EAD4',
  onGold: '#1A1610',

  textPrimary: '#ECE6DA',
  textMuted: '#B3AA98',
  textLight: '#9C9483',
  textLighter: '#8C8574',
  textFaint: '#7E7766',
  chevron: '#8E8370',
  body: '#D6CFC2',
  body2: '#C9C1B2',
  ink: '#E4DDD0',

  border2: '#2C2A26',
  rowDivider: '#2A2824',
  barTrack: '#33302B',
  gridLine: '#2E2C28',
  inputBorder: '#3A3732',
  dashed: '#34312C',

  gold: '#C9A24B',
  gold2: '#B8975A',
  goldChip: '#3A3122',
  goldChipBorder: '#5A4A2A',
  goldTint: '#2C261B',
  goldTint2: '#24201A',
  brightGold: '#D8B25E',
  goldHover: '#E0BC6A',

  green: '#7FB58F',
  greenBg: '#1F2E24',
  greenText: '#9FCBA8',
  rust: '#D98A6A',
  rustBg: '#3A2219',
  amber: '#E8A05A',
  blue: '#86AED6',
  blueBg: '#1C2A38',
  purple: '#C39AD3',
  purpleBg: '#2E2236',
  teal: '#5FC2B8',
  bronze: '#D49A5C',
  greenBorder: '#2F4535',

  band1: '#1D2733',
  band2: '#1E2A20',
  band3: '#2E2819',
  band4: '#2E221B',
  band5: '#33201A',
  chartLine: '#D6CFC2',

  shadow: '0 18px 48px -30px rgba(0,0,0,.8)',
};

type Token = keyof typeof LIGHT;
const varName = (token: string) => `--coach-${token.replace(/[A-Z0-9]/g, (c) => `-${c.toLowerCase()}`)}`;
const declarations = (values: typeof LIGHT) =>
  (Object.keys(values) as Token[]).map((t) => `${varName(t)}:${values[t]};`).join('');

/** The variables, light by default, dark under `.dark`, light again on paper. */
export const COACH_THEME_CSS =
  `:root{${declarations(LIGHT)}}` +
  `.dark{${declarations(DARK)}color-scheme:dark;}` +
  `@media print{:root,.dark{${declarations(LIGHT)}}}`;

const STYLE_ID = 'coach-theme';
if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = COACH_THEME_CSS;
  document.head.appendChild(style);
}

/** The palette, as CSS variables: use these in styles; they follow the theme. */
export const dt = {
  ...(Object.fromEntries((Object.keys(LIGHT) as Token[]).map((t) => [t, `var(${varName(t)})`])) as Record<
    Token,
    string
  >),
  serif: "'Newsreader', Georgia, serif",
  sans: "'Public Sans', system-ui, sans-serif",
};

/** The light values themselves, for what can't take a variable (tests, a canvas). */
export const dtLight = LIGHT;
export const dtDark = DARK;

export interface Band {
  label: string;
  c: string;
  bg: string;
}

/**
 * Styling for a status label, keyed by the band's POSITION in the served order.
 *
 * This was a switch naming all five labels with a rust default, which made it
 * the sixth hand-maintained copy of the rubric and put the bottom band's colour
 * on any label it did not recognise. It is the leader's own dashboard, so a
 * renamed or added band showed every leader in it the worst colour on the
 * page. Same treatment as `coachService.statusColor`, for the same reason.
 */
const BAND_STYLES: Band[] = [
  { label: '', c: dt.green, bg: dt.greenBg },
  { label: '', c: dt.gold, bg: dt.goldChip },
  { label: '', c: dt.gold, bg: dt.goldChip },
  { label: '', c: dt.rust, bg: dt.rustBg },
  { label: '', c: dt.rust, bg: dt.rustBg },
];

/** Neutral, for a label this cannot place: unknown is not the same as bad. */
const BAND_UNPLACED = { c: dt.textLight, bg: dt.fill1 };

export function statusBand(status: string, bandLabels: string[] = []): Band {
  const style = spreadOver(bandLabels.indexOf(status), bandLabels.length, BAND_STYLES) ?? BAND_UNPLACED;
  return { label: status, c: style.c, bg: style.bg };
}

export interface DimensionBand {
  min: number;
  label: string;
}

export function dimensionBandIndex(score: number, bands: DimensionBand[]): number {
  if (bands.length === 0) return -1;
  const i = bands.findIndex((b) => score >= b.min);
  return i < 0 ? bands.length - 1 : i;
}

export function bandHeat(score: number, bands: DimensionBand[], palette: readonly string[]): string | undefined {
  return spreadOver(dimensionBandIndex(score, bands), bands.length, palette);
}

export function ratingForScore(score: number | null, bands: DimensionBand[] = []): Band {
  if (score == null) return { label: 'N/A', ...BAND_UNPLACED };
  const i = dimensionBandIndex(score, bands);
  const style = spreadOver(i, bands.length, BAND_STYLES) ?? BAND_UNPLACED;
  return { label: bands[i]?.label ?? '', c: style.c, bg: style.bg };
}

/**
 * Cluster accents, by POSITION in the served cluster order.
 *
 * These were a name→colour map with the four cluster names written out, which
 * made this file one of five hand-maintained copies of the rubric: renaming a
 * cluster silently dropped its accent, and the name-substring matcher below it
 * ("includes('teaching')") would have quietly mis-coded a new one.
 */
const CLUSTER_ACCENTS = [
  { c: dt.gold, bg: dt.goldChip },
  { c: dt.blue, bg: dt.blueBg },
  { c: dt.green, bg: dt.greenBg },
  { c: dt.purple, bg: dt.purpleBg },
];

/** Cluster name → display name + accent, given the served cluster order. */
export function clusterMeta(
  name: string,
  clusterNames: string[] = [],
): { name: string; c: string; bg: string } {
  const i = clusterNames.indexOf(name);
  const accent = i >= 0 ? CLUSTER_ACCENTS[i % CLUSTER_ACCENTS.length] : undefined;
  return { name, c: accent?.c ?? dt.textLight, bg: accent?.bg ?? dt.fill1 };
}

/** First name from a full name (for the greeting). */
export function firstName(name: string): string {
  return (name || '').trim().split(/\s+/)[0] || name;
}

/** Conventional letter grade for a 0–100 composite, the design leads with a
 *  letter grade (the number stays visible alongside it). */
export function letterGrade(score: number): string {
  const s = Math.round(score);
  if (s >= 97) return 'A+';
  if (s >= 93) return 'A';
  if (s >= 90) return 'A-';
  if (s >= 87) return 'B+';
  if (s >= 83) return 'B';
  if (s >= 80) return 'B-';
  if (s >= 77) return 'C+';
  if (s >= 73) return 'C';
  if (s >= 70) return 'C-';
  if (s >= 67) return 'D+';
  if (s >= 63) return 'D';
  if (s >= 60) return 'D-';
  return 'F';
}
