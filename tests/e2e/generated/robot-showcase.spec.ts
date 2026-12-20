import { test, expect } from '../fixtures';

test('Selkie’s imported story and stats are readable without loading the animation', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('./robots/2022/');
  await expect(page.getByRole('heading', {name:'Selkie',exact:true})).toBeVisible();
  const photo = page.getByRole('img', {name:/Selkie, Highlander Robotics/});
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  for (const name of ['Drivetrain','Shooter','Intake','Climber']) {
    await expect(page.getByRole('heading', {name,exact:true})).toBeVisible();
  }
  await expect(page.getByText('championship accuracy')).toBeVisible();
  await expect(page.locator('video')).not.toHaveAttribute('src', /.+/);
  await expect(page.getByRole('link',{name:'Watch it in action'})).toHaveAttribute('href','https://www.youtube.com/watch?v=6aCMSIiznuQ');
});

test('older and newer robots use the same layout without inventing a video', async ({page}) => {
  await page.goto('./robots/2021/');
  await expect(page.getByRole('heading', {name:'Whirlpool',exact:true})).toBeVisible();
  await expect(page.getByRole('heading', {name:'Routing',exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'Watch it in action'})).toHaveCount(0);
  await page.goto('./robots/2025/');
  await expect(page.getByRole('heading', {name:'Kelpie',exact:true})).toBeVisible();
  await expect(page.getByRole('heading', {name:'End Effector',exact:true})).toBeVisible();
});
