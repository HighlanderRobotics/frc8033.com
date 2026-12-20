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

test('Banshee uses the team’s public CAD release and local renders', async ({page}) => {
  await page.goto('./robots/2024/');
  await expect(page.getByRole('heading', {name:'Banshee',exact:true})).toBeVisible();
  await expect(page.getByRole('link', {name:'Open Banshee CAD in Onshape'})).toHaveAttribute('href', 'https://cad.onshape.com/documents/ac6631eaf174fe4fc1dd9e51/w/2bcbe441260ba9103a2a31ee/e/22faf49d86ee19d24271b00e');
  await expect(page.getByRole('link', {name:'Read the 8033 public CAD release'})).toHaveAttribute('href', 'https://www.chiefdelphi.com/t/8033-public-cad-release-2024/469484');
  const renders = page.locator('main img[src*="/assets/robots/2024/"]');
  await expect(renders).toHaveCount(5);
  for (const render of await renders.all()) {
    await render.scrollIntoViewIfNeeded();
    await expect.poll(() => render.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  }
});
