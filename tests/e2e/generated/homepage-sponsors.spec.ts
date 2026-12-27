import type { Locator } from '@playwright/test';
import { test, expect } from '../fixtures';

// Check both decoded content and nine points on each rendered image. A logo
// can be in the DOM and have valid dimensions while a later tile covers it.
async function expectLogosUnobscured(logos: Locator) {
  await expect(logos).toHaveCount(15);
  const hidden = await logos.evaluateAll(async (images: HTMLImageElement[]) => {
    const decoded = await Promise.allSettled(images.map(async image => {
      image.loading = 'eager';
      await image.decode();
    }));
    return images.flatMap((image, index) => {
      image.scrollIntoView({ block: 'center', inline: 'nearest' });
      const { x, y, width, height } = image.getBoundingClientRect();
      const fullyExposed = [0.05, 0.5, 0.95].every(horizontal =>
        [0.05, 0.5, 0.95].every(vertical =>
          document.elementFromPoint(x + width * horizontal, y + height * vertical) === image,
        ),
      );
      return decoded[index].status === 'fulfilled' && width > 0 && height > 0 && fullyExposed
        ? []
        : [image.getAttribute('src')];
    });
  });
  expect(hidden).toEqual([]);
}

test('all 15 homepage sponsor logos are unobscured', async ({ page }) => {
  const viewport = page.viewportSize()!;
  const widths = viewport.width >= 992 ? [viewport.width, 768, 480] : [viewport.width];
  for (const width of widths) {
    await test.step('Check sponsor logos at ' + width + 'px', async () => {
      if (width !== viewport.width) await page.setViewportSize({ ...viewport, width });
      await page.goto('./');
      const logos = page.locator('section').filter({
        has: page.getByRole('heading', { name: 'Our Sponsors', exact: true }),
      }).locator('img');
      await expectLogosUnobscured(logos);
    });
  }
});

test('all 15 sponsor-page logos remain visible when rows wrap', async ({ page }) => {
  const viewport = page.viewportSize()!;
  const widths = viewport.width >= 992 ? [767, 768, 1024, 1440, 1920] : [320, viewport.width];
  for (const width of widths) {
    await test.step('Check dedicated sponsor page at ' + width + 'px', async () => {
      await page.setViewportSize({ ...viewport, width });
      await page.goto('sponsors/');
      await expectLogosUnobscured(page.locator('main .sponsors img'));
      const rows = page.locator('main .sponsors.large.large-sponsor');
      const layout = await rows.evaluateAll(elements => ({
        capped: elements.filter(element => element.scrollHeight > element.clientHeight + 1).length,
        docWidth: document.documentElement.scrollWidth,
        viewportWidth: innerWidth,
      }));
      expect(layout.capped, 'logo rows must contain every wrapped tile').toBe(0);
      expect(layout.docWidth).toBeLessThanOrEqual(layout.viewportWidth + 1);
      if (width < 768) {
        const positions = await rows.first().locator('.sponsor-logo').evaluateAll(tiles =>
          tiles.slice(0, 2).map(tile => tile.getBoundingClientRect().toJSON()));
        expect(positions).toHaveLength(2);
        const midY = (tile: { top: number; height: number }) => tile.top + tile.height / 2;
        expect(Math.abs(midY(positions[0]) - midY(positions[1]))).toBeLessThanOrEqual(1);
        expect(positions[1].left).toBeGreaterThan(positions[0].right);
      }
    });
  }
});
