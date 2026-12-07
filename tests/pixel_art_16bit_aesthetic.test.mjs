import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve('C:/Users/acer/.gemini/antigravity/scratch/ghale-vajegan');
const htmlContent = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');

describe('16-Bit Pixel-Art Aesthetic & Persian Typography Suite', () => {

  describe('1. Legibility First & Typography Isolation', () => {
    it('keeps body and Persian inputs set to crisp Vazirmatn font', () => {
      assert.ok(htmlContent.includes("body {\n      font-family: 'Vazirmatn'"), 'Body font must be Vazirmatn');
      assert.ok(htmlContent.includes("input, select, textarea {\n      user-select: text;\n      font-family: 'Vazirmatn'"), 'Form inputs must use Vazirmatn');
      assert.ok(htmlContent.includes('.study-card-word {\n      font-family: \'Vazirmatn\''), 'Flashcard word must use Vazirmatn');
    });

    it('reserves Press Start 2P pixel font for numbers, timers, code chips, and badge accents', () => {
      assert.ok(htmlContent.includes('.pixel-num, .font-pixel {') && htmlContent.includes("font-family: 'Press Start 2P'"), 'Pixel font utility must define Press Start 2P');
      assert.ok(htmlContent.includes('.arena-timer {') && htmlContent.includes("font-family: 'Press Start 2P'"), 'Arena stopwatch must use Press Start 2P');
      assert.ok(htmlContent.includes('.arena-counter {') && htmlContent.includes("font-family: 'Press Start 2P'"), 'Question counter must use Press Start 2P');
      assert.ok(htmlContent.includes('.enemy-hp-num {') && htmlContent.includes("font-family: 'Press Start 2P'"), 'Enemy HP readout must use Press Start 2P');
      assert.ok(htmlContent.includes('.qb-battle-code-chip {') && htmlContent.includes("font-family: 'Press Start 2P'"), 'Duel battle code chip must use Press Start 2P');
      assert.ok(htmlContent.includes('.captcha-equation {') && htmlContent.includes("font-family: 'Press Start 2P'"), 'CAPTCHA equation must use Press Start 2P');
    });

    it('preserves RTL alignment and generous contrast for Persian questions and options', () => {
      assert.ok(htmlContent.includes('.rpg-question {') && htmlContent.includes('text-align: center;'), 'Questions must be centered');
      assert.ok(htmlContent.includes('.rpg-option-btn {') && htmlContent.includes('text-align: right;'), 'Quiz option buttons must be right-aligned for RTL');
      assert.ok(htmlContent.includes('.study-card-face {') && htmlContent.includes('direction: rtl;'), 'Flashcard faces must retain direction: rtl');
    });
  });

  describe('2. 16-Bit Stepped Pixel Borders & Bevel Framing', () => {
    it('styles containers with crisp 2px dark borders and stepped bevel box-shadows', () => {
      assert.ok(htmlContent.includes('.glass-card {') && htmlContent.includes('border: 2px solid var(--line-black);'), 'glass-card has 2px black border');
      assert.ok(htmlContent.includes('.stat-tile {') && htmlContent.includes('border: 2px solid var(--line-black);'), 'stat-tile has 2px black border');
      assert.ok(htmlContent.includes('.pixel-window {') && htmlContent.includes('border: 2px solid #050403;'), 'pixel-window has 2px stepped border');
      assert.ok(htmlContent.includes('.top-hud:not(.hud-arena) {') && htmlContent.includes('border: 2px solid #050403;'), 'top-hud has 2px stepped border');
      assert.ok(htmlContent.includes('.top-hud.hud-arena {') && htmlContent.includes('border: 2px solid #050403;'), 'hud-arena has 2px stepped border');
    });

    it('styles battle arena dialog, question and options with 16-bit stepped borders', () => {
      assert.ok(htmlContent.includes('.stage-wrapper {') && htmlContent.includes('border: 2px solid #050403;'), 'stage-wrapper has 2px stepped border');
      assert.ok(htmlContent.includes('.enemy-hp-wrap {') && htmlContent.includes('border: 2px solid #050403;'), 'enemy-hp-wrap has 2px stepped border');
      assert.ok(htmlContent.includes('.rpg-question {') && htmlContent.includes('border: 2px solid #050403;'), 'rpg-question has 2px stepped border');
      assert.ok(htmlContent.includes('.rpg-option-btn {') && htmlContent.includes('border: 2px solid #050403;'), 'rpg-option-btn has 2px stepped border');
      assert.ok(htmlContent.includes('.opt-box {') && htmlContent.includes('border: 1px solid #050403;'), 'opt-box has crisp border');
    });

    it('styles map screen tower cards and bottom nav with 16-bit stepped frames', () => {
      assert.ok(htmlContent.includes('.tower-card {') && htmlContent.includes('border: 2px solid #050403;'), 'tower-card has 2px stepped border');
      assert.ok(htmlContent.includes('.bottom-nav {') && htmlContent.includes('border-top: 2px solid #050403;'), 'bottom-nav has 2px border');
    });

    it('styles Two-Player Quiz Battle cards and modals with 16-bit stepped frames', () => {
      assert.ok(htmlContent.includes('.qb-action-card {') && htmlContent.includes('border: 2px solid #050403;'), 'qb-action-card has 2px stepped border');
      assert.ok(htmlContent.includes('.qb-battle-card {') && htmlContent.includes('border: 2px solid #050403;'), 'qb-battle-card has 2px stepped border');
      assert.ok(htmlContent.includes('.qb-modal-card {') && htmlContent.includes('border: 2px solid #050403;'), 'qb-modal-card has 2px stepped border');
      assert.ok(htmlContent.includes('.qb-scorecard-grid {') && htmlContent.includes('border: 2px solid #050403;'), 'qb-scorecard-grid has 2px stepped border');
    });

    it('styles flashcards with 2px outer border, pixel .gf/.gs front frame, dark .surface back, and 3D flip support', () => {
      assert.ok(htmlContent.includes('.study-card-face {') && htmlContent.includes('border: 2px solid #050403;') && htmlContent.includes('border-radius: 0;'), 'study-card-face has 2px stepped border and crisp 0px radius');
      assert.ok(htmlContent.includes('.study-card-box > .study-card-front {') && htmlContent.includes('0 -4px #c9a25e,'), 'study-card-front uses gold pixel frame (.gf)');
      assert.ok(htmlContent.includes('.study-card-back {') && htmlContent.includes('transform: rotateY(180deg) translateZ(1px);') && htmlContent.includes('background: var(--surface, #141210);'), 'study-card-back preserves translateZ(1px) and uses dark .surface background');
      assert.ok(htmlContent.includes('font-size: 17px;') && htmlContent.includes('line-height: 1.9;') && htmlContent.includes('border-bottom: 2px dotted var(--border-gold, #8f7247);'), 'study meanings use >=17px font-size, 1.9 line-height, and dotted separator');
      const segBlock = htmlContent.slice(htmlContent.indexOf('.study-dot,'), htmlContent.indexOf('.study-dot.seen'));
      assert.ok(segBlock.includes('flex: 1 1 0;') && segBlock.includes('height: 6px;'), 'study progress uses 6px flexible pixel bars');
      assert.ok(htmlContent.includes('#e2c081') && htmlContent.includes('#ic-key'), 'study progress keeps the current-card tone and flip hint uses ic-key');
    });
  });

  describe('3. Pixelated Sprites & Image Rendering', () => {
    it('enforces pixelated and crisp-edges rendering on character sprite sheets and arena layers', () => {
      assert.ok(htmlContent.includes('.sprite {') && htmlContent.includes('image-rendering: pixelated;'), '.sprite must have image-rendering: pixelated');
      assert.ok(htmlContent.includes('.stage-bg-layer {') && htmlContent.includes('image-rendering: pixelated;'), '.stage-bg-layer must have image-rendering: pixelated');
      assert.ok(htmlContent.includes('.obstacle-sprite-img,') && htmlContent.includes('image-rendering: pixelated;'), 'obstacle and knight images must have image-rendering: pixelated');
      assert.ok(htmlContent.includes('.stage-lock {') && htmlContent.includes('image-rendering: pixelated;'), '.stage-lock must have image-rendering: pixelated');
    });

    it('adds retro drop shadows to character sprites', () => {
      assert.ok(htmlContent.includes('.sprite {') && htmlContent.includes('filter: drop-shadow(0 2px 0 rgba(0, 0, 0, 0.75));'), 'sprite sheet actors must have pixel drop shadow');
      assert.ok(htmlContent.includes('.obstacle-sprite-img,') && htmlContent.includes('filter: drop-shadow(0 2px 0 rgba(0, 0, 0, 0.75));'), 'static sprite images must have pixel drop shadow');
    });
  });

  describe('4. Arcade Tactile Feedback & Press States', () => {
    it('defines tactile active press shift on buttons without polygon clip-paths', () => {
      assert.ok(htmlContent.includes('.btn-primary:active {') && htmlContent.includes('transform: translateY(2px);'), 'btn-primary:active has arcade push');
      assert.ok(htmlContent.includes('.btn-ghost:active {') && htmlContent.includes('transform: translateY(2px);'), 'btn-ghost:active has arcade push');
      assert.ok(htmlContent.includes('.pixel-btn:active {') && htmlContent.includes('transform: translateY(2px);'), 'pixel-btn:active has arcade push');
      assert.ok(htmlContent.includes('.rpg-option-btn:active') && htmlContent.includes('transform: translateY(2px);'), 'rpg-option-btn:active has arcade push');
      assert.ok(htmlContent.includes('.tower-card:active {\n      transform: translateY(2px);'), 'tower-card:active shifts down 2px');
    });

    it('strictly forbids blocky polygon clip-paths on buttons and dialogs', () => {
      assert.ok(!htmlContent.includes('.pixel-btn {\n      font-family: \'Vazirmatn\', sans-serif;\n      font-weight: 800;\n      font-size: 0.9rem;\n      border: none;\n      padding: 10px 16px;\n      cursor: pointer;\n      display: inline-flex;\n      align-items: center;\n      justify-content: center;\n      gap: 8px;\n      color: #fff;\n      text-shadow: 2px 2px 0 #0b0d12;\n      clip-path: polygon'), 'pixel-btn must not have clip-path');
      assert.ok(!htmlContent.includes('.rpg-dialog {\n      background: var(--ink);\n      padding: 4px;\n      clip-path: polygon'), 'rpg-dialog must not have clip-path');
    });
  });

  describe('5. Mild Pixel Design Kit & Stepped Framing', () => {
    const styleguideContent = fs.readFileSync(path.join(rootDir, 'styleguide.html'), 'utf8');

    it('defines 3-step color ramps (light, base, dark, and deep ink) for all 4 worlds and gold in index.html', () => {
      assert.ok(htmlContent.includes('--w1-light: #e8a5a0;'), 'World 1 light tone');
      assert.ok(htmlContent.includes('--w1: #d98a85;'), 'World 1 base tone');
      assert.ok(htmlContent.includes('--w1-dark: #b8625c;'), 'World 1 dark tone');
      assert.ok(htmlContent.includes('--w1-ink: #2a1210;'), 'World 1 ink tone');

      assert.ok(htmlContent.includes('--w2-light: #9bc4b7;'), 'World 2 light tone');
      assert.ok(htmlContent.includes('--w2: #7fae9f;'), 'World 2 base tone');
      assert.ok(htmlContent.includes('--w2-dark: #588a7a;'), 'World 2 dark tone');
      assert.ok(htmlContent.includes('--w2-ink: #0f241e;'), 'World 2 ink tone');

      assert.ok(htmlContent.includes('--w3-light: #f3e5c4;'), 'World 3 light tone');
      assert.ok(htmlContent.includes('--w3: #e6d3a8;'), 'World 3 base tone');
      assert.ok(htmlContent.includes('--w3-dark: #cbb27a;'), 'World 3 dark tone');
      assert.ok(htmlContent.includes('--w3-ink: #2b210e;'), 'World 3 ink tone');

      assert.ok(htmlContent.includes('--w4-light: #df8258;'), 'World 4 light tone');
      assert.ok(htmlContent.includes('--w4: #c9663a;'), 'World 4 base tone');
      assert.ok(htmlContent.includes('--w4-dark: #a2461d;'), 'World 4 dark tone');
      assert.ok(htmlContent.includes('--w4-ink: #180702;'), 'World 4 ink tone');

      assert.ok(htmlContent.includes('--gold-light: #dfba78;'), 'Gold light tone');
      assert.ok(htmlContent.includes('--gold-dark: #9e7b3c;'), 'Gold dark tone');
      assert.ok(htmlContent.includes('--gold-ink: #0e0c0b;'), 'Gold ink tone');
    });

    it('enforces stepped frames with zero border-radius on shared components', () => {
      assert.ok(htmlContent.includes('.glass-card {') && htmlContent.includes('border-radius: 0;'), 'glass-card has 0 border-radius');
      assert.ok(htmlContent.includes('.stat-tile {') && htmlContent.includes('border-radius: 0;'), 'stat-tile has 0 border-radius');
      assert.ok(htmlContent.includes('.btn-primary {') && htmlContent.includes('border-radius: 0;'), 'btn-primary has 0 border-radius');
      assert.ok(htmlContent.includes('.btn-ghost {') && htmlContent.includes('border-radius: 0;'), 'btn-ghost has 0 border-radius');
      assert.ok(htmlContent.includes('.pixel-btn {') && htmlContent.includes('border-radius: 0;'), 'pixel-btn has 0 border-radius');
      assert.ok(htmlContent.includes('.chip {') && htmlContent.includes('border-radius: 0;'), 'chip has 0 border-radius');
      assert.ok(htmlContent.includes('.pixel-window {') && htmlContent.includes('border-radius: 0;'), 'pixel-window has 0 border-radius');
      assert.ok(htmlContent.includes('.pixel-input {') && htmlContent.includes('border-radius: 0;'), 'pixel-input has 0 border-radius');
    });

    it('restricts subtle 2px dither texture to large background cards with low opacity', () => {
      assert.ok(htmlContent.includes('.glass-card--hero::before,') && htmlContent.includes('.glass-card--dither::before'), 'hero and dither cards define pseudo dither layer');
      assert.ok(htmlContent.includes('background-size: 2px 2px;'), 'dither pattern is sized to 2px by 2px');
      assert.ok(htmlContent.includes('opacity: 0.04;'), 'dither opacity is kept low (4%) for text legibility');
    });

    it('defines 16x16 pixel icon rendering utilities and hard text shadows', () => {
      assert.ok(htmlContent.includes('.pixel-icon {') && htmlContent.includes('shape-rendering: crispEdges;'), 'pixel-icon utility defines crispEdges');
      assert.ok(htmlContent.includes('.hard-shadow, .pixel-heading {') && htmlContent.includes('text-shadow: 2px 2px 0 var(--line-black);'), 'headings define 2px hard shadow');
    });

    it('aligns PWA app icon to a 32x32 pixel grid with crispEdges while preserving Gothic helmet identity', () => {
      const rootSvg = fs.readFileSync(path.join(rootDir, 'icon.svg'), 'utf8');
      const assetSvg = fs.readFileSync(path.join(rootDir, 'assets', 'icon.svg'), 'utf8');
      assert.equal(rootSvg, assetSvg, 'root icon.svg and assets/icon.svg must be strictly identical');
      assert.ok(rootSvg.includes('shape-rendering="crispEdges"'), 'icon.svg must specify shape-rendering="crispEdges"');
      assert.ok(rootSvg.includes('fill="#d98a85"') && rootSvg.includes('fill="#7fae9f"'), 'icon.svg preserves rose and verdigris stained glass');
      assert.ok(rootSvg.includes('viewBox="0 0 32 32"'), 'icon.svg uses 32x32 pixel grid viewBox');
      assert.ok(rootSvg.includes('width="1" height="1"'), 'icon.svg renders 1x1 pixel rects');
    });

    it('provides a complete Mild Pixel design guide in styleguide.html', () => {
      assert.ok(styleguideContent.includes('کیت دیزاین «پیکسلی ملایم» (Mild Pixel Design Kit 16-bit)'), 'styleguide title');
      assert.ok(styleguideContent.includes('--w1-light: #e8a5a0;'), 'styleguide defines w1-light');
      assert.ok(styleguideContent.includes('--w4-dark: #a2461d;'), 'styleguide defines w4-dark');
      assert.ok(styleguideContent.includes('.pixel-icon {') && styleguideContent.includes('shape-rendering: crispEdges;'), 'styleguide defines 16x16 crispEdges');
      assert.ok(styleguideContent.includes('viewBox="0 0 16 16"'), 'styleguide showcases 16x16 pixel icons');
      assert.ok(styleguideContent.includes('function setWorld(worldId, btn)'), 'styleguide provides interactive world switcher');
    });
  });

});
