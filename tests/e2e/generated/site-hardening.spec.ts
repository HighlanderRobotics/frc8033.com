import { test, expect } from '../fixtures';

test('published sponsor logos have meaningful accessible names', async ({ page }) => {
  for (const path of ['./', 'sponsors/']) {
    await page.goto(path);
    const logos = page.locator('.sponsors img');
    expect(await logos.count()).toBe(15);
    const names = await logos.evaluateAll(images => images.map(image => image.getAttribute('alt')));
    expect(names).toContain('Piedmont Makers');
    expect(names).toContain('Olympus Property');
    expect(names).toContain('Edward Jones');
    expect(names.every(name => name && name.trim().length > 0)).toBe(true);
  }
});

test('public pages restrict untrusted embeds and explain contact data handling', async ({ page }) => {
  await page.goto('about-the-team/');
  const policy = page.locator('meta[http-equiv="Content-Security-Policy"]');
  await expect(policy).toHaveAttribute('content', /object-src 'none'; base-uri 'none'; form-action 'self'/);
  await expect(page.locator('iframe[src^="https://www.youtube-nocookie.com/embed/"]')).toHaveCount(1);
  await page.goto('contact/');
  const message = page.getByRole('textbox', { name: 'Message' });
  await expect(message).toHaveAccessibleDescription(/held for up to 30 days/);
  await expect(page.locator('#contact-privacy')).toContainText('reviewed by AI');
  // The native form is not submitted; this tests only the disclosure.
});
