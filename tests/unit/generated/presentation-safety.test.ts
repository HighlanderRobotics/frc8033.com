import { describe, expect, it, vi } from 'vitest';
import { load } from 'cheerio';

vi.mock('../../../src/data/robots.json', () => ({
  default: [{ route: '/robots/2020', year: '<img src=x onerror=alert(1)>', game: '<script>alert(1)</script>', summary: '<iframe srcdoc=bad></iframe>' }]
}));

import { presentContent } from '../../../src/lib/presentation';

describe('generated presentation markup', () => {
  it('renders robot data and imported subsection labels as text rather than new HTML', () => {
    const html = presentContent('<h1>Robot</h1><div class="div-block-55"><div class="w-richtext"><p><strong>&lt;script&gt;bad&lt;/script&gt;</strong></p></div></div><section></section>', '/robots/2020');
    const $ = load(html, null, false);
    expect($('.robot-season-intro').text()).toContain('<script>alert(1)</script>');
    expect($('.robot-season-intro').text()).toContain('<iframe srcdoc=bad></iframe>');
    expect($('h3').text()).toBe('<script>bad</script>');
    expect($('script,iframe,img,[onerror]')).toHaveLength(0);
  });
});
