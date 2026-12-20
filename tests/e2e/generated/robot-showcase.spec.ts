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

test('Banshee falls back to chapter renders if the desktop sequence fails', async ({page, isMobile}) => {
  test.skip(isMobile, 'Narrow screens keep the chapter illustrations inline.');
  await page.setViewportSize({width: 1440, height: 900});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.route('**/banshee-scroll-lighting.mp4', route => route.abort());
  await page.goto('./robots/2024/');
  const chapters = page.locator('[data-robot-subsystem]');
  await chapters.first().scrollIntoViewIfNeeded();
  const stage = page.locator('.scene-stage');
  await expect(stage).toHaveCSS('position', 'sticky');
  await expect(stage.locator('img')).toHaveCount(4);
  await expect(page.locator('[data-robot-scenes]')).toHaveClass(/scenes-ready/);
  const chapterCenter = (index: number) => chapters.nth(index).evaluate(el => {
    const rect = el.getBoundingClientRect();
    return scrollY + rect.top + rect.height / 2 - innerHeight / 2;
  });
  const first = await chapterCenter(0);
  const second = await chapterCenter(1);
  await page.evaluate(y => scrollTo({top:y,behavior:'instant'}), first + 50);
  await expect(stage).toHaveAttribute('data-scene', '0');
  const top = await stage.evaluate(el => el.getBoundingClientRect().top);
  await page.evaluate(y => scrollTo({top:y,behavior:'instant'}), (first + second) / 2);
  await expect.poll(() => stage.locator('img').nth(1).evaluate(el => Number(getComputedStyle(el).opacity))).toBeGreaterThan(.35);
  expect(await stage.locator('img').nth(1).evaluate(el => Number(getComputedStyle(el).opacity))).toBeLessThan(.65);
  await page.evaluate(y => scrollTo({top:y,behavior:'instant'}), second);
  await expect(stage).toHaveAttribute('data-scene', '1');
  expect(Math.abs(await stage.evaluate(el => el.getBoundingClientRect().top) - top)).toBeLessThan(2);

  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(stage).toBeHidden();
  await expect(chapters.nth(1).locator('.subsystem-image')).toBeVisible();
});

test('Banshee does not request desktop stage layers at mobile width', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('./robots/2024/');
  await page.getByRole('heading',{name:'Shooter',exact:true}).scrollIntoViewIfNeeded();
  await expect(page.locator('.scene-stage')).toBeHidden();
  await expect(page.locator('.scene-stage img[src]')).toHaveCount(0);
  await expect(page.locator('video[data-video-src]')).not.toHaveAttribute('src', /.+/);
});

test('Banshee scrubs the rendered CAD sequence in both directions', async ({page, isMobile}) => {
  test.skip(isMobile, 'The pinned animation is a desktop enhancement.');
  await page.setViewportSize({width:1440,height:900});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('./robots/2024/');
  const video=page.locator('video[data-video-src]');
  await page.locator('[data-robot-subsystem]').first().scrollIntoViewIfNeeded();
  await expect(page.locator('[data-robot-journey]')).toHaveClass(/video-ready/);
  await expect(video).toHaveAttribute('src', /banshee-scroll-lighting\.mp4$/);
  expect(await video.evaluate((v:HTMLVideoElement) => [v.videoWidth,v.videoHeight])).toEqual([1200,1200]);
  const chapters=page.locator('[data-robot-subsystem]');
  const seekTo = async (chapter:number) => {
    await chapters.nth(chapter).evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}));
  };
  await seekTo(0);
  await expect.poll(() => video.evaluate((v:HTMLVideoElement) => !v.seeking && v.currentTime < 2)).toBe(true);
  await seekTo(3);
  await expect.poll(() => video.evaluate((v:HTMLVideoElement) => !v.seeking && v.currentTime > v.duration * .7)).toBe(true);
  await seekTo(0);
  await expect.poll(() => video.evaluate((v:HTMLVideoElement) => !v.seeking && v.currentTime < 2)).toBe(true);
  expect(await video.evaluate((v:HTMLVideoElement) => v.error)).toBeNull();
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(video).not.toHaveAttribute('src', /.+/);
});

test('the pinned robot releases before the stats and closing photo', async ({page, isMobile}) => {
  test.skip(isMobile, 'No pinned stage on mobile.');
  await page.setViewportSize({width:1440,height:900});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('./robots/2024/');
  const stage=page.locator('.motion');
  await page.locator('[data-robot-subsystem]').first().scrollIntoViewIfNeeded();
  await expect(page.locator('[data-robot-journey]')).toHaveClass(/video-ready/);
  const release=await page.locator('.chapters').evaluate(el => {
    const stage=el.querySelector('.motion') as HTMLElement;
    return scrollY+el.getBoundingClientRect().bottom-stage.offsetHeight-parseFloat(getComputedStyle(stage).top);
  });
  const scrollToY=(y:number) => page.evaluate(y => scrollTo({top:y,behavior:'instant'}),y);
  const stageTop=() => stage.evaluate(el => el.getBoundingClientRect().top);
  await scrollToY(release-180);
  const pinnedTop=await stageTop();
  await scrollToY(release-80);
  expect(Math.abs(await stageTop()-pinnedTop)).toBeLessThan(2);
  await scrollToY(release+110);
  expect(await stageTop()).toBeLessThan(pinnedTop-90);
  const separated=await stage.evaluate(el => {
    const stageBottom=el.getBoundingClientRect().bottom;
    const statsTop=document.querySelector('.metrics')!.getBoundingClientRect().top;
    const finaleTop=document.querySelector('.finale')!.getBoundingClientRect().top;
    return stageBottom<=statsTop+1 && stageBottom<finaleTop;
  });
  expect(separated).toBe(true);
  await page.locator('.finale').scrollIntoViewIfNeeded();
  expect(await stage.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(1);
});

test('Selkie fills the viewport and scrubs the original sequence without covering its ending', async ({page,isMobile}) => {
  await page.setViewportSize(isMobile ? {width:390,height:844} : {width:1440,height:900});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('./robots/2022/');
  const video=page.locator('video[data-video-src]');
  const stage=page.locator('.motion');
  await expect(page.locator('[data-full-stage]')).toHaveClass(/video-ready/);
  await expect(page.locator('[data-full-stage]')).toHaveClass(/alpha-ready/);
  await expect(video).toHaveAttribute('src', /journey-alpha\.mp4$/);
  await expect(stage).toHaveCSS('mix-blend-mode','normal');
  const canvas=stage.locator('canvas');
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute('width','850');
  await expect(canvas).toHaveAttribute('height','850');
  const fit=await stage.evaluate((el) => {
    const box=el.getBoundingClientRect();
    return {left: box.left, width: box.width, available: document.documentElement.clientWidth, overflow: document.documentElement.scrollWidth>document.documentElement.clientWidth};
  });
  expect(Math.abs(fit.left)).toBeLessThan(2);
  expect(Math.abs(fit.width-fit.available)).toBeLessThan(2);
  expect(fit.overflow).toBe(false);
  const framing=await video.evaluate(v=>{
    const bounds=v.getBoundingClientRect();
    const stage=v.parentElement!.getBoundingClientRect();
    const title=document.querySelector('.full-stage h1')!;
    const range=document.createRange();
    range.selectNodeContents(title);
    return {inside:bounds.top>=stage.top-1&&bounds.bottom<=stage.bottom+1, lines:range.getClientRects().length};
  });
  expect(framing).toEqual({inside:true,lines:1});
  await page.getByRole('heading',{name:'Intake',exact:true}).scrollIntoViewIfNeeded();
  await expect.poll(() => video.evaluate((v:HTMLVideoElement) => !v.seeking && v.currentTime>2)).toBe(true);
  const inset=await stage.evaluate(el => el.getBoundingClientRect().top);
  expect(inset).toBeGreaterThanOrEqual(0);
  if (isMobile) expect(inset).toBeGreaterThan(300);
  else {
    const headerBottom=await page.locator('.site-header').evaluate(el=>el.getBoundingClientRect().bottom);
    expect(Math.abs(inset-headerBottom)).toBeLessThan(3);
  }
  await page.getByRole('link',{name:'Watch it in action'}).scrollIntoViewIfNeeded();
  expect(await stage.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(1);
});

test('Kelpie’s full-width story uses its published photo and official season results', async ({page}) => {
  await page.goto('./robots/2025/');
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(page.locator('video[data-video-src]')).not.toHaveAttribute('src', /.+/);
  await expect(page.locator('.full-stage')).toHaveCount(1);
  await expect(page.getByRole('heading',{name:'Kelpie',exact:true})).toBeVisible();
  const hero=page.getByRole('img',{name:/Kelpie, Team 8033/});
  await expect.poll(() => hero.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBe(1100);
  await expect(page.getByText('Excellence in Engineering',{exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'Watch the Kelpie pit walkthrough'})).toHaveAttribute('href','https://www.youtube.com/watch?v=fM0odJBHaz4');
  await expect(page.getByRole('link',{name:'See Team 8033’s official 2025 results'})).toHaveAttribute('href','https://frc-events.firstinspires.org/2025/team/8033');
});

test('Kelpie scrubs the transparent competition-assembly render', async ({page,isMobile}) => {
  await page.setViewportSize(isMobile ? {width:390,height:844} : {width:1440,height:900});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('./robots/2025/');
  const journey=page.locator('[data-full-stage]');
  const video=journey.locator('video');
  await expect(journey).toHaveClass(/alpha-ready/);
  await expect(video).toHaveAttribute('src', /kelpie-scroll-alpha\.mp4$/);
  await expect(journey.locator('canvas')).toHaveAttribute('width','1080');
  await expect(journey.locator('.motion')).toHaveCSS('mix-blend-mode','normal');
  await page.getByRole('heading',{name:'Climber',exact:true}).scrollIntoViewIfNeeded();
  await expect.poll(() => video.evaluate((v:HTMLVideoElement)=> !v.seeking && v.currentTime>2)).toBe(true);
  await page.getByRole('link',{name:'Watch the Kelpie pit walkthrough'}).scrollIntoViewIfNeeded();
  expect(await journey.locator('.motion').evaluate(el=>el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(1);
});
