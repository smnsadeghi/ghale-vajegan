import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_DIR = path.resolve(__dirname, '..');

const AchievementsCatalog = (await import('../js/achievements.js')).default;

describe('Layer 2: Gameplay Event Wiring & Automatic Section Reward Unlocking', () => {
  it('1. Two-player quiz battle events unlock duel_starter, duel_victor, duel_chevalier & knight_chevalier with deduplication', () => {
    let state = {};

    // Completed battle 1 (loss, 60% accuracy) -> unlocks duel_starter only
    let res = AchievementsCatalog.trackDuelCompletion(state, {
      battleId: 'b1',
      won: false,
      accuracyPct: 60,
      correctCount: 6,
      totalQuestions: 10
    });
    state = res.nextState;
    assert.deepEqual(res.newlyUnlockedAchievements, ['duel_starter']);
    assert.deepEqual(res.newlyUnlockedKnights, []);

    // Duplicate battleId b1 must NOT double-count
    const dup = AchievementsCatalog.trackDuelCompletion(state, {
      battleId: 'b1',
      won: true,
      accuracyPct: 100
    });
    assert.equal(dup.progress.duelBattlesCompleted, 1);
    assert.equal(dup.progress.duelWins, 0);

    // Win 2 & Win 3 (<85% accuracy, only 2 consecutive wins before loss? Let's win b2 & b3 -> 2 consecutive)
    res = AchievementsCatalog.trackDuelCompletion(state, { battleId: 'b2', won: true, accuracyPct: 80 });
    state = res.nextState;
    res = AchievementsCatalog.trackDuelCompletion(state, { battleId: 'b3', won: true, accuracyPct: 80 });
    state = res.nextState;
    assert.equal(res.progress.duelWins, 2);
    assert.deepEqual(res.unlockedSectionKnights, []);

    // Win 4 with 90% accuracy (>85%) OR 3rd consecutive win -> unlocks duel_victor, duel_chevalier AND knight_chevalier!
    res = AchievementsCatalog.trackDuelCompletion(state, { battleId: 'b4', won: true, accuracyPct: 90 });
    assert.ok(res.newlyUnlockedAchievements.includes('duel_victor'));
    assert.ok(res.newlyUnlockedAchievements.includes('duel_chevalier'));
    assert.deepEqual(res.newlyUnlockedKnights, ['knight_chevalier']);
    assert.equal(res.unlockedKnights.includes('knight_chevalier'), true);
  });

  it('2. Consecutive correct quiz answers unlock streak milestones (8, 15, 30) and reset active streak on mistake', () => {
    let state = {};

    // 7 correct -> 0 streak unlocks
    for (let i = 0; i < 7; i++) {
      state = AchievementsCatalog.trackQuizAnswer(state, { isCorrect: true, responseTimeMs: 5000 }).nextState;
    }
    assert.equal(state.unlockedAchievements.length, 0);

    // 8th correct -> streak_volley
    let res = AchievementsCatalog.trackQuizAnswer(state, { isCorrect: true, responseTimeMs: 5000 });
    state = res.nextState;
    assert.ok(res.unlockedAchievements.includes('streak_volley'));

    // Mistake resets currentCorrectStreak to 0 while keeping maxCorrectStreak = 8
    res = AchievementsCatalog.trackQuizAnswer(state, { isCorrect: false, responseTimeMs: 2000 });
    state = res.nextState;
    assert.equal(res.progress.currentCorrectStreak, 0);
    assert.equal(res.progress.maxCorrectStreak, 8);
    assert.deepEqual(res.unlockedSectionKnights, []);

    // New streak of 30 -> unlocks streak_unstoppable (at 15), streak_flawless (at 30), and knight_flawless!
    for (let i = 0; i < 29; i++) {
      state = AchievementsCatalog.trackQuizAnswer(state, { isCorrect: true, responseTimeMs: 8000 }).nextState;
    }
    assert.ok(state.unlockedAchievements.includes('streak_unstoppable'));
    assert.equal(state.unlockedAchievements.includes('streak_flawless'), false);
    assert.deepEqual(AchievementsCatalog.getUnlockedSectionKnights(state.unlockedAchievements), []);

    res = AchievementsCatalog.trackQuizAnswer(state, { isCorrect: true, responseTimeMs: 8000 });
    assert.ok(res.newlyUnlockedAchievements.includes('streak_flawless'));
    assert.deepEqual(res.newlyUnlockedKnights, ['knight_flawless']);
  });

  it('3. Flashcards seen tracking unlocks fc_curious (25), fc_persistent (50), fc_explorer (100) and knight_scribe', () => {
    let state = {};
    let res = AchievementsCatalog.trackFlashcardSeen(state, 24);
    assert.deepEqual(res.unlockedAchievements, []);

    res = AchievementsCatalog.trackFlashcardSeen(res.nextState, 25);
    assert.deepEqual(res.newlyUnlockedAchievements, ['fc_curious']);
    assert.deepEqual(res.newlyUnlockedKnights, []);

    res = AchievementsCatalog.trackFlashcardSeen(res.nextState, 50);
    assert.deepEqual(res.newlyUnlockedAchievements, ['fc_persistent']);
    assert.deepEqual(res.newlyUnlockedKnights, []);

    // Deriving from seenCards map across stages also works cleanly
    const seenMap = {
      w1_s1: Array.from({ length: 60 }, (_, i) => `c${i}`),
      w2_s9: Array.from({ length: 40 }, (_, i) => `k${i}`)
    };
    res = AchievementsCatalog.trackFlashcardSeen(res.nextState, seenMap);
    assert.equal(res.progress.flashcardsSeenCount, 100);
    assert.deepEqual(res.newlyUnlockedAchievements, ['fc_explorer']);
    assert.deepEqual(res.newlyUnlockedKnights, ['knight_scribe']);
  });

  it('4. Speed & reflex triggers (<4s x5, <7s x10, fast+accurate round) unlock all speed milestones & knight_thunder', () => {
    let state = {};

    // 5 answers under 4s -> speed_sharp
    for (let i = 0; i < 5; i++) {
      state = AchievementsCatalog.trackQuizAnswer(state, { isCorrect: true, responseTimeMs: 2800 }).nextState;
    }
    assert.ok(state.unlockedAchievements.includes('speed_sharp'));
    assert.equal(state.unlockedAchievements.includes('speed_lightning'), false);

    // Slow answer >=7s breaks <7s streak, then 10 answers <7s (4.5s) -> unlocks speed_lightning!
    state = AchievementsCatalog.trackQuizAnswer(state, { isCorrect: true, responseTimeMs: 7500 }).nextState;
    for (let i = 0; i < 10; i++) {
      state = AchievementsCatalog.trackQuizAnswer(state, { isCorrect: true, responseTimeMs: 4500 }).nextState;
    }
    assert.ok(state.unlockedAchievements.includes('speed_lightning'));
    assert.equal(state.unlockedKnights.includes('knight_thunder'), false, 'Still needs speed_thunderbolt');

    // Complete round with fast avg (3.2s) & high accuracy (100%) -> unlocks speed_thunderbolt & knight_thunder!
    const res = AchievementsCatalog.trackRoundCompletion(state, {
      correctCount: 10,
      totalAnswers: 10,
      durationSec: 32
    });
    assert.deepEqual(res.newlyUnlockedAchievements, ['speed_thunderbolt']);
    assert.deepEqual(res.newlyUnlockedKnights, ['knight_thunder']);
  });

  it('5. Distinct calendar dates trigger consistency milestones (3, 7, 15) and unlock knight_immortal without duplicate day inflation', () => {
    let state = {};
    // Repeat same day multiple times -> stays at 1 distinct day
    state = AchievementsCatalog.trackActiveDay(state, '2026-12-01').nextState;
    state = AchievementsCatalog.trackActiveDay(state, '2026-12-01').nextState;
    assert.equal(state.stats.activeDaysCount, 1);

    for (let d = 2; d <= 14; d++) {
      const dateStr = `2026-12-${String(d).padStart(2, '0')}`;
      state = AchievementsCatalog.trackActiveDay(state, dateStr).nextState;
    }
    assert.ok(state.unlockedAchievements.includes('cons_companion'));
    assert.ok(state.unlockedAchievements.includes('cons_wayfarer'));
    assert.equal(state.unlockedAchievements.includes('cons_fellow'), false);
    assert.equal(state.unlockedKnights.includes('knight_immortal'), false);

    const day15 = AchievementsCatalog.trackActiveDay(state, '2026-12-15');
    assert.deepEqual(day15.newlyUnlockedAchievements, ['cons_fellow']);
    assert.deepEqual(day15.newlyUnlockedKnights, ['knight_immortal']);
  });

  it('6. Topic mastery (allusion & lit_history) increments per question tag/world and unlocks knight_twofaced & knight_ancient', () => {
    let state = {};

    // Answer 30 allusion items (tag کنایه / ایهام or world 2)
    for (let i = 0; i < 30; i++) {
      const tag = i % 2 === 0 ? 'کنایه' : 'ایهام';
      state = AchievementsCatalog.trackQuizAnswer(state, {
        isCorrect: true,
        responseTimeMs: 6000,
        item: { tag }
      }).nextState;
    }
    assert.ok(state.unlockedAchievements.includes('allusion_seeker'));
    assert.ok(state.unlockedAchievements.includes('allusion_decoder'));
    assert.ok(state.unlockedAchievements.includes('allusion_hunter'));
    assert.ok(state.unlockedKnights.includes('knight_twofaced'));
    assert.equal(state.unlockedKnights.includes('knight_ancient'), false);

    // Answer 30 literary history items (tag تاریخ ادبیات or world 3 fallback)
    for (let i = 0; i < 30; i++) {
      state = AchievementsCatalog.trackQuizAnswer(state, {
        isCorrect: true,
        responseTimeMs: 6000,
        item: i < 20 ? { tag: 'تاریخ ادبیات' } : {},
        stage: { world: 3 }
      }).nextState;
    }
    assert.ok(state.unlockedAchievements.includes('lithist_wayfarer'));
    assert.ok(state.unlockedAchievements.includes('lithist_narrator'));
    assert.ok(state.unlockedAchievements.includes('lithist_chronicler'));
    assert.ok(state.unlockedKnights.includes('knight_ancient'));
  });

  it('7. Gameplay triggers are wired cleanly into index.html across flashcards, quiz answers, rounds, active days, and 2-player duels', () => {
    const html = fs.readFileSync(path.join(PROJECT_DIR, 'index.html'), 'utf8');
    assert.ok(html.includes('function updateStudentCatalogProgress('), 'index.html must define updateStudentCatalogProgress');
    assert.ok(html.includes('function syncDuelAchievementsForBattle('), 'index.html must define syncDuelAchievementsForBattle');
    assert.ok(html.includes('cat.trackActiveDay(u)'), 'index.html must track active days');
    assert.ok(html.includes('cat.trackFlashcardSeen('), 'index.html must track seen flashcards');
    assert.ok(html.includes('cat.trackQuizAnswer('), 'index.html must track quiz answers for streak, speed, and topic');
    assert.ok(html.includes('cat.trackRoundCompletion('), 'index.html must track round completion for speed_thunderbolt');
    assert.ok(html.includes('cat.trackDuelCompletion('), 'index.html must track 2-player quiz battle completions');
  });
});
