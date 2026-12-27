import { describe, expect, it } from 'vitest';
import { checkCopy, extractCopy, publicPages } from '../../scripts/spellcheck.mjs';

describe('published copy spelling', () => {
  it('reads canonical sitemap routes independent of deployment prefix, plus the 404 page', () => {
    const xml = base => `<urlset><url><loc>https://example.test${base}</loc></url><url><loc>https://example.test${base}robots/2025/</loc></url></urlset>`;
    const expected = [['/', 'index.html'], ['/robots/2025', 'robots/2025/index.html'], ['/404', '404.html']];
    expect([...publicPages(xml('/'), 'https://example.test', '/')]).toEqual(expected);
    expect([...publicPages(xml('/repo/'), 'https://example.test', '/repo/')]).toEqual(expected);
    expect(() => publicPages(xml('/'), 'https://example.test', '/repo/')).toThrow();
    expect(() => publicPages('<urlset/>', 'https://example.test', '/')).toThrow();
  });

  it('checks real text, metadata, meaningful labels and shared chrome without checking source code or attributes', () => {
    const html = '<title>Title typo</title><meta name="description" content="Description">' +
      '<header><nav>Navigation</nav></header><main><h1>Hi<em>gh</em>lander</h1><p>Robotics</p>' +
      '<img src="/filename-blarg.png" alt="Robot photo"><button aria-label="Open menu">Open</button>' +
      '<script>bogusCode</script><p hidden>invisibletypo</p><code>othercode</code><details><summary>Question</summary>Answer</details>' +
      '<input placeholder="Your message"></main><footer>Footer</footer>';
    const sections = extractCopy(html, true);
    const text = sections.map(s => s.text).join(' ');
    expect(text).toContain('Highlander Robotics');
    expect(text).toContain('Robot photo');
    expect(text).toContain('Open menu');
    expect(text).toContain('Your message');
    expect(text).toContain('Question Answer');
    expect(text).toContain('Navigation Footer');
    expect(text).not.toMatch(/filename-blarg|bogusCode|invisibletypo|othercode/);
    expect(extractCopy(html).map(s => s.text).join(' ')).not.toContain('Navigation');
  });

  it('catches an intentional typo while allowing approved team names', async () => {
    const findings = await checkCopy([{ label: 'main', text: 'Highlander Banshee is an excellennt robot.' }], ['Banshee']);
    expect(findings).toEqual([{ label: 'main', word: 'excellennt' }]);
  });

  it('does not allow content to configure or disable its own checks', async () => {
    await expect(checkCopy([{ label: 'main', text: 'cspell:disable\nexcellennt' }])).rejects.toThrow('directives');
  });

});
