import { test, expect } from '@playwright/test';

const ids = ['management', 'leadership', 'education', 'languages', 'it-digital', 'engineering', 'research'];
const keyLike = /\b(course|interest|enrol|enq)[A-Z]\w+/;

for (const lang of ['en', 'ar', 'tr', 'ru']) {
  for (const id of ids) {
    test(`${id} course page renders in ${lang}`, async ({ page }) => {
      await page.addInitScript(value => localStorage.setItem('safinah-language', value), lang);
      await page.goto(`/#/course/${id}`);
      const main = page.locator('#main');
      await expect(main.locator('h1')).toBeVisible();
      await expect(main.locator('.course-facts dd')).toHaveCount(2);
      await expect(main.locator('.module-card')).toHaveCount(6);
      await expect(main.locator('#outline tbody tr')).toHaveCount(6);
      await expect(main).not.toContainText('undefined');
      expect(await main.innerText()).not.toMatch(keyLike);
      if (id === 'management') {
        await expect(main.locator('a[href="#/apply/management"]')).toHaveCount(2);
        await expect(main.locator('#interest-form')).toHaveCount(0);
      } else {
        await expect(main.locator('#interest-form')).toBeVisible();
        await expect(main.locator('a[href^="#/apply"]')).toHaveCount(0);
      }
    });
  }
}

test('course pages use the brochure names and porthole graphics', async ({ page }) => {
  await page.goto('/#/course/engineering');
  await expect(page.locator('h1')).toHaveText('Introduction to Technical Drawing & Design');
  await expect(page.locator('.badges')).toContainText('Entry requirement');
  await expect(page.locator('.course-porthole img')).toHaveAttribute('src', 'assets/portholes/engineering.webp');
  expect(await page.locator('.course-porthole img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  await page.goto('/#/course/leadership');
  await expect(page.locator('.course-porthole img')).toHaveAttribute('src', 'assets/portholes/leadership.webp');
  await page.goto('/#/course/languages');
  await expect(page.locator('.course-extra-graphic img')).toHaveAttribute('src', 'assets/portholes/four-languages.webp');
});

test('register interest builds an email draft for the programme', async ({ page }) => {
  await page.goto('/#/course/languages');
  await page.getByRole('button', { name: 'Register interest' }).first().click();
  await expect(page.locator('#interest')).toBeFocused();
  await page.locator('#interest-name').fill('Test Learner');
  await page.locator('#interest-email').fill('learner@example.com');
  await page.locator('#interest-learn').selectOption('turkish');
  await page.locator('#interest-class-lang').selectOption('arabic');
  await page.locator('#interest-form button[type="submit"]').click();
  await expect(page.locator('#interest-draft')).toBeHidden();
  await page.locator('#interest-form [name="consent"]').check();
  await page.locator('#interest-form button[type="submit"]').click();
  await expect(page.locator('#interest-draft-text')).toHaveValue(/04 Languages[\s\S]*Test Learner[\s\S]*learner@example\.com[\s\S]*Turkish[\s\S]*Arabic/);
  const href = await page.locator('#interest-open-email').getAttribute('href');
  expect(href).toContain('mailto:bilalsadik@as-safinah.org');
  expect(decodeURIComponent(href)).toContain('[Interest] Languages');
});

test('Management enrol button opens the enrolment form with the course chosen', async ({ page }) => {
  await page.goto('/#/course/management');
  await page.locator('.course-hero a[href="#/apply/management"]').click();
  await expect(page.locator('#enrol-course')).toHaveValue('management');
  await page.goto('/#/apply/leadership');
  await expect(page.locator('#interest-form')).toHaveAttribute('data-course', 'leadership');
});
