import { test, expect, type Page } from '@playwright/test';

/**
 * Memorize: add a verse from Verse Insight, find it again from the menu, take
 * it through the four steps, and see the count kept for each.
 *
 * Runs on both projects. On desktop Memorize lives in the right panel beside
 * the Bible; on a phone it is the /memorize pages.
 */

const isDesktop = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024;

async function addFirstVerse(page: Page) {
  await page.goto('/bible/genesis/1');
  const verse = page.locator('[data-verse="1"]').first();
  await verse.waitFor({ state: 'visible' });
  if (isDesktop(page)) await verse.click();
  else await page.goto('/bible/genesis/1?v=1&insight=1');
  await expect(page.getByRole('dialog', { name: 'Verse Insight' })).toBeVisible();
  await page.getByTestId('memorize-button').click();
  await expect(page.getByTestId('memorize-button')).toHaveText('Practice');
  await page.getByRole('dialog', { name: 'Verse Insight' }).getByRole('button', { name: 'Close' }).click();
}

async function openFromMenu(page: Page) {
  if (isDesktop(page)) {
    await page.getByTestId('desktop-hamburger-menu-button').click();
    await page.locator('.menu-panel').getByRole('button', { name: 'Memorize' }).click();
  } else {
    await page.goto('/menu');
    await page.getByTestId('menu-item-memorize').click();
  }
  await expect(page.getByTestId('memorize-list')).toBeVisible();
}

async function openMyVerses(page: Page) {
  await openFromMenu(page);
  await page.getByTestId('memorize-tab-mine').click();
}

/** The words still hidden, in order, worked out from the full verse. */
async function hiddenWords(page: Page, verse: string): Promise<string[]> {
  const words = verse.split(/\s+/).map(w => w.replace(/[^\p{L}\p{N}'’]/gu, ''));
  const hidden = await page
    .getByTestId('memorize-verse-words')
    .locator('.mz-word')
    .evaluateAll(els => els.map(el => !!el.querySelector('[role="img"]')));
  expect(hidden).toHaveLength(words.length);
  return words.filter((_, i) => hidden[i]);
}

async function placeTiles(page: Page, verse: string) {
  for (const word of await hiddenWords(page, verse)) {
    await page.locator('[data-testid="memorize-tile"][aria-disabled="false"]').getByText(word, { exact: true }).first().click();
  }
}

test('a verse added from Verse Insight is practiced from the menu, with a count per step', async ({ page }) => {
  await addFirstVerse(page);
  await openMyVerses(page);
  await expect(page.getByTestId('memorize-up-next')).toContainText('Genesis 1:1');
  // Shown once: the verse up next is not listed again below.
  await expect(page.getByTestId('memorize-item')).toHaveCount(0);
  await page.getByTestId('memorize-up-next').getByRole('button').click();

  const verse = (await page.getByTestId('memorize-verse').locator('.mz-verse').innerText()).trim();
  await expect(page.getByTestId('memorize-count-blanks')).toHaveText('Right 0 times');
  await expect(page.getByTestId('memorize-step-rebuild')).toBeDisabled();

  await page.getByRole('button', { name: 'Start: Fill the blanks' }).click();
  await placeTiles(page, verse);
  await expect(page.getByTestId('memorize-result')).toContainText('right 1 time');
  await page.getByRole('button', { name: 'Practice again' }).click();
  await placeTiles(page, verse);
  await expect(page.getByTestId('memorize-result')).toContainText('right 2 times');

  await page.getByRole('button', { name: /^Next step/ }).click();
  await placeTiles(page, verse);

  await page.getByRole('button', { name: /^Next step/ }).click();
  await page.getByRole('button', { name: "I'm ready" }).click();
  await page.getByTestId('memorize-word-input').pressSequentially(verse, { delay: 15 });

  await page.getByRole('button', { name: /^Next step/ }).click();
  await page.getByTestId('memorize-write-input').fill(verse.split(' ').slice(1).join(' '));
  await page.getByTestId('memorize-check').click();
  await expect(page.getByTestId('memorize-not-quite').locator('.mz-missed')).toHaveCount(1);
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.getByTestId('memorize-write-input').fill(verse.toLowerCase());
  await page.getByTestId('memorize-check').click();
  await expect(page.getByTestId('memorize-result')).toContainText("You've memorized this verse");
  await expect(page.getByTestId('memorize-result')).toContainText('tomorrow');

  // Back to the Bible, then in again from the menu: everything is still there.
  await page.goto('/bible/genesis/1');
  await openMyVerses(page);
  await expect(page.getByTestId('memorize-section-memorized')).toContainText('Refresh tomorrow');
  await page.getByTestId('memorize-item').click();
  await expect(page.getByTestId('memorize-count-blanks')).toHaveText('Right 2 times');
  for (const step of ['rebuild', 'letters', 'write'])
    await expect(page.getByTestId(`memorize-count-${step}`)).toHaveText('Right 1 time');
});

test('leaving a step partway keeps the place', async ({ page }) => {
  await addFirstVerse(page);
  await openMyVerses(page);
  await page.getByTestId('memorize-up-next').getByRole('button').click();
  const verse = (await page.getByTestId('memorize-verse').locator('.mz-verse').innerText()).trim();
  await page.getByRole('button', { name: 'Start: Fill the blanks' }).click();
  const [first, ...rest] = await hiddenWords(page, verse);
  await page.getByTestId('memorize-tile').getByText(first, { exact: true }).first().click();

  await page.goto('/bible/genesis/1');
  await openMyVerses(page);
  await page.getByTestId('memorize-up-next').getByRole('button').click();
  await page.getByRole('button', { name: 'Continue: Fill the blanks' }).click();
  expect(await hiddenWords(page, verse)).toEqual(rest);
});

test('a verse is added from the top 100', async ({ page }) => {
  await page.goto('/bible/genesis/1');
  await openFromMenu(page);
  const first = page.getByTestId('memorize-popular').first();
  await expect(first).toContainText('John 3:16');
  // Anywhere on the card adds the verse.
  await first.getByText('John 3:16').click();
  await expect(first).toHaveAccessibleName(/is on your list/);
  await page.getByTestId('memorize-tab-mine').click();
  await expect(page.getByTestId('memorize-up-next')).toContainText('John 3:16');
  await page.getByTestId('memorize-up-next').getByRole('button').click();
  await expect(page.getByTestId('memorize-verse')).toContainText('John 3:16');
});

test('Pick from the Bible opens the search, and the chosen verse is added and opened', async ({ page }) => {
  await page.goto('/bible/genesis/1');
  await page.locator('[data-verse="1"]').first().waitFor({ state: 'visible' });
  await openFromMenu(page);
  await page.getByTestId('memorize-pick').click();
  await page.getByTestId('tab-new-testament').click();
  await page.getByTestId('book-item-john').click();
  await page.getByTestId('chapter-3').click();
  await page.getByTestId('pick-verse-16').click();
  await expect(page.getByTestId('memorize-verse')).toContainText('John 3:16');
  await expect(page.getByTestId('books-search-input')).toHaveCount(0);

  // The explanation opens over Memorize, and closing it comes back to the verse.
  await page.getByTestId('memorize-explain').click();
  const insight = page.getByRole('dialog', { name: 'Verse Insight' });
  await expect(insight).toContainText('John 3:16');
  await insight.getByRole('button', { name: 'Close' }).click();
  await expect(insight).toHaveCount(0);
  await expect(page.getByTestId('memorize-verse')).toContainText('John 3:16');

  // Verses can be added on either side, and taken off again without losing the card.
  await page.getByTestId('memorize-add-previous-verse').click();
  await expect(page.getByTestId('memorize-verse')).toContainText('John 3:15-16');
  await page.getByTestId('memorize-add-next-verse').click();
  await expect(page.getByTestId('memorize-verse')).toContainText('John 3:15-17');
  await page.getByRole('button', { name: 'Remove verses 15 and 17' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByTestId('memorize-verse').getByRole('heading', { name: 'John 3:16', exact: true })).toBeVisible();
});
