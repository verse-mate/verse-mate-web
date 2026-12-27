import type { Page, Locator } from '@playwright/test';

export class LoginPage {
  readonly page: Page;
  readonly googleButton: Locator;
  readonly appleButton: Locator;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly firstNameInput: Locator;
  readonly lastNameInput: Locator;
  readonly modeToggle: Locator;
  /** Returns to /menu. */
  readonly backButton: Locator;
  readonly errorMessage: Locator;

  constructor(page: Page) {
    this.page = page;
    this.googleButton = page.getByTestId('login-google-button');
    this.appleButton = page.getByTestId('login-apple-button');
    this.emailInput = page.getByTestId('login-email');
    this.passwordInput = page.getByTestId('login-password');
    this.firstNameInput = page.getByTestId('signup-first-name');
    this.lastNameInput = page.getByTestId('signup-last-name');
    this.modeToggle = page.getByTestId('login-mode-toggle');
    this.backButton = page.getByTestId('login-back-button');
    this.errorMessage = page.getByTestId('login-error');
  }

  async goto(path: '/login' | '/create-account' = '/login') {
    await this.page.goto(path);
  }

  async waitForForm() {
    await this.emailInput.waitFor({ state: 'visible' });
  }

  async signIn(email: string, password: string) {
    await this.waitForForm();
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.page.getByTestId('login-submit').click();
  }

  async signUp(email: string, password: string, firstName: string, lastName: string) {
    await this.waitForForm();
    if (!(await this.firstNameInput.isVisible().catch(() => false))) {
      await this.modeToggle.click();
      await this.firstNameInput.waitFor({ state: 'visible' });
    }
    await this.firstNameInput.fill(firstName);
    await this.lastNameInput.fill(lastName);
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.page.getByTestId('signup-submit').click();
  }
}
