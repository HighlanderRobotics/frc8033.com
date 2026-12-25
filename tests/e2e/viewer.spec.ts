import { test, expect } from './fixtures';

test('Wisp keeps its write-up and results without a 3D viewer', async ({ page }) => {
  const modelRequests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('.glb')) modelRequests.push(request.url());
  });
  await page.goto('./robots/2026/');
  await expect(page.locator('main h1').first()).toContainText('Wisp');
  await expect(page.getByRole('heading', { name: /Drivetrain/ }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Competitions and Awards' })).toBeVisible();
  await expect(page.locator('[data-robot-viewer]')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Explore Wisp in 3D' })).toHaveCount(0);
  expect(modelRequests).toHaveLength(0);
});
