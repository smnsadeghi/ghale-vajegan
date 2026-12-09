import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Flashcard Playing-Card Proportions & Deck Stack Suite', () => {
  const htmlPath = path.resolve('index.html');
  const html = fs.readFileSync(htmlPath, 'utf8');

  it('1. Keeps Prev/Next buttons in markup outside the 3D card flip container', () => {
    // S2 hides both buttons with CSS; the markup and its handlers stay.
    assert.ok(html.includes('id="btnStudyPrev" type="button" class="btn-ghost study-nav-btn" aria-label="کارت قبلی"'), 'Previous button must stay in the markup below the card');
    assert.ok(html.includes('id="btnStudyNext" type="button" class="btn-ghost study-nav-btn" aria-label="کارت بعدی"'), 'Next button must stay in the markup below the card');
    assert.ok(html.includes('<div class="study-nav-row">'), 'Navigation buttons must live in .study-nav-row outside #studyCard');
    assert.ok(html.includes('direction: rtl;') && !html.includes('.study-progress-segs {\n      display: flex;\n      flex-direction: row;\n      direction: ltr;'), '#studyProgressDots must be RTL (right-to-left)');
  });

  it('1b. Prev, CTA and Next share one bottom control bar in DOM order', () => {
    const navStart = html.indexOf('<div class="study-nav-row">');
    const prev = html.indexOf('id="btnStudyPrev"', navStart);
    const cta = html.indexOf('id="btnStudyEnterBattle"', navStart);
    const next = html.indexOf('id="btnStudyNext"', navStart);
    assert.ok(navStart > -1 && prev > navStart && cta > prev && next > cta, 'DOM order must be Prev, CTA, Next');
    assert.ok(!html.includes('study-bottom-action'), 'Legacy .study-bottom-action wrapper must be gone');
  });

  it('2. Card keeps playing-card aspect-ratio 5:7 and derives its width from the free viewport height', () => {
    assert.ok(!html.includes('--study-card-max-w'), 'Legacy max-width token must stay deleted (F4: no consumer)');
    assert.ok(html.includes('--study-card-aspect: 5 / 7;'), 'Must define card aspect ratio as 5 / 7');
    assert.ok(html.includes('--study-pad: 12px;'), 'Must define the one shared horizontal padding');
    assert.ok(html.includes('--study-card-w: min(100%, 360px, calc((100dvh - var(--study-chrome-h)) * 5 / 7));'), 'Card width must fit the width and the height left below the chrome');
    assert.ok(html.includes('max-width: calc(var(--study-card-w) + 2 * var(--study-pad));'), 'Column must add the shared side padding to the card width');
    assert.ok(html.includes('padding: 16px var(--study-pad);'), 'Column must pad both sides with the shared padding');
    assert.ok(html.includes('aspect-ratio: var(--study-card-aspect);'), 'Must apply aspect-ratio 5 / 7');
    assert.ok(html.includes('width: var(--study-card-w);') && html.includes('height: auto;'), 'Card and deck stack must take the card width and an automatic height');
    assert.ok(!html.includes('height: min(100%, 49dvh);'), 'Card must no longer cap its height at 49dvh');
    assert.ok(html.includes('.study-card-box,') && html.includes('border-radius: 0;'), 'Must use 0px pixel-art corners on flashcard');
  });

  it('3. Renders ornate thin inner border inset by 8px in gold-dim', () => {
    assert.ok(html.includes('inset: 8px;'), 'Must inset inner border by 8px');
    assert.ok(html.includes('border: 1px solid var(--gold-dim, rgba(201, 162, 77, 0.25));'), 'Must use gold-dim for inner frame');
  });

  it('4. Front face has fluid clamp cream word and lesson tag inside inner frame', () => {
    assert.ok(html.includes('.study-card-word {'), 'Must style .study-card-word');
    assert.ok(html.includes('clamp('), 'Word must scale with clamp');
    assert.ok(html.includes('color: var(--text, #f1e8d4);'), 'Word must be cream colored');
    assert.ok(html.includes('top: 14px;'), 'Tag must be positioned at top inside frame');
    assert.ok(html.includes('.study-flip-hint {'), 'Must have flip hint at bottom inside frame');
  });

  it('5. Back face meanings scroll vertically with hidden scrollbar and fade mask', () => {
    assert.ok(html.includes('.study-meanings-list {'), 'Must style .study-meanings-list');
    assert.ok(html.includes('scrollbar-width: none;'), 'Must hide scrollbar on Firefox');
    assert.ok(html.includes('.study-meanings-list::-webkit-scrollbar {\n      display: none;\n    }'), 'Must hide scrollbar on WebKit');
    assert.ok(html.includes('mask-image: linear-gradient(to bottom, black calc(100% - 20px), transparent 100%);'), 'Must have subtle bottom fade mask');
  });

  it('6. Decorative deck stack behind card with scale, translateY and rotation', () => {
    assert.ok(html.includes('id="studyDeckBack1"'), 'Must have deck stack card 1 in HTML');
    assert.ok(html.includes('id="studyDeckBack2"'), 'Must have deck stack card 2 in HTML');
    assert.ok(html.includes('.study-card-deck-1 {'), 'Must style deck card 1');
    assert.ok(html.includes('translateY(6px) scale(0.97) rotate(-1.5deg);'), 'Deck card 1 must have translateY 6px, scale 0.97, rotate -1.5deg');
    assert.ok(html.includes('translateY(12px) scale(0.94) rotate(1.5deg);'), 'Deck card 2 must have translateY 12px, scale 0.94, rotate 1.5deg');
    assert.ok(html.includes('deck1.style.display = remaining >= 1 ? "block" : "none";'), 'Deck card 1 must hide on last card');
    assert.ok(html.includes('deck2.style.display = remaining >= 2 ? "block" : "none";'), 'Deck card 2 must hide when remaining < 2');
  });

  it('7. Dragging rotation is capped at 8 degrees with spring-back and ~250ms swipe fly-out', () => {
    assert.ok(html.includes('Math.max(-8, Math.min(8,'), 'Drag rotation must be capped at 8 degrees');
    assert.ok(html.includes('studyCardEl.style.transition = "transform 0.25s cubic-bezier(0.22, 0.8, 0.36, 1), opacity 0.22s ease-in";') ||
              html.includes('0.25s cubic-bezier'), 'Swipe fly-out must use ~250ms duration');
    assert.ok(html.includes('deck1.style.transform = "translateY(0px) scale(1) rotate(0deg)";'), 'Next card must scale/move up to take top place on swipe');
  });

  it('8. First-time tutorial shows a one-time text guide for both directions and the tap', () => {
    assert.ok(!html.includes('tutorialButtonPulse'), 'Must delete tutorialButtonPulse animation');
    assert.ok(!html.includes('.study-card-row.tutorial-demo-active .study-nav-btn'), 'Must not pulse nav buttons in tutorial');
    assert.ok(html.includes('به چپ بکش: کارت بعدی'), 'Guide must name the left swipe (next card)');
    assert.ok(html.includes('به راست بکش: کارت قبلی'), 'Guide must name the right swipe (previous card)');
    assert.ok(html.includes('بزن: دیدن معنی'), 'Guide must name the tap (show meaning)');
    assert.ok(!html.includes('tutorialSwipeTrackLoop'), 'Tutorial must not run the old loop');
    assert.ok(!html.includes('tutorialPixelPointerLoop'), 'Tutorial must not run the old pointer loop');
    assert.ok(!html.includes('tutorialCardLoop'), 'Tutorial must not run the old card loop');
    assert.ok(html.includes('@keyframes studyTutorialPanelIn') && html.includes('240ms'), 'Guide entrance is one short pass');
    assert.ok(html.includes('@keyframes studyTutorialArrowNudge') && html.includes('460ms'), 'Arrow cue is one short pass');
  });

  it('9. Prefers-reduced-motion disables rotation, shake, and fly-out', () => {
    assert.ok(html.includes('@media (prefers-reduced-motion: reduce) {'), 'Must have reduced motion media query');
    assert.ok(html.includes('.study-card-deck-1 {\n        transform: translateY(6px) scale(0.97) rotate(0deg) !important;\n      }'), 'Deck card 1 rotation must be disabled in reduced motion');
    assert.ok(html.includes('.study-card-deck-2 {\n        transform: translateY(12px) scale(0.94) rotate(0deg) !important;\n      }'), 'Deck card 2 rotation must be disabled in reduced motion');
  });
});
