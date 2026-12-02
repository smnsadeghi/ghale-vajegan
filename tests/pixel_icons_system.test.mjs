import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const PROJECT_DIR = 'C:/Users/acer/.gemini/antigravity/scratch/ghale-vajegan';
const htmlContent = fs.readFileSync(path.join(PROJECT_DIR, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const iconsGalleryPath = path.join(PROJECT_DIR, 'docs/icons.html');

describe('12x12 Pixel SVG Icon System & Zero-Emoji Compliance Suite', () => {
  it('1. Defines hidden SVG symbol sprite immediately at the start of <body> in index.html', () => {
    const bodyMatch = htmlContent.match(/<body>\s*<svg[^>]*style="display:none"[^>]*>([\s\S]*?)<\/svg>/);
    assert.ok(bodyMatch, 'Hidden SVG sprite must appear immediately after <body>');
    assert.ok(bodyMatch[1].includes('<symbol id="ic-book"'), 'Sprite must contain <symbol> elements');
  });

  it('2. Includes exact approved SVG paths verbatim for ic-book, ic-crown, ic-user, and ic-lock', () => {
    assert.ok(htmlContent.includes('<symbol id="ic-book" viewBox="0 0 12 12" shape-rendering="crispEdges" fill="currentColor">\n      <path d="M1 2h4v7H1zM7 2h4v7H7zM5 3h2v7H5z"/>'));
    assert.ok(htmlContent.includes('<symbol id="ic-crown" viewBox="0 0 12 12" shape-rendering="crispEdges" fill="currentColor">\n      <path d="M1 4h2v2h2V2h2v4h2V4h2v6H1z"/>'));
    assert.ok(htmlContent.includes('<symbol id="ic-user" viewBox="0 0 12 12" shape-rendering="crispEdges" fill="currentColor">\n      <path d="M4 1h4v4H4zM2 7h8v4H2z"/>'));
    assert.ok(htmlContent.includes('<symbol id="ic-lock" viewBox="0 0 12 12" shape-rendering="crispEdges" fill="currentColor">\n      <path fill-rule="evenodd" d="M3 1h6v4h1v6H2V5h1zm2 2v2h2V3z"/>'));
  });

  it('3. Defines all required icons on 12x12 integer grid with crispEdges, fill="currentColor", and zero curves', () => {
    const requiredIds = [
      'ic-book', 'ic-crown', 'ic-user', 'ic-lock',
      'ic-sound-on', 'ic-sound-off', 'ic-exit', 'ic-back', 'ic-close',
      'ic-clock', 'ic-star', 'ic-check', 'ic-skull', 'ic-swords',
      'ic-key', 'ic-hourglass'
    ];
    const symbolRegex = /<symbol\s+id="(ic-[^"]+)"([^>]*)>\s*<path([^>]*)\/>\s*<\/symbol>/g;
    const found = new Map();
    let match;
    while ((match = symbolRegex.exec(htmlContent)) !== null) {
      const id = match[1];
      const symAttrs = match[2];
      const pathAttrs = match[3];
      assert.ok(symAttrs.includes('viewBox="0 0 12 12"'), `${id} must use viewBox="0 0 12 12"`);
      assert.ok(symAttrs.includes('shape-rendering="crispEdges"'), `${id} must use shape-rendering="crispEdges"`);
      assert.ok(symAttrs.includes('fill="currentColor"'), `${id} must use fill="currentColor"`);
      const dMatch = pathAttrs.match(/d="([^"]+)"/);
      assert.ok(dMatch, `${id} path must have d attribute`);
      const d = dMatch[1];
      assert.ok(!/[CQASTcqastL.]/.test(d), `${id} path must use strictly integer axis-aligned rects (no curves or decimals): ${d}`);
      found.set(id, d);
    }

    for (const id of requiredIds) {
      assert.ok(found.has(id), `Required symbol #${id} must exist in index.html`);
    }
  });

  it('4. Removes all emojis and Unicode pictographs from index.html', () => {
    const reEmoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u23F3\u23F0\u2713\u2715\u2716\u26A1\u2694\u2620\u2B50\u2728\u26A0]/u;
    assert.ok(!reEmoji.test(htmlContent), 'index.html must contain zero emojis or Unicode pictographs');
  });

  it('5. Creates docs/icons.html showcasing every icon at 18px and 96px on dark background', () => {
    assert.ok(fs.existsSync(iconsGalleryPath), 'docs/icons.html must exist');
    const galleryContent = fs.readFileSync(iconsGalleryPath, 'utf8');
    assert.ok(galleryContent.includes('#0e0c0b'), 'docs/icons.html must use dark theme background');
    assert.ok(galleryContent.includes('width="18" height="18"') && galleryContent.includes('width="96" height="96"'),
      'docs/icons.html must preview icons at 18px and 96px');
    assert.ok(galleryContent.includes('ic-book') && galleryContent.includes('ic-hourglass'),
      'docs/icons.html must include all symbols');
  });
});
