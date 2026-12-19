import { expect, type Page, test } from '@playwright/test';

import { LEADER_ID, useCoachApi } from './fixtures';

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
  });
}
