import { createHash } from 'node:crypto';
import { test, expect } from '../fixtures';

// Verify that complete upstream license texts are distributed alongside the
// files, not just linked in a repository document that Pages does not publish.
for (const license of [
  {
    filename: 'Heebo-OFL.txt',
    copyright: 'Copyright 2014 The Heebo Project Authors (https://github.com/OdedEzer/heebo)',
    sha256: '6dd1a72e493340e4e4c0fbb2a4138d2afda7a52590f5ea7be20e1329c1e103f6',
  },
  {
    filename: 'Russo-One-OFL.txt',
    copyright: 'Copyright (c) 2011-2012, Jovanny Lemonad (jovanny.ru), with Reserved Font Name "Russo"',
    sha256: 'd391b94070ab7aee254ca62df17ac3718fe5709e0d8b3c9a947dbd234f510d4f',
  },
]) {
  test(`published font license: ${license.filename}`, async ({ request, baseURL }) => {
    const response = await request.get(new URL('assets/' + license.filename, baseURL).href);
    expect(response.ok()).toBe(true);
    const body = (await response.text()).replace(/\r\n/g, '\n');
    expect(body.startsWith(license.copyright + '\n')).toBe(true);
    // Normalized line endings accommodate Windows checkouts. Hash the entire
    // text to detect an accidental truncated or substituted license notice.
    expect(createHash('sha256').update(body, 'utf8').digest('hex')).toBe(license.sha256);
  });
}
