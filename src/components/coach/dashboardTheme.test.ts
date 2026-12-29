import { describe, expect, it } from 'vitest';

import { bandHeat, COACH_THEME_CSS, dt, dtDark, dtLight, ratingForScore, statusBand } from './dashboardTheme';

const BANDS = ['Exceptional', 'Strong', 'On Target', 'Developing', 'Early Stage'];

// The palette is CSS variables (light and dark); a band is a pair of them
const GREEN = dt.green;
const GREEN_BG = dt.greenBg;
const GOLD = dt.gold;
const GOLD_CHIP = dt.goldChip;
const RUST = dt.rust;
const RUST_BG = dt.rustBg;
const NEUTRAL = dt.textLight;
const NEUTRAL_BG = dt.fill1;

describe('a status band is coloured by its POSITION in the served order', () => {
  it('paints each of the five served bands the colour the handoff chose', () => {
    expect(BANDS.map((b) => statusBand(b, BANDS))).toEqual([
      { label: 'Exceptional', c: GREEN, bg: GREEN_BG },
      { label: 'Strong', c: GOLD, bg: GOLD_CHIP },
      { label: 'On Target', c: GOLD, bg: GOLD_CHIP },
      { label: 'Developing', c: RUST, bg: RUST_BG },
      { label: 'Early Stage', c: RUST, bg: RUST_BG },
    ]);
  });

  it('a RENAMED top band keeps the top colour', () => {
    expect(statusBand('Outstanding', ['Outstanding', 'Strong']).c).toBe(GREEN);
  });

  it('is NEUTRAL before the served bands arrive', () => {
    expect(statusBand('Strong', [])).toEqual({ label: 'Strong', c: NEUTRAL, bg: NEUTRAL_BG });
  });

  it('an unplaceable label is neutral, not the worst', () => {
    expect(statusBand('Nonsense', BANDS).c).toBe(NEUTRAL);
    expect(statusBand('', BANDS).c).toBe(NEUTRAL);
  });

  it('six served bands each get a colour, the first the best and the last the worst', () => {
    const six = [...BANDS, 'Sixth'];
    const colours = six.map((b) => statusBand(b, six).c);
    expect(colours[0]).toBe(GREEN);
    expect(colours[5]).toBe(RUST);
    expect(colours).not.toContain(NEUTRAL);
  });

  it('three served bands take the best, the middle and the worst colour', () => {
    const three = ['Top', 'Middle', 'Bottom'];
    expect(three.map((b) => statusBand(b, three).c)).toEqual([GREEN, GOLD, RUST]);
  });
});

const DIMENSION_BANDS = [
  { min: 5, label: 'Exemplary' },
  { min: 4, label: 'Strong' },
  { min: 3, label: 'On target' },
  { min: 2, label: 'Developing' },
  { min: 1, label: 'Early stage' },
];

describe('a dimension rating reads the SERVED dimension bands', () => {
  it('names and colours every one of the five served bands', () => {
    expect([5, 4, 3, 2, 1].map((s) => ratingForScore(s, DIMENSION_BANDS))).toEqual([
      { label: 'Exemplary', c: GREEN, bg: GREEN_BG },
      { label: 'Strong', c: GOLD, bg: GOLD_CHIP },
      { label: 'On target', c: GOLD, bg: GOLD_CHIP },
      { label: 'Developing', c: RUST, bg: RUST_BG },
      { label: 'Early stage', c: RUST, bg: RUST_BG },
    ]);
  });

  it('six served bands each get a colour, the best band the best and the lowest the worst', () => {
    const six = [{ min: 6, label: 'Model' }, ...DIMENSION_BANDS];
    const colours = [6, 5, 4, 3, 2, 1].map((s) => ratingForScore(s, six).c);
    expect(colours[0]).toBe(GREEN);
    expect(colours[5]).toBe(RUST);
    expect(colours).not.toContain(NEUTRAL);
  });

  it('a 4 is the band the explainer calls it, not a hardcoded ON TARGET', () => {
    expect(ratingForScore(4, DIMENSION_BANDS).label).toBe('Strong');
  });

  it('follows a renamed band', () => {
    expect(ratingForScore(5, [{ min: 5, label: 'Model' }, ...DIMENSION_BANDS.slice(1)]).label).toBe(
      'Model',
    );
  });

  it('is neutral and unlabelled before the served bands arrive', () => {
    expect(ratingForScore(4, [])).toEqual({ label: '', c: NEUTRAL, bg: NEUTRAL_BG });
  });

  it('a score below every band falls to the bottom band', () => {
    expect(ratingForScore(0, DIMENSION_BANDS).label).toBe('Early stage');
  });

  it('an unscored dimension is N/A', () => {
    expect(ratingForScore(null, DIMENSION_BANDS)).toEqual({ label: 'N/A', c: NEUTRAL, bg: NEUTRAL_BG });
  });
});

describe('a heat colour is picked by the band\'s position across however many bands are served', () => {
  const PALETTE = ['best', 'good', 'mid', 'low', 'worst'];
  const bands = (n: number) => Array.from({ length: n }, (_, i) => ({ min: n - 1 - i, label: `b${i}` }));

  it('maps five bands one to one', () => {
    expect([4, 3, 2, 1, 0].map((score) => bandHeat(score, bands(5), PALETTE))).toEqual(PALETTE);
  });

  it('gives every one of six bands a colour, the first the best and the last the worst', () => {
    const heats = [5, 4, 3, 2, 1, 0].map((score) => bandHeat(score, bands(6), PALETTE));
    expect(heats[0]).toBe('best');
    expect(heats[5]).toBe('worst');
    expect(heats.every((h) => PALETTE.includes(h as string))).toBe(true);
  });

  it('spreads three bands over the ends and the middle', () => {
    expect([2, 1, 0].map((score) => bandHeat(score, bands(3), PALETTE))).toEqual(['best', 'mid', 'worst']);
  });

  it('a single band takes the best colour, and no bands give no colour', () => {
    expect(bandHeat(1, bands(1), PALETTE)).toBe('best');
    expect(bandHeat(1, [], PALETTE)).toBeUndefined();
  });
});

describe('the palette follows the theme', () => {
  it('is CSS variables, with the handoff’s colours when light and a dark set under .dark', () => {
    expect(dt.green).toBe('var(--coach-green)');
    expect(dt.band1).toBe('var(--coach-band-1)');
    expect(dtLight.green).toBe('#3E7A54');
    expect(COACH_THEME_CSS).toContain(':root{--coach-page-bg:#ECECEA;');
    expect(COACH_THEME_CSS).toContain(`.dark{--coach-page-bg:${dtDark.pageBg};`);
  });

  it('prints light whatever the theme', () => {
    expect(COACH_THEME_CSS).toMatch(/@media print\{:root,\.dark\{--coach-page-bg:#ECECEA;/);
  });

  it('is in the page once', () => {
    expect(document.querySelectorAll('#coach-theme')).toHaveLength(1);
  });
});
