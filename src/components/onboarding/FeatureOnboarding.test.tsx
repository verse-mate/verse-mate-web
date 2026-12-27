import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FeatureOnboarding from './FeatureOnboarding';

const STORAGE_KEY = 'versemate-onboarding-seen';
const COOKIE_KEY = 'vm_onboarded';

function clearCookie() {
  document.cookie = `${COOKIE_KEY}=; max-age=0; path=/`;
}

// The seven screen titles in their intended order: an opening verse screen and
// two intro screens, then the three existing reading-feature screens, and the
// closing languages screen (which shows the finish action).
const SCREEN_TITLES = [
  'Explore any book. Any verse.',
  'Understand Scripture at every level',
  'Explore the bigger story',
  'Greek & Hebrew, one click away',
  'The inductive method, step by step',
  'See the whole book at a glance',
  'Multiple languages. Always free. Worldwide.',
];

function renderOnboarding() {
  return render(
    <MemoryRouter initialEntries={['/read']}>
      <FeatureOnboarding />
    </MemoryRouter>,
  );
}

describe('FeatureOnboarding', () => {
  beforeEach(() => {
    localStorage.clear();
    clearCookie();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
  });

  it('shows the welcome screen first on a fresh visit', () => {
    renderOnboarding();
    expect(screen.getByText(SCREEN_TITLES[0])).toBeInTheDocument();
  });

  it('advances through all seven screens in order, then finishes on the last', () => {
    renderOnboarding();

    for (let i = 0; i < SCREEN_TITLES.length; i++) {
      expect(screen.getByText(SCREEN_TITLES[i])).toBeInTheDocument();
      if (i < SCREEN_TITLES.length - 1) {
        fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      }
    }

    // Final screen swaps the "Next"/"Skip" pair for the finish action.
    expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Start reading' }));
    expect(localStorage.getItem(STORAGE_KEY)).toBe('1');
    expect(screen.queryByText(SCREEN_TITLES[SCREEN_TITLES.length - 1])).toBeNull();
  });

  it('persists the seen flag and hides when skipped', () => {
    renderOnboarding();
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(localStorage.getItem(STORAGE_KEY)).toBe('1');
    expect(screen.queryByText(SCREEN_TITLES[0])).toBeNull();
  });

  it("stays off a class's recordings page and leaves the visit unrecorded", () => {
    render(
      <MemoryRouter initialEntries={['/class/0123456789abcdef0123456789abcdef']}>
        <FeatureOnboarding />
      </MemoryRouter>,
    );
    expect(screen.queryByText(SCREEN_TITLES[0])).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('stays off an invitation, which has its own first words, and leaves the visit unrecorded', () => {
    render(
      <MemoryRouter initialEntries={['/join/k7qm2xtr9a4bcdef']}>
        <FeatureOnboarding />
      </MemoryRouter>,
    );
    expect(screen.queryByText(SCREEN_TITLES[0])).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('stays off the coaching portal opened from the mobile app, which runs its own onboarding', () => {
    sessionStorage.setItem('coach_in_app', '1');
    render(
      <MemoryRouter initialEntries={['/coach']}>
        <FeatureOnboarding />
      </MemoryRouter>,
    );
    expect(screen.queryByText(SCREEN_TITLES[0])).toBeNull();
  });

  it('does not show once the seen flag is already set', () => {
    localStorage.setItem(STORAGE_KEY, '1');
    renderOnboarding();
    expect(screen.queryByText(SCREEN_TITLES[0])).toBeNull();
  });

  it('records the visit (localStorage + cookie) as soon as the tour is shown', () => {
    renderOnboarding();
    // Shown on this fresh visit …
    expect(screen.getByText(SCREEN_TITLES[0])).toBeInTheDocument();
    // … and already marked visited, so a returning visitor is suppressed even
    // if they never click Skip / finish (e.g. they just close the tab).
    expect(localStorage.getItem(STORAGE_KEY)).toBe('1');
    expect(document.cookie).toContain(`${COOKIE_KEY}=1`);
  });

  it.each([
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/131.0.0.0 Safari/537.36',
    'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Google-InspectionTool/1.0;)',
  ])('stays closed for a crawler, which renders every page as a first visit: %s', (userAgent) => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
    renderOnboarding();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it.each([
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Linux; Android 13; CUBOT KingKong 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36',
  ])('still opens for a person on a first visit: %s', (userAgent) => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
    renderOnboarding();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('marks the open tour as kept out of search snippets', () => {
    renderOnboarding();
    expect(screen.getByRole('dialog')).toHaveAttribute('data-nosnippet');
  });

  it('does not show when only the cookie signal is present (localStorage cleared)', () => {
    // Simulates privacy tooling wiping localStorage while the cookie survives.
    document.cookie = `${COOKIE_KEY}=1; path=/`;
    localStorage.clear();
    renderOnboarding();
    expect(screen.queryByText(SCREEN_TITLES[0])).toBeNull();
  });
});
