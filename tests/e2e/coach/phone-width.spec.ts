import { expect, type Page, test } from '@playwright/test';

import { API, capture, LEADER_ID, NEWEST_ID, serve, useCoachApi } from './fixtures';

/** A program month with leaders in it, for the trends tables (the shared
 *  fake's month is empty). One name is long, as real ones can be. */
async function serveProgramMonth(page: Page) {
  const leaders = ['Avery Hollis', 'Ezra Holt', 'Maribel Ortega-Lindqvist'].map((name, i) => ({
    id: `leader-${i}`,
    name,
    group: 'Saturday Morning Study',
    sessions: 3,
    avgScore: 82 - i * 6,
    status: 'Strong',
    statusEmoji: '🟢',
    delta: 1.5,
    dimensions: Array.from({ length: 12 }, (_, n) => ({ n: n + 1, name: `Dimension ${n + 1}`, avg: 4 - (n % 3) / 2 })),
  }));
  await serve(page, (url) => url.href.startsWith(`${API}/coach/admin/monthly?`), (route) => {
    const month = new URL(route.request().url()).searchParams.get('month') ?? '';
    return route.fulfill({
      json: {
        month,
        monthLabel: month,
        program: { sessions: 9, activeLeaders: 3, newcomers: 2, avgScore: 76, clusters: [], delta: 1.2 },
        leaders,
        availableMonths: [month],
        narrative: null,
      },
    });
  });
}

async function pageWideOverflow(page: Page) {
  return page.evaluate(() => {
    const width = window.innerWidth;
    const scrollers = [document.documentElement, ...document.querySelectorAll<HTMLElement>('body *')].filter((el) => {
      if (el === document.documentElement) return true;
      const style = getComputedStyle(el);
      return /(auto|scroll)/.test(style.overflowX) && el.getBoundingClientRect().width >= width - 1;
    });
    return scrollers.map((el) => el.scrollWidth - el.clientWidth).filter((extra) => extra > 0);
  });
}

for (const width of [390, 360]) {
  test.describe(`The admin coach portal at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 } });

    test('the dashboard does not pan sideways', async ({ page }) => {
      await useCoachApi(page, { admin: true });
      await page.goto('/coach');
      await expect(page.getByTestId(`oversight-roster-${LEADER_ID}`)).toBeVisible();
      expect(await pageWideOverflow(page)).toEqual([]);
    });

    test("a leader's row keeps every part inside the card, none on top of another", async ({ page }) => {
      await useCoachApi(page, { admin: true });
      await page.goto('/coach');
      const row = page.getByTestId(`oversight-roster-${LEADER_ID}`);
      await expect(row).toBeVisible();
      const clashes = await row.evaluate((card) => {
        const box = card.getBoundingClientRect();
        const parts = [...card.children].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0);
        const outside = parts.filter((r) => r.left < box.left - 0.5 || r.right > box.right + 0.5).length;
        let overlaps = 0;
        for (let i = 0; i < parts.length; i++)
          for (let j = i + 1; j < parts.length; j++) {
            const a = parts[i];
            const b = parts[j];
            if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5) overlaps++;
          }
        return { outside, overlaps };
      });
      expect(clashes).toEqual({ outside: 0, overlaps: 0 });
    });

    test("a leader's page does not pan sideways", async ({ page }) => {
      await useCoachApi(page, { admin: true });
      await page.goto('/coach');
      await page.getByTestId(`oversight-roster-${LEADER_ID}`).click();
      await expect(page.getByTestId('oversight-back')).toBeVisible();
      expect(await pageWideOverflow(page)).toEqual([]);
    });

    test('the nav folds into a Menu that lists only what coaches need, with no settings entry', async ({ page }, testInfo) => {
      await useCoachApi(page, { admin: true });
      await page.goto('/coach');
      await expect(page.getByTestId(`oversight-roster-${LEADER_ID}`)).toBeVisible();
      await expect(page.getByLabel(/settings/i)).toHaveCount(0);
      const menu = page.getByTestId('oversight-menu-button');
      expect((await menu.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await menu.click();
      const list = page.getByTestId('oversight-menu');
      await expect(list.getByRole('button')).toHaveText(['Dashboard', 'Trends', 'Class schedule', 'My classes']);
      for (const item of await list.getByRole('button').all()) expect((await item.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(await pageWideOverflow(page)).toEqual([]);
      await capture(page, testInfo, `phone-${width}-oversight-menu`);
    });

    test("a session card on a leader's page keeps its title readable, the comment count under it", async ({ page }, testInfo) => {
      await useCoachApi(page, { admin: true });
      await page.goto('/coach');
      await page.getByTestId(`oversight-roster-${LEADER_ID}`).click();
      const head = page.getByTestId(`oversight-class-head-${NEWEST_ID}`);
      await expect(head).toHaveAttribute('data-layout', 'stacked');
      const [title, meta] = await head.evaluate((el) => [...el.children].map((c) => c.getBoundingClientRect().toJSON()));
      // The session's text gets the card's width, not one word's.
      expect(title.width).toBeGreaterThan(200);
      expect(meta.top).toBeGreaterThanOrEqual(title.bottom - 0.5);
      await capture(page, testInfo, `phone-${width}-class-card`, head);
    });

    test("a session card's comment field spans the card, its button under it, and the page fills the screen", async ({ page }, testInfo) => {
      await useCoachApi(page, { admin: true });
      await page.goto('/coach');
      await page.getByTestId(`oversight-roster-${LEADER_ID}`).click();
      const row = page.getByTestId(`oversight-comment-row-${NEWEST_ID}`);
      await expect(row).toHaveAttribute('data-layout', 'stacked');
      const [rowBox, field, send] = [await row.boundingBox(), await page.getByTestId(`oversight-comment-${NEWEST_ID}`).boundingBox(), await page.getByTestId(`oversight-comment-send-${NEWEST_ID}`).boundingBox()];
      expect(field!.width).toBeGreaterThanOrEqual(rowBox!.width - 1);
      expect(send!.y).toBeGreaterThanOrEqual(field!.y + field!.height - 0.5);
      expect(send!.x + send!.width).toBeLessThanOrEqual(rowBox!.x + rowBox!.width + 0.5);
      // No card inset in the page: the content starts 16 px from the screen's edge
      const frame = await page.getByTestId('coach-frame').boundingBox();
      expect(frame!.x).toBeLessThanOrEqual(0.5);
      expect(frame!.width).toBeGreaterThanOrEqual(width - 1);
      expect(await pageWideOverflow(page)).toEqual([]);
      await capture(page, testInfo, `phone-${width}-comment-field`, row);
    });

    test("a session's full report, opened from a leader's page, does not pan sideways", async ({ page }, testInfo) => {
      await useCoachApi(page, { admin: true });
      await page.goto('/coach');
      await page.getByTestId(`oversight-roster-${LEADER_ID}`).click();
      await page.getByTestId(`oversight-class-${NEWEST_ID}`).click();
      const facts = page.getByTestId('coach-session-facts');
      await expect(facts).toBeVisible();
      const spill = await facts.evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(spill).toBeLessThanOrEqual(0);
      expect(await pageWideOverflow(page)).toEqual([]);
      await capture(page, testInfo, `phone-${width}-session-facts`, facts);

      await page.getByTestId('coach-tab-scorecard').click();
      await expect(page.getByTestId('coach-dim-1')).toHaveAttribute('data-layout', 'stacked');
      expect(await pageWideOverflow(page)).toEqual([]);
      await capture(page, testInfo, `phone-${width}-scorecard`, page.getByTestId('coach-dim-1'));
    });

    test('program trends keep every leader name in view while the numbers scroll', async ({ page }, testInfo) => {
      await useCoachApi(page, { admin: true });
      await serveProgramMonth(page);
      await page.goto('/coach');
      await expect(page.getByTestId(`oversight-roster-${LEADER_ID}`)).toBeVisible();
      await page.getByTestId('oversight-menu-button').click();
      await page.getByTestId('oversight-menu').getByRole('button', { name: 'Trends' }).click();
      await expect(page.getByText('Dimension heat map')).toBeVisible();
      expect(await pageWideOverflow(page)).toEqual([]);

      const name = page.getByTestId('oversight-heat-name').last();
      await expect(name).toHaveText('Maribel Ortega-Lindqvist');
      const scroller = name.locator('xpath=ancestor::div[contains(@style, "overflow-x")][1]');
      await scroller.evaluate((el) => el.scrollBy({ left: 400 }));
      expect(await scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
      const [nameBox, scrollerBox] = [await name.boundingBox(), await scroller.boundingBox()];
      expect(Math.abs(nameBox!.x - scrollerBox!.x)).toBeLessThanOrEqual(1);
      await capture(page, testInfo, `phone-${width}-heat-map`, scroller);
    });
  });

  test.describe(`The leader coach portal at ${width}px`, () => {
    test.use({ viewport: { width, height: 800 } });

    for (const path of ['/coach', '/coach/sessions', '/coach/trends']) {
      test(`${path} does not pan sideways`, async ({ page }, testInfo) => {
        await useCoachApi(page);
        await page.goto(path);
        await expect(page.getByTestId('coach-nav')).toHaveAttribute('data-layout', 'own-row');
        await expect(page.getByTestId('coach-loading')).toHaveCount(0);
        expect(await pageWideOverflow(page)).toEqual([]);
        for (const link of await page.getByTestId('coach-nav').getByRole('link').all()) {
          expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        }
        await capture(page, testInfo, `phone-${width}-leader${path.replace(/\//g, '-')}`);
      });
    }

    test('the old Coach Settings address lands on Class settings, under the classes', async ({ page }, testInfo) => {
      await useCoachApi(page);
      await page.goto('/coach/settings');
      await expect(page).toHaveURL(/\/coach\/sessions#class-settings$/);
      const settings = page.getByTestId('coach-class-settings');
      await expect(settings).toBeInViewport();
      await expect(settings.getByLabel('Affiliated church')).toBeVisible();
      await expect(settings.getByLabel('Your Bible coach')).toBeVisible();
      expect(await pageWideOverflow(page)).toEqual([]);
      await capture(page, testInfo, `phone-${width}-class-settings`, settings);
    });
  });
}
