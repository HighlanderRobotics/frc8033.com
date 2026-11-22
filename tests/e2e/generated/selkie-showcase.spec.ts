import { test, expect } from '../fixtures';

test('Selkie’s showcase advances and rewinds the render as visitors scroll', async ({ page, baseURL }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./robots/overview/');
  await page.getByRole('link', { name: 'Meet Selkie' }).click();
  const tour = page.getByRole('region', { name: 'Explore Selkie’s subsystems' });
  const render = tour.getByRole('img', { name: /CAD rendering of Selkie/ });
  const framePath = new URL('assets/robots/selkie/animation/', baseURL!).pathname;
  await expect(render).toHaveAttribute('src', `${framePath}0001.webp`);

  await page.getByRole('heading', { name: 'Climber' }).scrollIntoViewIfNeeded();
  await expect(render).not.toHaveAttribute('src', `${framePath}0001.webp`);
  await expect.poll(() => render.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBe(720);

  await page.getByRole('link', { name: 'Watch it in action' }).scrollIntoViewIfNeeded();
  await expect(render).toHaveAttribute('src', `${framePath}0160.webp`);

  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(render).toHaveAttribute('src', `${framePath}0001.webp`);
});

test('Selkie’s subsystem text and still render are available with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./robots/selkie/');
  const tour = page.getByRole('region', { name: 'Explore Selkie’s subsystems' });
  for (const name of ['Drivetrain', 'Shooter', 'Intake', 'Climber']) {
    await expect(tour.getByRole('heading', { name })).toBeVisible();
  }
  await page.getByRole('link', { name: 'Watch it in action' }).scrollIntoViewIfNeeded();
  await expect(tour.getByRole('img')).toHaveAttribute('src', /\/0001\.webp$/);
  await expect(tour.locator('figure')).toHaveCSS('position', 'static');
});
