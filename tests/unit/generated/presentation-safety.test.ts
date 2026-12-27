import { describe, expect, it, vi } from 'vitest';
import { load } from 'cheerio';
import { readFileSync } from 'node:fs';
import responseRule from '../../../config/cloudflare/public-response-headers.json';

vi.mock('../../../src/data/robots.json', () => ({
  default: [{ route: '/robots/2020', year: '<img src=x onerror=alert(1)>', game: '<script>alert(1)</script>', summary: '<iframe srcdoc=bad></iframe>' }]
}));

import { presentContent, presentFooter } from '../../../src/lib/presentation';

describe('generated presentation markup', () => {
  it('normalizes the same approved video in page content and the CMS footer', () => {
    const embed = '<iframe src="https://www.youtube.com/embed/abc123?start=8" title="Robot video"></iframe>';
    const body = load(presentContent('<h1>Video</h1>' + embed, '/videos'), null, false);
    const footer = load(presentFooter('<div class="footer-dark">' + embed + '</div>', '/'), null, false);
    const layout = readFileSync(new URL('../../../src/layouts/Site.astro', import.meta.url), 'utf8');
    const metaPolicy = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(layout)?.[1] ?? '';
    const edgePolicy = responseRule.action_parameters.headers['Content-Security-Policy'].value;
    const frameHosts = (policy: string) => policy.split(';').find(value => value.trim().startsWith('frame-src '))?.trim().split(/\s+/).slice(1);
    for (const $ of [body, footer]) {
      expect($('iframe').attr('src')).toBe('https://www.youtube-nocookie.com/embed/abc123?start=8');
      expect($('iframe').attr('loading')).toBe('lazy');
      const origin = new URL($('iframe').attr('src')!).origin;
      expect(frameHosts(metaPolicy)).toContain(origin);
      expect(frameHosts(edgePolicy)).toContain(origin);
    }
  });

  it('renders robot data and imported subsection labels as text rather than new HTML', () => {
    const html = presentContent('<h1>Robot</h1><div class="div-block-55"><div class="w-richtext"><p><strong>&lt;script&gt;bad&lt;/script&gt;</strong></p></div></div><section></section>', '/robots/2020');
    const $ = load(html, null, false);
    expect($('.robot-season-intro').text()).toContain('<script>alert(1)</script>');
    expect($('.robot-season-intro').text()).toContain('<iframe srcdoc=bad></iframe>');
    expect($('h3').text()).toBe('<script>bad</script>');
    expect($('script,iframe,img,[onerror]')).toHaveLength(0);
  });
});
