import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_DIR = path.resolve(__dirname, '..');

const AchievementsCatalog = (await import('../js/achievements.js')).default;

describe('Layer 1: 7-Section Achievement Catalog (21), Knight Roster (6+7) & Unlock Rule', () => {
  const expectedSections = [
    { id: 'duel', knightName: 'شهسوار', ids: ['duel_starter', 'duel_victor', 'duel_chevalier'], titles: ['آغازگر', 'پیروز', 'شهسوار'] },
    { id: 'streak', knightName: 'بینقص', ids: ['streak_volley', 'streak_unstoppable', 'streak_flawless'], titles: ['رگبار', 'توقفناپذیر', 'بیخطا'] },
    { id: 'flashcards', knightName: 'کتیبهدار', ids: ['fc_curious', 'fc_persistent', 'fc_explorer'], titles: ['کنجکاو', 'پیگیر', 'کاوشگر'] },
    { id: 'speed', knightName: 'آذرخش', ids: ['speed_sharp', 'speed_lightning', 'speed_thunderbolt'], titles: ['تیز', 'برقآسا', 'آذرخش'] },
    { id: 'consistency', knightName: 'جاودان', ids: ['cons_companion', 'cons_wayfarer', 'cons_fellow'], titles: ['همسفر', 'هممسیر', 'همنورد'] },
    { id: 'allusion', knightName: 'دوچهره', ids: ['allusion_seeker', 'allusion_decoder', 'allusion_hunter'], titles: ['جوینده', 'رمزگشا', 'شکارچی'] },
    { id: 'lit_history', knightName: 'باستانی', ids: ['lithist_wayfarer', 'lithist_narrator', 'lithist_chronicler'], titles: ['رهسپار', 'راوی', 'مورخ'] }
  ];

  it('1. Defines exactly 7 sections and 21 achievements (3 milestones each) with exact IDs and Persian titles', () => {
    assert.equal(AchievementsCatalog.ACHIEVEMENT_SECTIONS.length, 7);
    assert.equal(AchievementsCatalog.ACHIEVEMENTS_CATALOG.length, 21);

    const uniqueAchIds = new Set(AchievementsCatalog.ACHIEVEMENTS_CATALOG.map(a => a.id));
    assert.equal(uniqueAchIds.size, 21, 'All 21 achievement IDs must be unique');

    expectedSections.forEach(exp => {
      const sec = AchievementsCatalog.getSectionById(exp.id);
      assert.ok(sec, `Missing section ${exp.id}`);
      assert.equal(sec.rewardKnightName, exp.knightName);
      assert.deepEqual(Array.from(sec.achievementIds), exp.ids);

      const sectionAchs = AchievementsCatalog.ACHIEVEMENTS_CATALOG.filter(a => a.sectionId === exp.id);
      assert.equal(sectionAchs.length, 3);
      assert.deepEqual(sectionAchs.map(a => a.id), exp.ids);
      assert.deepEqual(sectionAchs.map(a => a.title), exp.titles);
    });
  });

  it('2. Defines 6 standard/starter knights (unlocked by default) and 7 section reward knights (locked by default)', () => {
    assert.equal(AchievementsCatalog.STANDARD_KNIGHTS.length, 6);
    assert.equal(AchievementsCatalog.REWARD_KNIGHTS.length, 7);
    assert.equal(AchievementsCatalog.KNIGHT_ROSTER.length, 13);

    const knightIds = new Set(AchievementsCatalog.KNIGHT_ROSTER.map(k => k.id));
    assert.equal(knightIds.size, 13);

    AchievementsCatalog.STANDARD_KNIGHTS.forEach(k => {
      assert.equal(k.unlockType, 'standard');
      assert.equal(k.unlockedByDefault, true);
      assert.equal(AchievementsCatalog.isKnightUnlocked(k.id, []), true);
    });

    AchievementsCatalog.REWARD_KNIGHTS.forEach(k => {
      assert.equal(k.unlockType, 'section_completion');
      assert.equal(k.unlockedByDefault, false);
      assert.ok(k.sectionId, 'Reward knight must reference a sectionId');
      assert.equal(AchievementsCatalog.isKnightUnlocked(k.id, []), false);
    });
  });

  it('3. Partial completion (1/3 or 2/3) keeps section reward knight locked', () => {
    const partialRes = AchievementsCatalog.evaluateAchievementsAndKnights(
      { unlockedAchievements: [] },
      {
        duelBattlesCompleted: 1,
        duelWins: 3, // unlocks 2/3 in duel (`duel_starter`, `duel_victor`), missing `duel_chevalier`
        maxCorrectStreak: 15, // unlocks 2/3 in streak (`streak_volley`, `streak_unstoppable`), missing 30
        flashcardsSeenCount: 50, // unlocks 2/3 in flashcards (`fc_curious`, `fc_persistent`), missing 100
        fastStreakUnder4s: 5, // unlocks 1/3 in speed
        activeDaysCount: 7, // unlocks 2/3 in consistency
        allusionCorrectCount: 15, // unlocks 2/3 in allusion
        litHistoryCorrectCount: 15 // unlocks 2/3 in lit_history
      }
    );

    assert.equal(partialRes.newlyUnlockedAchievements.length, 13);
    assert.deepEqual(partialRes.unlockedSectionKnights, []);
    assert.deepEqual(partialRes.newlyUnlockedKnights, []);
    assert.equal(partialRes.unlockedKnights.length, 6, 'Only the 6 standard knights are unlocked');

    AchievementsCatalog.REWARD_KNIGHTS.forEach(k => {
      assert.equal(AchievementsCatalog.isKnightUnlocked(k.id, partialRes.unlockedAchievements), false);
    });
  });

  it('4. Completing all 3 milestones in each section unlocks that section reward knight only', () => {
    const scenarios = [
      { sectionId: 'duel', progress: { duelBattlesCompleted: 1, duelWins: 3, duelBestAccuracyPct: 90 } },
      { sectionId: 'streak', progress: { maxCorrectStreak: 30 } },
      { sectionId: 'flashcards', progress: { flashcardsSeenCount: 100 } },
      { sectionId: 'speed', progress: { fastStreakUnder4s: 5, fastStreakUnder7s: 10, completedRoundAvgTimeSec: 3.5, completedRoundAccuracyPct: 95 } },
      { sectionId: 'consistency', progress: { activeDaysCount: 15 } },
      { sectionId: 'allusion', progress: { allusionCorrectCount: 30 } },
      { sectionId: 'lit_history', progress: { litHistoryCorrectCount: 30 } }
    ];

    scenarios.forEach(({ sectionId, progress }) => {
      const sec = AchievementsCatalog.getSectionById(sectionId);
      const res = AchievementsCatalog.evaluateAchievementsAndKnights({}, progress);

      sec.achievementIds.forEach(id => {
        assert.ok(res.unlockedAchievements.includes(id), `Expected ${id} to unlock`);
      });
      assert.deepEqual(res.unlockedSectionKnights, [sec.rewardKnightId]);
      assert.deepEqual(res.newlyUnlockedKnights, [sec.rewardKnightId]);
      assert.equal(res.unlockedKnights.length, 7, '6 standard + 1 section reward knight unlocked');
      assert.equal(AchievementsCatalog.isSectionCompleted(sectionId, res.unlockedAchievements), true);
    });
  });

  it('5. Duel chevalier unlocks either via >85% accuracy OR >=3 consecutive wins (85% strict boundary)', () => {
    const exact85 = AchievementsCatalog.evaluateAchievementsAndKnights({}, {
      duelBattlesCompleted: 3,
      duelWins: 3,
      duelBestAccuracyPct: 85,
      duelBestWinStreak: 2
    });
    assert.equal(exact85.unlockedAchievements.includes('duel_chevalier'), false, 'Exactly 85% accuracy must NOT unlock duel_chevalier (>85% required)');
    assert.deepEqual(exact85.unlockedSectionKnights, []);

    const streak3 = AchievementsCatalog.evaluateAchievementsAndKnights({}, {
      duelBattlesCompleted: 3,
      duelWins: 3,
      duelBestAccuracyPct: 75,
      duelBestWinStreak: 3
    });
    assert.equal(streak3.unlockedAchievements.includes('duel_chevalier'), true, '3 consecutive wins unlocks duel_chevalier');
    assert.deepEqual(streak3.unlockedSectionKnights, ['knight_chevalier']);
  });

  it('6. Evaluator is strictly pure (no input mutation, idempotent repeated calls)', () => {
    const state = {
      unlockedAchievements: ['duel_starter'],
      unlockedKnights: ['knight_squire'],
      stats: { duelBattlesCompleted: 1 }
    };
    const progress = { duelBattlesCompleted: 3, duelWins: 3, duelBestAccuracyPct: 92 };
    const stateSnap = JSON.stringify(state);
    const progSnap = JSON.stringify(progress);

    const first = AchievementsCatalog.evaluateAchievementsAndKnights(state, progress);
    assert.equal(JSON.stringify(state), stateSnap, 'Input state must not be mutated');
    assert.equal(JSON.stringify(progress), progSnap, 'Input progress must not be mutated');
    assert.deepEqual(first.newlyUnlockedAchievements, ['duel_victor', 'duel_chevalier']);
    assert.deepEqual(first.newlyUnlockedKnights, ['knight_chevalier']);

    // Second pass with updated state yields empty deltas (idempotent)
    const nextState = {
      unlockedAchievements: first.unlockedAchievements,
      unlockedKnights: first.unlockedKnights
    };
    const second = AchievementsCatalog.evaluateAchievementsAndKnights(nextState, progress);
    assert.deepEqual(second.newlyUnlockedAchievements, []);
    assert.deepEqual(second.newlyUnlockedKnights, []);
  });

  it('7. Wired cleanly into index.html and sw.js precache', () => {
    const html = fs.readFileSync(path.join(PROJECT_DIR, 'index.html'), 'utf8');
    const sw = fs.readFileSync(path.join(PROJECT_DIR, 'sw.js'), 'utf8');
    assert.ok(html.includes('./js/achievements.js'), 'index.html must load ./js/achievements.js');
    assert.ok(sw.includes('./js/achievements.js'), 'sw.js must precache ./js/achievements.js');
  });
});
