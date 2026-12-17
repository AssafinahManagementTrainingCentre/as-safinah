import { test, expect } from '@playwright/test';

// Never send test submissions to the real Supabase project.
test.beforeEach(async ({ page }) => {
  await page.route('**/rest/v1/rpc/submit_*', route => route.fulfill({ json: '00000000-0000-4000-8000-000000000000' }));
});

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
      await expect(main.locator(`a[href="#/apply/${id}"]`)).toHaveCount(2);
      await expect(main.locator('#interest-form')).toHaveCount(0);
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

test('Management enrol button opens the enrolment form with the course chosen', async ({ page }) => {
  await page.goto('/#/course/management');
  await page.locator('.course-hero a[href="#/apply/management"]').click();
  await expect(page.locator('#enrol-course')).toHaveValue('management');
  await page.goto('/#/apply/leadership');
  await expect(page.locator('#enrol-course')).toHaveValue('leadership');
});
