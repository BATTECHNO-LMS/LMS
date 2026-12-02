const { test, expect } = require('@playwright/test');
const {
  installIsolatedApiMocks,
  injectSyntheticSession,
  SYNTH_OPP_ID,
} = require('./mockApi.cjs');

test.describe('Isolated authenticated route smoke (mocked API)', () => {
  test('blocks production hosts and loads admin FT manage shell', async ({ page }) => {
    const blocked = [];
    page.on('requestfailed', (req) => {
      const u = req.url();
      if (/eprojecto\.com|neon\.tech/i.test(u)) blocked.push(u);
    });

    await installIsolatedApiMocks(page, 'admin');
    await injectSyntheticSession(page, 'admin');

    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await page.goto(`/admin/field-training/opportunities/${SYNTH_OPP_ID}/manage`, {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForTimeout(1500);

    expect(blocked, 'must not call production').toEqual([]);
    // Shell should render something other than a blank crash
    const bodyText = await page.locator('body').innerText();
    expect(bodyText.length).toBeGreaterThan(20);
    expect(pageErrors.filter((e) => !/ChunkLoadError|Loading chunk/i.test(e)).length).toBe(0);
  });

  test('loads student FT detail shell with mocked session', async ({ page }) => {
    await installIsolatedApiMocks(page, 'student');
    await injectSyntheticSession(page, 'student');

    await page.goto(`/student/field-training/${SYNTH_OPP_ID}`, {
      waitUntil: 'domcontentloaded',
    });
    await page.waitForTimeout(1500);

    const bodyText = await page.locator('body').innerText();
    expect(bodyText.length).toBeGreaterThan(20);
  });

  test('public home still loads without auth', async ({ page }) => {
    await installIsolatedApiMocks(page, 'admin');
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(800);
    await expect(page.locator('body')).toBeVisible();
  });
});
