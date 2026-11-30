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

  tapCard(target = 'header') {
    if (this.isAnimatingSwipe) return { action: 'ignored_animating' };
    if (this.isFlipping) return { action: 'ignored_flipping' };

    if (this.isCardFlipped && (target === 'meaning' || target === 'cue')) {
      if (this.studyIndex < this.studyDeck.length - 1) {
        this.markCardAsSeen(this.studyIndex);
        return this.flyCardAndAdvance(1);
      } else {
        this.markCardAsSeen(this.studyIndex);
        this.isCardFlipped = false;
        this.applyCardFlipState();
        return { action: 'flipped_last_card', index: this.studyIndex, isFlipped: this.isCardFlipped };
      }
    }

    this.isFlipping = true;
    this.isCardFlipped = !this.isCardFlipped;
    this.applyCardFlipState();
    this.isFlipping = false;
    return { action: 'flipped', index: this.studyIndex, isFlipped: this.isCardFlipped };
  }

  tapMeaning() {
    return this.tapCard('meaning');
  }

  swipe(dx, duration = 200, target = 'header') {
    if (this.isAnimatingSwipe) return { action: 'ignored_animating' };

    const totalDx = Math.abs(dx);
    const isSwipeLeft = (dx < -30) || (dx < -55) || (dx < -20 && duration < 320);
    const isSwipeRight = (dx > 30) || (dx > 55) || (dx > 20 && duration < 320);

    if (this.studyDeck && this.studyDeck.length > 1) {
      if (isSwipeLeft) {
        if (this.studyIndex < this.studyDeck.length - 1) {
          this.markCardAsSeen(this.studyIndex);
          return this.flyCardAndAdvance(1);
        } else {
          this.markCardAsSeen(this.studyIndex);
          return { action: 'spring_back_end', index: this.studyIndex };
        }
      } else if (isSwipeRight) {
        if (this.studyIndex > 0) {
          this.markCardAsSeen(this.studyIndex);
          return this.flyCardAndAdvance(-1);
        } else {
          return { action: 'spring_back_start', index: this.studyIndex };
        }
      }
    }

    if (isSwipeLeft || isSwipeRight) {
      return { action: 'spring_back_single', index: this.studyIndex };
    }

    const isTap = (totalDx < 18) || (totalDx < 22 && duration < 280);
    if (isTap) {
      return this.tapCard(target);
    }

    return { action: 'spring_back_cancel', index: this.studyIndex };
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

  it('3. Tapping card toggles flip between front and back without automatically advancing', () => {
    const sim = new FlashcardStudySimulator();
    // 1st tap flips to meaning
    const tap1 = sim.tapCard();
    assert.strictEqual(tap1.action, 'flipped');
    assert.strictEqual(sim.isCardFlipped, true);
    assert.strictEqual(sim.studyIndex, 0);
    assert.strictEqual(sim.seenIds.has('101_طاق'), true, 'Card marked as seen on flip');

    // 2nd tap on flipped card flips back to front without changing index or auto-advancing
    const tap2 = sim.tapCard();
    assert.strictEqual(tap2.action, 'flipped');
    assert.strictEqual(sim.isCardFlipped, false);
    assert.strictEqual(sim.studyIndex, 0, 'Must remain on current card, not advance automatically');
    assert.strictEqual(sim.activeWordFront, 'طاق');
    assert.strictEqual(sim.cardTransform, 'rotateY(0deg)');
  });

  it('4. Advancing to next/prev card via swipe or Next/Prev button works cleanly whether flipped or unflipped', () => {
    const sim = new FlashcardStudySimulator();
    // Flip card 0
    sim.tapCard();
    assert.strictEqual(sim.isCardFlipped, true);

    // Swipe/Next directly while flipped (no manual unflip required first)
    const res = sim.flyCardAndAdvance(1);
    assert.strictEqual(res.action, 'advanced');
    assert.strictEqual(sim.studyIndex, 1);
    assert.strictEqual(sim.activeWordFront, 'فراز');
    assert.strictEqual(sim.isCardFlipped, false, 'Next card must reset to front face');

    // Flip card 1
    sim.tapCard();
    assert.strictEqual(sim.isCardFlipped, true);
    assert.strictEqual(sim.seenIds.has('101_فراز'), true);

    // Advancing flipped via Next button directly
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

    // Tap again on last card: flips back to front cleanly without errors
    const endRes = sim.tapCard();
    assert.strictEqual(endRes.action, 'flipped');
    assert.strictEqual(sim.isCardFlipped, false);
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
    // Tapping on single card meaning flips it back to front
    const flipBackRes = singleSim.tapCard();
    assert.strictEqual(flipBackRes.action, 'flipped');
    assert.strictEqual(singleSim.isCardFlipped, false);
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

  it('11. Tapping revealed meaning (.study-meanings-list or next cue) on a flipped card advances to next card, while tapping header toggles flip', () => {
    const sim = new FlashcardStudySimulator();
    // 1st tap on front face: flips to back (meaning revealed)
    const flipRes = sim.tapCard('header');
    assert.strictEqual(flipRes.action, 'flipped');
    assert.strictEqual(sim.isCardFlipped, true);
    assert.strictEqual(sim.studyIndex, 0);

    // Tapping revealed meaning while flipped: advances to card 1
    const advRes = sim.tapMeaning();
    assert.strictEqual(advRes.action, 'advanced');
    assert.strictEqual(sim.studyIndex, 1);
    assert.strictEqual(sim.activeWordFront, 'فراز');
    assert.strictEqual(sim.isCardFlipped, false, 'New card starts unflipped');

    // Flip card 1 to meaning
    sim.tapCard('header');
    assert.strictEqual(sim.isCardFlipped, true);

    // Tapping header while flipped: toggles flip back to front without advancing
    const flipBackRes = sim.tapCard('header');
    assert.strictEqual(flipBackRes.action, 'flipped');
    assert.strictEqual(sim.isCardFlipped, false);
    assert.strictEqual(sim.studyIndex, 1, 'Index must remain on card 1');

    // Assert in index.html code: isMeaningTap checks meaning elements and advances via flyCardAndAdvance(1)
    assert.ok(htmlContent.includes('e.target.closest("#studyMeanings")'), 'Must check #studyMeanings for meaning tap');
    assert.ok(htmlContent.includes('e.target.closest(".study-meanings-list")'), 'Must check .study-meanings-list for meaning tap');
    assert.ok(htmlContent.includes('e.target.closest("#studyCardNextCue")'), 'Must check #studyCardNextCue for next cue tap');
    assert.ok(htmlContent.includes('if (isCardFlipped && isMeaningTap) {'), 'Must check isCardFlipped and isMeaningTap');
  });

  it('12. Tapping revealed meaning on last card clamps bounds, marks as seen, and safely flips back to front', () => {
    const sim = new FlashcardStudySimulator();
    sim.flyCardAndAdvance(1); // card 1: فراز
    sim.flyCardAndAdvance(1); // card 2: نشاط (last card)
    assert.strictEqual(sim.studyIndex, 2);

    // Flip last card to show meaning
    sim.tapCard('header');
    assert.strictEqual(sim.isCardFlipped, true);

    // Tap meaning on last card: safely flips back to front, marks seen, and stays clamped at index 2
    const lastTapRes = sim.tapMeaning();
    assert.strictEqual(lastTapRes.action, 'flipped_last_card');
    assert.strictEqual(sim.isCardFlipped, false);
    assert.strictEqual(sim.studyIndex, 2);
    assert.strictEqual(sim.seenIds.size, 3, 'All 3 cards marked seen');

    // Assert cue element exists in index.html and updateCardBackContent dynamically updates its text
    assert.ok(htmlContent.includes('id="studyCardNextCue" class="study-card-next-cue"'), 'Must have #studyCardNextCue in HTML');
    assert.ok(htmlContent.includes('.study-card-next-cue {'), 'Must define .study-card-next-cue CSS');
    assert.ok(htmlContent.includes('cueEl.innerHTML = isLast ? "<span>پایان مرور کارت‌ها ✓</span>" : "<span>لمس برای کارت بعدی ←</span>";'),
      'Must dynamically update cue text on last card vs intermediate cards');
  });

  it('13. Scope safety: studyDeck, studyIndex, isCardFlipped, and currentStudyCardsViewed are declared at top level', () => {
    assert.ok(htmlContent.includes('let studyDeck = [];'), 'studyDeck must be declared at top level');
    assert.ok(htmlContent.includes('let studyIndex = 0;'), 'studyIndex must be declared at top level');
    assert.ok(htmlContent.includes('let isCardFlipped = false;'), 'isCardFlipped must be declared at top level');
    assert.ok(htmlContent.includes('let currentStudyCardsViewed = seenIds;'), 'currentStudyCardsViewed must be declared at top level');
    assert.ok(!htmlContent.includes('\nlet currentStudyCardsViewed = new Set();\n'), 'Must not have late let declaration creating TDZ hazard');
  });

  it('14. flyCardAndAdvance(1) protects against headless or Node window.innerWidth undefined or NaN', () => {
    assert.ok(htmlContent.includes('const winW = (typeof window !== "undefined" && window.innerWidth) ? window.innerWidth : 360;'),
      'Must have fallback for window.innerWidth');
    assert.ok(htmlContent.includes('const flyOutX = -winW * 0.85;'),
      'flyOutX must use guarded winW instead of raw window.innerWidth');
  });

  it('15. Horizontal swipe left advances to next card when card is flipped (isCardFlipped === true) and resets flip to front', () => {
    const sim = new FlashcardStudySimulator();
    // Start on card 0 and flip to meaning
    sim.tapCard('header');
    assert.strictEqual(sim.isCardFlipped, true);
    assert.strictEqual(sim.studyIndex, 0);

    // Swipe left while flipped
    const res = sim.swipe(-60, 220);
    assert.strictEqual(res.action, 'advanced');
    assert.strictEqual(sim.studyIndex, 1);
    assert.strictEqual(sim.activeWordFront, 'فراز');
    assert.strictEqual(sim.isCardFlipped, false, 'Card must reset to front face on advance');
    assert.strictEqual(sim.cardTransform, 'rotateY(0deg)');
    assert.strictEqual(sim.seenIds.has('101_طاق'), true, 'Previous card must be marked seen');

    // Assert in index.html code: swipe left triggers flyCardAndAdvance(1)
    assert.ok(htmlContent.includes('if (isSwipeLeft) {'), 'Must check isSwipeLeft in finishPointer');
    assert.ok(htmlContent.includes('flyCardAndAdvance(1);'), 'Must trigger flyCardAndAdvance(1) on swipe left');
  });

  it('16. Horizontal swipe right goes to previous card when card is flipped (isCardFlipped === true) without reversing or getting stuck', () => {
    const sim = new FlashcardStudySimulator();
    // Advance to card 1
    sim.flyCardAndAdvance(1);
    assert.strictEqual(sim.studyIndex, 1);

    // Flip card 1 to show meaning
    sim.tapCard('header');
    assert.strictEqual(sim.isCardFlipped, true);

    // Swipe right to go to previous card, even when gesture passes over meaning
    const res = sim.swipe(60, 220, 'meaning');
    assert.strictEqual(res.action, 'advanced');
    assert.strictEqual(sim.studyIndex, 0, 'Must navigate to card 0 (previous), NOT forward to card 2');
    assert.strictEqual(sim.activeWordFront, 'طاق');
    assert.strictEqual(sim.isCardFlipped, false, 'Must reset to front face');
    assert.strictEqual(sim.cardTransform, 'rotateY(0deg)');

    // Assert in index.html code: isSwipeRight triggers flyCardAndAdvance(-1)
    assert.ok(htmlContent.includes('} else if (isSwipeRight) {'), 'Must check isSwipeRight in finishPointer');
    assert.ok(htmlContent.includes('flyCardAndAdvance(-1);'), 'Must trigger flyCardAndAdvance(-1) on swipe right');
  });

  it('17. Swiping while flipped prioritizes deliberate swipe over tap and prevents trailing click collisions', () => {
    // Assert in index.html: swipe evaluation precedes tap evaluation
    const swipeIdx = htmlContent.indexOf('if (isSwipeLeft) {');
    const tapIdx = htmlContent.indexOf('const isTap = (totalDx < 18 && totalDy < 18)');
    assert.ok(swipeIdx > 0 && tapIdx > 0 && swipeIdx < tapIdx, 'Deliberate swipe check must precede tap check to prevent hijacking');

    // Assert trailing click suppression: lastPointerTapTime set on swipe
    assert.ok(htmlContent.includes('lastPointerTapTime = Date.now(); // Suppress trailing synthetic click'),
      'Must set lastPointerTapTime on swipe to block synthetic click events');
  });

  it('18. Horizontal swipe clamps safely at boundary: swipe right on card 0 and swipe left on last card springs back without index corruption', () => {
    const sim = new FlashcardStudySimulator();
    // Flip card 0
    sim.tapCard('header');
    assert.strictEqual(sim.isCardFlipped, true);

    // Swipe right on card 0: should spring back at start boundary
    const boundRes1 = sim.swipe(60, 220);
    assert.strictEqual(boundRes1.action, 'spring_back_start');
    assert.strictEqual(sim.studyIndex, 0);

    // Advance to last card (index 2)
    sim.flyCardAndAdvance(1); // 1
    sim.flyCardAndAdvance(1); // 2
    assert.strictEqual(sim.studyIndex, 2);

    // Flip last card to show meaning
    sim.tapCard('header');
    assert.strictEqual(sim.isCardFlipped, true);

    // Swipe left on last card: should spring back at end boundary and mark seen
    const boundRes2 = sim.swipe(-60, 220);
    assert.strictEqual(boundRes2.action, 'spring_back_end');
    assert.strictEqual(sim.studyIndex, 2);
    assert.strictEqual(sim.seenIds.size, 3, 'All 3 cards marked seen');

    // Index bounds remain strictly within 0 to cards.length - 1
    assert.ok(sim.studyIndex >= 0 && sim.studyIndex <= sim.studyDeck.length - 1);
  });
});
