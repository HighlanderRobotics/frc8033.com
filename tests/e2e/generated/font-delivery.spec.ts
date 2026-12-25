import { test, expect } from '../fixtures';

test('local text fonts load as WOFF2 with original TTF fallbacks', async ({ page }) => {
  await page.goto('./');
  const result = await page.evaluate(async () => {
    const fonts = [
      '300 16px Heebo', '400 16px Heebo', '500 16px Heebo',
      '600 16px Heebo', '700 16px Heebo', '400 16px "Russo One"',
    ];
    const loaded = await Promise.all(fonts.map(font => document.fonts.load(font, 'Highlander Robotics')));
    await document.fonts.ready;
    return {
      loaded: loaded.every(faces => faces.length > 0 && faces.every(face => face.status === 'loaded')),
      urls: performance.getEntriesByType('resource').map(entry => new URL(entry.name).pathname),
    };
  });
  expect(result.loaded).toBe(true);
  const textFonts = result.urls.filter(url => /NGSpv5_NC0k9P|Z9XUDmZRWg6M1LvRYsH-yA/.test(url));
  expect(new Set(textFonts.filter(url => url.endsWith('.woff2'))).size).toBe(6);
  expect(textFonts.filter(url => url.endsWith('.ttf'))).toHaveLength(0);
});
