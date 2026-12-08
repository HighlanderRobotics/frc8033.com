import { test, expect } from './fixtures';

test('FAQ first viewport', async ({ page }) => {
  await page.goto('./faq/');
  const loadedWeights = await page.evaluate(async () => {
    const faces = await Promise.all([document.fonts.load('600 17px Heebo'), document.fonts.load('700 64px Heebo')]);
    await document.fonts.ready;
    return faces.flat().filter(face => face.status === 'loaded').map(face => face.weight);
  });
  expect(loadedWeights).toEqual(['600', '700']);
  await expect(page).toHaveScreenshot('faq.png', { animations: 'disabled', maxDiffPixelRatio: 0.005 });
});
