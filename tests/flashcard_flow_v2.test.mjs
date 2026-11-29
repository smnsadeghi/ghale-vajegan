// ====================================================================
// GHALE VAJEGAN - FLASHCARD STUDY FLOW & PERSPECTIVE INTEGRITY TEST SUITE
// ====================================================================

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const PROJECT_DIR = 'C:/Users/acer/.gemini/antigravity/scratch/ghale-vajegan';
const htmlContent = fs.readFileSync(path.join(PROJECT_DIR, 'index.html'), 'utf8').replace(/\r\n/g, '\n');

// Simulator mirroring index.html flashcard controller
class FlashcardStudySimulator {
  constructor(words = [
    { word: 'طاق', meanings: ['سقف خمیده', 'ایوان'], tag: 'واژه' },
    { word: 'فراز', meanings: ['بلندی', 'بالا'], tag: 'واژه' },
    { word: 'نشاط', meanings: ['شادی', 'سرور'], tag: 'واژه' }
  ]) {
    this.stage = { id: 101, title: 'مرحله ۱: برج کهن', words };
    this.studyDeck = words ? [...words] : [];
    this.studyIndex = 0;
    this.isCardFlipped = false;
    this.isFlipping = false;
    this.isAnimatingSwipe = false;
    this.seenIds = new Set();
    this.cardTransform = 'rotateY(0deg)';
    this.cardTransition = 'none';
    this.cardFlippedClass = false;
    this.frontVisibility = 'visible';
    this.backVisibility = 'hidden';
    this.btnPrev = { disabled: true };
    this.btnNext = { disabled: false };
    this.activeWordFront = '';
    this.activeWordBack = '';
    this.activeMeanings = [];
    this.renderStudyCard();
  }

  getCardId(card, stageId) {
    return `${stageId}_${card.word}`;
  }

  markCardAsSeen(idx = this.studyIndex) {
    if (!this.studyDeck || !this.studyDeck[idx]) return;
    const currentCard = this.studyDeck[idx];
    const cardId = this.getCardId(currentCard, this.stage.id);
    this.seenIds.add(cardId);
  }

  renderStudyCard() {
    if (!this.studyDeck || this.studyDeck.length === 0) {
      this.btnPrev.disabled = true;
      this.btnNext.disabled = true;
      return;
    }

    // Guard index bounds strictly: 0 to cards.length - 1
    this.studyIndex = Math.max(0, Math.min(this.studyIndex, this.studyDeck.length - 1));

    this.isCardFlipped = false;
    this.isFlipping = false;
    this.cardFlippedClass = false;
    this.cardTransition = 'none';
    this.cardTransform = 'rotateY(0deg)';
    this.frontVisibility = 'visible';
    this.backVisibility = 'hidden';

    // Next button is NOT locked or disabled before flipping!
    this.btnPrev.disabled = this.studyDeck.length <= 1 || this.studyIndex <= 0;
    this.btnNext.disabled = this.studyDeck.length <= 1 || this.studyIndex >= this.studyDeck.length - 1;

    const item = this.studyDeck[this.studyIndex];
    this.activeWordFront = item.word;
    this.activeWordBack = item.word;
    this.activeMeanings = item.meanings;
  }

  applyCardFlipState() {
    this.cardFlippedClass = this.isCardFlipped;
    this.cardTransform = this.isCardFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)';
    this.frontVisibility = this.isCardFlipped ? 'hidden' : 'visible';
    this.backVisibility = this.isCardFlipped ? 'visible' : 'hidden';

    if (this.isCardFlipped) {
      this.markCardAsSeen(this.studyIndex);
    }
  }

  tapCard() {
    if (this.isAnimatingSwipe) return { action: 'ignored_animating' };

    if (this.isCardFlipped) {
      // Tapping on revealed meaning/card advances to the next card cleanly
      if (this.isFlipping) return { action: 'ignored_flipping' };
      if (this.studyIndex < this.studyDeck.length - 1) {
        this.markCardAsSeen(this.studyIndex);
        return this.flyCardAndAdvance(1);
      } else {
        this.markCardAsSeen(this.studyIndex);
        return { action: 'spring_back_last_card', index: this.studyIndex };
      }
    }

    if (this.isFlipping) return { action: 'ignored_flipping' };
    this.isFlipping = true;
    this.isCardFlipped = !this.isCardFlipped;
    this.applyCardFlipState();
    this.isFlipping = false;
    return { action: 'flipped', index: this.studyIndex, isFlipped: this.isCardFlipped };
  }

  clickNextButton() {
    if (this.btnNext.disabled) return { action: 'button_disabled' };
    if (this.isAnimatingSwipe) return { action: 'ignored_animating' };
    if (this.studyIndex < this.studyDeck.length - 1) {
      this.markCardAsSeen(this.studyIndex);
      return this.flyCardAndAdvance(1);
    } else {
      this.markCardAsSeen(this.studyIndex);
      return { action: 'spring_back_boundary' };
    }
  }

  flyCardAndAdvance(dir) {
    if (!this.studyDeck || this.studyDeck.length <= 1) return { action: 'single_or_empty' };
    if (dir === 1 && this.studyIndex >= this.studyDeck.length - 1) {
      this.markCardAsSeen(this.studyIndex);
      return { action: 'spring_back_end' };
    }
    if (dir === -1 && this.studyIndex <= 0) {
      return { action: 'spring_back_start' };
    }

    this.isAnimatingSwipe = true;
    this.markCardAsSeen(this.studyIndex);

    if (dir === 1) {
      if (this.studyIndex < this.studyDeck.length - 1) {
        this.studyIndex++;
      }
    } else if (dir === -1) {
      if (this.studyIndex > 0) {
        this.studyIndex--;
      }
    }

    this.studyIndex = Math.max(0, Math.min(this.studyIndex, this.studyDeck.length - 1));

    // Reset flip/transition state cleanly before rendering
    this.isCardFlipped = false;
    this.isFlipping = false;
    this.cardFlippedClass = false;
    this.cardTransition = 'none';
    this.cardTransform = 'rotateY(0deg)';

    this.renderStudyCard();
    this.isAnimatingSwipe = false;

    return { action: 'advanced', newIndex: this.studyIndex, word: this.activeWordFront };
  }
}

describe('Flashcard Flow, Unlocked Next, Seen on Flip & 3D Integrity Suite', () => {
  it('1. Next (بعدی) button is NOT locked or disabled before flipping', () => {
    // Assert in DOM/Code: Next button disable condition only checks deck length and boundaries
    assert.ok(htmlContent.includes('const isNextDisabled = studyDeck.length <= 1 || studyIndex >= studyDeck.length - 1;'),
      'Next button must only be disabled at end boundary or single-card deck, never gated on isCardFlipped');
    assert.ok(!htmlContent.includes('!isCardFlipped || studyIndex >= studyDeck.length - 1'),
      'Next button must not be locked until card is flipped');

    const sim = new FlashcardStudySimulator();
    assert.strictEqual(sim.isCardFlipped, false, 'Card starts unflipped');
    assert.strictEqual(sim.btnNext.disabled, false, 'Next button must NOT be disabled on card 0 before flipping');
  });

  it('2. Flipping card to reveal meaning immediately marks card as seen/viewed', () => {
    const sim = new FlashcardStudySimulator();
    assert.strictEqual(sim.seenIds.size, 0, 'No cards marked seen initially');

    // Tap to flip
    const res = sim.tapCard();
    assert.strictEqual(res.action, 'flipped');
    assert.strictEqual(sim.isCardFlipped, true);
    assert.strictEqual(sim.seenIds.has('101_طاق'), true, 'First card must be marked seen on flip');
    assert.strictEqual(sim.seenIds.size, 1);

    // Verify in index.html code
    assert.ok(htmlContent.includes('if (isCardFlipped) {'), 'Must check isCardFlipped');
    assert.ok(htmlContent.includes('markCardAsSeen(studyIndex);'), 'Must call markCardAsSeen on flip');
  });

  it('3. Tapping on revealed meaning/card advances cleanly to the next card', () => {
    const sim = new FlashcardStudySimulator();
    // 1st tap flips to meaning
    sim.tapCard();
    assert.strictEqual(sim.isCardFlipped, true);
    assert.strictEqual(sim.studyIndex, 0);

    // 2nd tap on flipped card advances to next card (index 1)
    const advRes = sim.tapCard();
    assert.strictEqual(advRes.action, 'advanced');
    assert.strictEqual(sim.studyIndex, 1);
    assert.strictEqual(sim.activeWordFront, 'فراز');
    assert.strictEqual(sim.isCardFlipped, false, 'Next card must reset to front face');
    assert.strictEqual(sim.cardTransform, 'rotateY(0deg)', 'Transform must reset to 0deg');
  });

  it('4. Advancing to next card via "Next" button works cleanly whether flipped or unflipped', () => {
    const sim = new FlashcardStudySimulator();
    // Advancing unflipped via Next button
    const res = sim.clickNextButton();
    assert.strictEqual(res.action, 'advanced');
    assert.strictEqual(sim.studyIndex, 1);
    assert.strictEqual(sim.activeWordFront, 'فراز');
    assert.strictEqual(sim.isCardFlipped, false);

    // Now flip card 1
    sim.tapCard();
    assert.strictEqual(sim.isCardFlipped, true);
    assert.strictEqual(sim.seenIds.has('101_فراز'), true);

    // Advancing flipped via Next button
    const res2 = sim.clickNextButton();
    assert.strictEqual(res2.action, 'advanced');
    assert.strictEqual(sim.studyIndex, 2);
    assert.strictEqual(sim.activeWordFront, 'نشاط');
    assert.strictEqual(sim.isCardFlipped, false);
  });

  it('5. Reaching last card clamps index bounds (0 to cards.length - 1) and springs back cleanly', () => {
    const sim = new FlashcardStudySimulator();
    sim.flyCardAndAdvance(1); // index 1
    sim.flyCardAndAdvance(1); // index 2 (last card: نشاط)
    assert.strictEqual(sim.studyIndex, 2);
    assert.strictEqual(sim.btnNext.disabled, true, 'Next button disabled on last card');

    // Tap to flip last card
    sim.tapCard();
    assert.strictEqual(sim.isCardFlipped, true);
    assert.strictEqual(sim.seenIds.has('101_نشاط'), true);
    assert.strictEqual(sim.seenIds.size, 3, 'All 3 cards marked seen');

    // Tap again on last card meaning: must spring back without error or exceeding bounds
    const endRes = sim.tapCard();
    assert.strictEqual(endRes.action, 'spring_back_last_card');
    assert.strictEqual(sim.studyIndex, 2, 'Index remains clamped at last card');

    // Additional advance attempts must never exceed bounds
    sim.flyCardAndAdvance(1);
    assert.strictEqual(sim.studyIndex, 2, 'Index strictly bounded');
  });

  it('6. Empty deck and single-card deck are safely handled without errors', () => {
    // Empty deck
    const emptySim = new FlashcardStudySimulator([]);
    assert.strictEqual(emptySim.studyIndex, 0);
    assert.strictEqual(emptySim.btnPrev.disabled, true);
    assert.strictEqual(emptySim.btnNext.disabled, true);
    assert.doesNotThrow(() => emptySim.tapCard());
    assert.doesNotThrow(() => emptySim.clickNextButton());

    // Single-card deck
    const singleSim = new FlashcardStudySimulator([{ word: 'تنها', meanings: ['یکتا'], tag: 'واژه' }]);
    assert.strictEqual(singleSim.studyIndex, 0);
    assert.strictEqual(singleSim.btnPrev.disabled, true);
    assert.strictEqual(singleSim.btnNext.disabled, true);
    const flipRes = singleSim.tapCard();
    assert.strictEqual(flipRes.action, 'flipped');
    assert.strictEqual(singleSim.isCardFlipped, true);
    assert.strictEqual(singleSim.seenIds.size, 1);
    // Tapping on single card meaning springs back
    const springRes = singleSim.tapCard();
    assert.strictEqual(springRes.action, 'spring_back_last_card');
    assert.strictEqual(singleSim.studyIndex, 0);
  });

  it('7. CSS 3D perspective, preserve-3d, backface-visibility, and visibility fallbacks are strictly defined', () => {
    // Perspective with webkit prefix
    assert.ok(htmlContent.includes('perspective: 1000px;'), 'Must define perspective');
    assert.ok(htmlContent.includes('-webkit-perspective: 1000px;'), 'Must define -webkit-perspective');

    // Transform-style preserve-3d with webkit prefix
    assert.ok(htmlContent.includes('transform-style: preserve-3d;'), 'Must define transform-style: preserve-3d');
    assert.ok(htmlContent.includes('-webkit-transform-style: preserve-3d;'), 'Must define -webkit-transform-style: preserve-3d');

    // Backface-visibility with webkit prefix
    assert.ok(htmlContent.includes('backface-visibility: hidden;'), 'Must define backface-visibility: hidden');
    assert.ok(htmlContent.includes('-webkit-backface-visibility: hidden;'), 'Must define -webkit-backface-visibility: hidden');

    // Hidden face visibility guards to prevent bleed-through / reversed text
    assert.ok(htmlContent.includes('.study-card-box.is-flipped .study-card-front {\n      pointer-events: none;\n      visibility: hidden;'),
      'Must hide front face when card is flipped');
    assert.ok(htmlContent.includes('.study-card-box:not(.is-flipped) .study-card-back {\n      pointer-events: none;\n      visibility: hidden;'),
      'Must hide back face when card is not flipped');

    // Decorative deck stack must hide back face completely
    assert.ok(htmlContent.includes('.study-card-deck-stack .study-card-back {\n      display: none !important;\n    }'),
      'Deck stack background cards must never render back face mirrored');
  });

  it('8. Persian text orientation strictly enforces RTL direction and unicode-bidi isolate', () => {
    assert.ok(htmlContent.includes('.study-card-word {') && htmlContent.includes('direction: rtl;') && htmlContent.includes('unicode-bidi: isolate;'),
      'Front word must enforce RTL direction and unicode-bidi isolate');
    assert.ok(htmlContent.includes('.study-card-back-word {') && htmlContent.includes('direction: rtl;'),
      'Back word must enforce RTL direction');
    assert.ok(htmlContent.includes('.study-meanings-list {') && htmlContent.includes('direction: rtl;'),
      'Meanings list must enforce RTL direction');
  });

  it('9. Card advance cleanly resets transition and rotation before rendering new card', () => {
    assert.ok(htmlContent.includes('active.classList.remove("is-flipped");'), 'Must remove is-flipped on advance');
    assert.ok(htmlContent.includes('active.style.transition = "none";'), 'Must set transition none on advance');
    assert.ok(htmlContent.includes('active.style.transform = "rotateY(0deg)";'), 'Must reset transform to 0deg on advance');
    assert.ok(htmlContent.includes('void active.offsetWidth;'), 'Must force synchronous reflow before renderStudyCard');
  });

  it('10. Watchdog safety timer prevents card animation or flip locks from remaining stuck', () => {
    assert.ok(htmlContent.includes('window.__swipeSafetyTimer = setTimeout('), 'Must set watchdog safety timer on advance');
    assert.ok(htmlContent.includes('isAnimatingSwipe = false;'), 'Must clear animation lock');
    assert.ok(htmlContent.includes('isFlipping = false;'), 'Must clear flipping lock');
  });
});
