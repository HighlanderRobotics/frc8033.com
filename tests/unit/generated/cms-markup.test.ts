import { describe, expect, it } from 'vitest';
import { load } from 'cheerio';
import { isLocalStylesheet, sanitizeCmsMarkup } from '../../../src/lib/cms-markup';

describe('CMS presentation HTML safety', () => {
  it('keeps supported content, local assets, directory links, layout and a known video embed', () => {
    const $ = load('<section class="body-section"><h1>Our Team</h1><p><strong>Welcome</strong>!</p><img src="/uploads/team.jpg" srcset="/uploads/team.jpg 800w" alt="Team"><a href="/robots/overview">Robots</a><a href="mailto:frc8033@piedmontmakers.org">Email</a><iframe src="https://www.youtube.com/embed/test" title="Robot video" style="position:absolute;left:0;top:0;width:100%;height:100%"></iframe></section>', null, false);
    sanitizeCmsMarkup($);
    expect($('section').attr('class')).toBe('body-section');
    expect($('img').attr('srcset')).toBe('/uploads/team.jpg 800w');
    expect($('img').attr('alt')).toBe('Team');
    expect($('a').first().attr('href')).toBe('/robots/overview');
    expect($('a').last().attr('href')).toContain('mailto:');
    expect($('iframe').attr('src')).toContain('/embed/test');
    expect($('iframe').attr('style')).toContain('position:absolute');
    expect(isLocalStylesheet('/assets/site-fonts.css')).toBe(true);
  });

  it('removes executable markup, unsafe URL schemes, bad embeds and arbitrary attributes', () => {
    const $ = load('<div onmouseover="alert(1)" style="background:url(https://bad.example);padding-top:56%"><script>alert(1)</script><svg><script>alert(1)</script></svg><object data="/bad"></object><form action="/bad"><input name="password"></form><a href="jav&#x61;script:alert(1)">Unsafe</a><a href="//bad.example">Protocol relative</a><a href="/\\bad.example">Backslash</a><a href="https://example.org" target="_blank" rel="opener">External</a><img src="data:text/html,bad" srcset="/assets/good.jpg 240w, https://bad.example/a.jpg 480w" onerror="alert(1)" data-contact-form="true"><iframe src="https://www.youtube.com.evil.example/embed/test"></iframe><iframe src="https://www.youtube.com/embed/test" srcdoc="<script>alert(1)</script>"></iframe></div>', null, false);
    sanitizeCmsMarkup($);
    expect($('script,svg,object,form,input,[onmouseover],[onerror],[data-contact-form],[srcdoc]')).toHaveLength(0);
    expect($('a').slice(0, 3).filter('[href]')).toHaveLength(0);
    expect($('a').last().attr('rel')).toBe('noopener noreferrer');
    expect($('img').attr('src')).toBeUndefined();
    expect($('img').attr('srcset')).toBe('/assets/good.jpg 240w');
    expect($('div').attr('style')).toBe('padding-top:56%');
    expect($('iframe')).toHaveLength(1);
    expect(isLocalStylesheet('https://example.org/a.css')).toBe(false);
    expect(isLocalStylesheet('/assets/../admin/a.css')).toBe(false);
  });
});

describe('existing CMS content compatibility', () => {
  const pages = import.meta.glob('../../../src/content/pages/*.json', { eager: true, import: 'default' }) as Record<string, { body: string }>;
  const shared = import.meta.glob('../../../src/data/chrome.json', { eager: true, import: 'default' }) as Record<string, { header: string, footer: string }>;
  it('preserves all published page and shared-navigation URLs and embeds', () => {
    const markup = [...Object.values(pages).map(page => page.body), ...Object.values(shared).flatMap(chrome => [chrome.header, chrome.footer])];
    for (const html of markup) {
      const $ = load(html, null, false);
      const urls = () => $('a[href],img[src],iframe[src]').map((_, node) => $(node).attr('href') ?? $(node).attr('src')).get();
      const expected = urls();
      sanitizeCmsMarkup($);
      expect(urls()).toEqual(expected);
    }
  });
});
