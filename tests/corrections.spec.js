import { test, expect } from '@playwright/test';

// Corrections list, December 2026: one enrolment status for Management, course details from Handbook V3.
test.beforeEach(async ({ page }) => {
  await page.route('**/rest/v1/rpc/**', route => route.fulfill({ json: null }));
});

const status = { en: 'Enrolment opens soon', ar: 'التسجيل يُفتح قريبًا', tr: 'Kayıtlar yakında açılıyor' };
const places = ['/#/course/management', '/#/apply', '/#/apply/management', '/#/programmes', '/#/course/management/module/1', '/#/voyage'];

for (const lang of Object.keys(status)) {
  test(`Management shows one enrolment status everywhere in ${lang}`, async ({ page }) => {
    await page.addInitScript(value => localStorage.setItem('safinah-language', value), lang);
    for (const place of places) {
      await page.goto(place);
      const main = page.locator('#main');
      await expect(main, place).toContainText(status[lang]);
      for (const old of ['Boarding soon', 'Enrolment is open', 'Open for enrolment', 'Enrolment will open later', 'الصعود قريباً', 'التسجيل مفتوح', 'Yakında biniş', 'Kayıtlar açık', 'Kayda açık']) {
        await expect(main, `${place} still says ${old}`).not.toContainText(old);
      }
    }
  });
}

test('the Management form still works as early registration', async ({ page }) => {
  await page.goto('/#/apply/management');
  await expect(page.locator('#enrolment-form')).toBeVisible();
  await expect(page.locator('#main')).toContainText('Enrolment opens soon — register your interest');
});

test('course details follow Handbook Version 3', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.locator('#main')).toContainText('A self-test at the end of every section');
  await expect(page.locator('#main')).not.toContainText('Ten honest self-tests');
  await page.goto('/#/enquiries');
  await expect(page.locator('#main')).toContainText('Each session runs for about 90 minutes');
  await expect(page.locator('#main')).not.toContainText('45 to 90');
  await page.goto('/#/course/management/module/6');
  await expect(page.locator('#main h1')).toHaveText('Obligation and Purpose');
});

test('Arabic stats line uses the singular after 12 and 16', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('safinah-language', 'ar'));
  await page.goto('/#/');
  await expect(page.locator('#main')).toContainText('12 محطة · 16 إحاطة');
});

test('Turkish keeps the brand as AS SAFINAH without a dotted capital I', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('safinah-language', 'tr'));
  for (const place of ['/#/', '/#/programmes']) {
    await page.goto(place);
    expect(await page.locator('body').innerText()).not.toContain('SAFİNAH');
  }
});

test('home shows the supplied photos and sound starts off', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.locator('.visual-strip img')).toHaveCount(3);
  for (const image of await page.locator('.visual-strip img').all()) {
    await expect(image).toHaveJSProperty('complete', true);
    expect(await image.evaluate(element => element.naturalWidth)).toBeGreaterThan(0);
  }
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#sound-toggle').click();
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'true');
});

test('laptop widths keep the header menu visible', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/#/');
  await expect(page.locator('.desktop-nav')).toBeVisible();
  await expect(page.locator('#menu-toggle')).toBeHidden();
});

test('Arabic footer gives the full centre name and website link', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('safinah-language', 'ar'));
  await page.goto('/#/');
  const footer = page.locator('.site-footer');
  await expect(footer).toContainText('مركز السفينة للتميّز الإنساني');
  await expect(footer.locator('a[href="https://as-safinah.org/"]')).toBeVisible();
  await expect(footer).not.toContainText('As Safinah Centre for Humanitarian Excellence');
});

test('Support page sends donations to One Nation and keeps fees separate', async ({ page }) => {
  await page.goto('/#/support');
  const donate = page.locator('#donate a');
  await expect(donate).toHaveAttribute('href', /^https:\/\/donate\.onenationuk\.org\/donate\?formId=1300/);
  await expect(donate).toHaveAttribute('target', '_blank');
  await expect(page.locator('#fees')).toContainText('Course fees and other payments');
  await expect(page.locator('#fees-cash')).toContainText('cash at the centre');
  for (const lang of ['ar', 'tr', 'ru']) {
    await page.evaluate(value => localStorage.setItem('safinah-language', value), lang);
    await page.reload();
    expect(await page.locator('#main').innerText()).not.toMatch(/\bsupport[A-Z]\w+/);
  }
});
