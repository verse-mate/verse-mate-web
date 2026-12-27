import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/login.page';

/** Auth — ways off the login page, and between it and account creation. */
test.describe('Auth — login page navigation', () => {
  test('back returns to /menu', async ({ page }) => {
    const login = new LoginPage(page);
    await login.goto('/login');
    await login.backButton.click();
    await expect(page).toHaveURL(/\/menu(?:\/|$)|\/read|\/bible\//);
  });

  test('"Continue without an account" opens the reader', async ({ page }) => {
    const login = new LoginPage(page);
    await login.goto('/login');
    await page.getByTestId('login-continue-guest').click();
    await expect(page).toHaveURL(/\/read|\/bible\//);
  });

  test('the link under the form switches between login and account creation', async ({ page }) => {
    const login = new LoginPage(page);
    await login.goto('/login');
    await expect(page.getByText("Don't have an account?")).toBeVisible();
    await login.modeToggle.click();

    await expect(page).toHaveURL(/\/create-account$/);
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
    await expect(page.getByText('Already have an account?')).toBeVisible();

    await login.modeToggle.click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  });
});
