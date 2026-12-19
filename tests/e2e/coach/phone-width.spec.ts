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

    test("a leader's page does not pan sideways", async ({ page }) => {
      await useCoachApi(page, { admin: true });
      await page.goto('/coach');
      await page.getByTestId(`oversight-roster-${LEADER_ID}`).click();
      await expect(page.getByTestId('oversight-back')).toBeVisible();
      expect(await pageWideOverflow(page)).toEqual([]);
    });
  });
}
