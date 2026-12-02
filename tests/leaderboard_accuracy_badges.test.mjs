// ====================================================================
// GHALE VAJEGAN - ACCURACY BREAKDOWN & FLAWLESS-ONLY BADGES TEST SUITE
// ====================================================================

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const PROJECT_DIR = 'C:/Users/acer/.gemini/antigravity/scratch/ghale-vajegan';
const htmlContent = fs.readFileSync(path.join(PROJECT_DIR, 'index.html'), 'utf8').replace(/\r\n/g, '\n');

describe('Accuracy Breakdown & Flawless-Only Leaderboard Badges Suite', () => {
  it('1. Accuracy score row in victory breakdown shows ONLY error count when mistakes occur', () => {
    // Assert in index.html code that victoryFlawlessVal renders only `${totalErrors} خطا`
    assert.ok(htmlContent.includes('const totalErrors = Math.max(1, (stageMistakesCount || 0) + (stageLosses || 0));'),
      'Must calculate total errors from mistakes and losses');
    assert.ok(htmlContent.includes('flawlessValEl.innerHTML = `<span class="victory-retry-tag">${totalErrors} خطا</span>`;'),
      'Must render strictly error count in victoryFlawlessVal');

    // Assert that the retry tag no longer contains the danger emoji, "تلاش مجدد", or XP deduction
    assert.ok(!htmlContent.includes('flawlessValEl.innerHTML = `<span class="victory-retry-tag">⚠️ تلاش مجدد'),
      'Must NOT contain danger emoji or "تلاش مجدد" in victoryFlawlessVal');
    assert.ok(!htmlContent.includes('${retryDesc}${penaltyText}'),
      'Must NOT contain penaltyText (-XP) or retryDesc in victoryFlawlessVal');
  });

  it('2. Accuracy score row in victory breakdown shows flawless tag when no mistakes occur', () => {
    assert.ok(htmlContent.includes('if (isFlawlessRun) {'), 'Must check isFlawlessRun');
    assert.ok(htmlContent.includes('flawlessValEl.innerHTML = `<span class="victory-flawless-tag" title="بدون باخت"><svg class="g-icon ic-inline" aria-hidden="true"><use href="#ic-bolt"></use></svg> بدون خطا (+${flawlessBonusXP} XP)</span>`;'),
      'Must render flawless bonus tag with pixel bolt icon when error-free');
  });

  it('3. Overall Leaderboard ONLY displays "بدون خطا" badge for error-free players, others get no badge', () => {
    // Check that isErrorFree requires flawlessCount > 0 and totalLosses === 0
    assert.ok(htmlContent.includes('const isErrorFree = (flawlessCount > 0 && totalLosses === 0);'),
      'isErrorFree must strictly require flawlessCount > 0 and totalLosses === 0');
    assert.ok(htmlContent.includes('<use href="#ic-bolt"></use></svg> بدون خطا</span>'),
      'Badge text must be "بدون خطا" with pixel bolt icon');

    // Check that retry/losses badge was removed from leaderboard rows
    assert.ok(!htmlContent.includes('⚠️ ${totalLosses} باخت'),
      'Must NOT render retry/losses badge in overall leaderboard rows');
  });

  it('4. Per-Stage Leaderboard ONLY displays "بدون خطا" badge for flawless attempts, others get no badge', () => {
    assert.ok(htmlContent.includes('const stageBadge = (sData && sData.flawless)'),
      'stageBadge must check sData.flawless');
    assert.ok(htmlContent.includes(': "";'),
      'stageBadge must be empty string when not flawless');

    // Check that retry badge was removed from stage leaderboard rows
    assert.ok(!htmlContent.includes('⚠️ تلاش مجدد (${sData.attempts || (sData.losses + 1)} بار)'),
      'Must NOT render retry badge in stage leaderboard rows');
  });

  it('5. Simulation of accuracy breakdown formatting', () => {
    function formatAccuracyValue({ isFlawless, mistakes, losses, bonusXP }) {
      if (isFlawless) {
        return `⚡ بدون خطا (+${bonusXP} XP)`;
      }
      const totalErrors = Math.max(1, (mistakes || 0) + (losses || 0));
      return `${totalErrors} خطا`;
    }

    // Clean run
    const cleanOutput = formatAccuracyValue({ isFlawless: true, mistakes: 0, losses: 0, bonusXP: 38 });
    assert.strictEqual(cleanOutput, '⚡ بدون خطا (+38 XP)');

    // 1 mistake
    const oneMistake = formatAccuracyValue({ isFlawless: false, mistakes: 1, losses: 0, bonusXP: 0 });
    assert.strictEqual(oneMistake, '1 خطا');
    assert.ok(!oneMistake.includes('⚠️'));
    assert.ok(!oneMistake.includes('تلاش مجدد'));
    assert.ok(!oneMistake.includes('XP'));

    // 3 mistakes
    const threeMistakes = formatAccuracyValue({ isFlawless: false, mistakes: 3, losses: 0, bonusXP: 0 });
    assert.strictEqual(threeMistakes, '3 خطا');

    // Loss retry with mistakes
    const lossWithMistakes = formatAccuracyValue({ isFlawless: false, mistakes: 2, losses: 1, bonusXP: 0 });
    assert.strictEqual(lossWithMistakes, '3 خطا');
  });

  it('6. Simulation of leaderboard badge assignment', () => {
    function getStageBadge(sData) {
      return (sData && sData.flawless) ? '⚡ بدون خطا' : null;
    }

    function getOverallBadge(flawlessCount, totalLosses) {
      const isErrorFree = (flawlessCount > 0 && totalLosses === 0);
      return isErrorFree ? '⚡ بدون خطا' : null;
    }

    // Flawless student
    assert.strictEqual(getStageBadge({ flawless: true, score: 188 }), '⚡ بدون خطا');
    assert.strictEqual(getOverallBadge(3, 0), '⚡ بدون خطا');

    // Student with retry/losses
    assert.strictEqual(getStageBadge({ flawless: false, score: 140, attempts: 2 }), null);
    assert.strictEqual(getOverallBadge(3, 1), null);
    assert.strictEqual(getOverallBadge(0, 0), null);
  });
});
