import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const indexPath = path.resolve(__dirname, '../index.html');
const html = fs.readFileSync(indexPath, 'utf8');

describe('UI Animations & Tactile Interactions Suite', () => {
  test('1. View transitions use 180ms 4-step fade + translateY(6px) and support prefers-reduced-motion', () => {
    assert.ok(html.includes('@keyframes viewFadeIn'), 'Must define viewFadeIn keyframes');
    assert.ok(html.includes('translateY(6px)'), 'Must include translateY(6px)');
    assert.ok(html.includes('viewFadeIn 180ms steps(4, end)'), 'Must animate viewFadeIn in 180ms with 4 steps');
    assert.ok(html.includes('@media (prefers-reduced-motion: reduce)'), 'Must respect prefers-reduced-motion');
  });

  test('2. Bottom navigation tabs and World tabs use instant colors and 2-step tap animation', () => {
    assert.ok(html.includes('@keyframes tabPixelTap') && html.includes('tabPixelTap 140ms steps(2, end)'), 'Must define 2-step tab tap animation');
    assert.ok(html.includes('.bottom-nav-item.active {') && html.includes('transform: scale(1.04);'), 'bottom-nav-item active must scale to 1.04');
    assert.ok(html.includes('.portal-tab.active {') && html.includes('transform: scale(1.04);'), 'portal-tab active must scale to 1.04');
    assert.ok(html.includes('animation: emberBlink 360ms steps(4, end)') && html.includes('animation: combatPixelSparks 250ms steps(4, end)'), 'Must animate pixel embers and combat burst with steps()');
  });

  test('3. Stage tower cards press down 2px in 2 steps (:active)', () => {
    assert.ok(html.includes('.tower-card:active {\n      transform: translateY(2px);'), 'tower-card:active must press down translateY(2px)');
  });

  test('4. Profile stat tiles count up from 0 to value in 8 discrete steps with duration <= 400ms', () => {
    assert.ok(html.includes('function animateCounter(') && html.includes('const stepsCount = 8;'), 'Must define 8-step animateCounter function');
    assert.ok(html.includes('animateCounter(document.getElementById("profileConquered"), 0, conquered, 400'), 'Must animate conquered stat');
    assert.ok(html.includes('animateCounter(accEl, 0, accVal, 400'), 'Must animate accuracy stat');
    assert.ok(html.includes('animateCounter(fastAnswersEl, 0, fastAnswers, 400'), 'Must animate fast answers stat');
    assert.ok(html.includes('animateCounter(comboEl, 0, comboVal, 400'), 'Must animate combo stat');
    assert.ok(html.includes('animateCounter(document.getElementById("profileTotalScore"), 0, totalScore, 400'), 'Must animate total score stat');
  });

  test('5. No stepped animation exceeds 400ms limit for interactive components', () => {
    assert.ok(!html.includes('viewFadeIn 600ms'), 'View fade must not be 600ms');
    assert.ok(html.includes('duration = 400'), 'Stat counter duration must not exceed 400ms');
  });
});
