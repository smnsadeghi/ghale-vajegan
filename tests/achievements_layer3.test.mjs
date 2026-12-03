import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_DIR = path.resolve(__dirname, '..');

const AchievementsCatalog = (await import('../js/achievements.js')).default;

function createMockStorage() {
  const map = new Map();
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(String(k), String(v)); },
    removeItem(k) { map.delete(k); },
    keys() { return Array.from(map.keys()); }
  };
}

describe('Layer 3: Persistence, Account Isolation, Reconciliation & Cloud Sync Merge', () => {
  it('1. Isolates achievement progress, unlocked achievements, unlocked knights, and knightId per account in localStorage', () => {
    const storage = createMockStorage();

    // Account A earns 100 flashcards -> unlocks flashcards section + knight_scribe and selects knight_scribe
    let accA = {
      code: '09111111111',
      name: 'دانش‌آموز الف',
      knightId: 'knight_scribe',
      seenCards: { 'w1-s1': ['c1', 'c2'] },
      stats: {
        achievementProgress: { flashcardsSeenCount: 100 }
      }
    };
    const savedA = AchievementsCatalog.saveAccountCatalogToStorage(accA, storage);
    assert.ok(savedA);
    assert.equal(savedA.knightId, 'knight_scribe');
    assert.ok(savedA.unlockedKnights.includes('knight_scribe'));
    assert.ok(savedA.unlockedAchievements.includes('fc_explorer'));

    // Account B is a fresh account -> only starter knights, default knight_squire, zero bleed from Account A
    const accB = {
      code: '09222222222',
      name: 'دانش‌آموز ب',
      knightId: 'knight_paladin'
    };
    const savedB = AchievementsCatalog.saveAccountCatalogToStorage(accB, storage);
    assert.equal(savedB.knightId, 'knight_paladin');
    assert.deepEqual(savedB.unlockedAchievements, []);
    assert.equal(savedB.unlockedKnights.includes('knight_scribe'), false);
    assert.deepEqual(savedB.unlockedKnights, AchievementsCatalog.getStandardKnightIds());

    // Reload both independently
    const loadedA = AchievementsCatalog.loadAccountCatalogFromStorage('09111111111', storage);
    const loadedB = AchievementsCatalog.loadAccountCatalogFromStorage('09222222222', storage);
    assert.equal(loadedA.knightId, 'knight_scribe');
    assert.equal(loadedA.stats.achievementProgress.flashcardsSeenCount, 100);
    assert.equal(loadedB.knightId, 'knight_paladin');
    assert.equal(loadedB.stats.achievementProgress.flashcardsSeenCount, 0);

    // Tampered storage entry with mismatched account code is rejected cleanly
    storage.setItem(
      AchievementsCatalog.getAccountStorageKey('09222222222'),
      JSON.stringify({ code: '09111111111', knightId: 'knight_scribe', unlockedAchievements: ['fc_explorer'] })
    );
    assert.equal(AchievementsCatalog.loadAccountCatalogFromStorage('09222222222', storage), null);

    // Clearing Account A does not erase a valid Account B entry
    AchievementsCatalog.saveAccountCatalogToStorage(accB, storage);
    AchievementsCatalog.clearAccountCatalogFromStorage('09111111111', storage);
    assert.equal(AchievementsCatalog.loadAccountCatalogFromStorage('09111111111', storage), null);
    assert.equal(AchievementsCatalog.loadAccountCatalogFromStorage('09222222222', storage).knightId, 'knight_paladin');
  });

  it('2. Reconciles starter vs section-reward knights strictly and falls back invalid/locked knightId to knight_squire', () => {
    // Premature reward knight in input (only 1 duel milestone unlocked, NOT 3/3) MUST be stripped
    const tampered = AchievementsCatalog.reconcileStudentCatalogState({
      code: '09120000001',
      knightId: 'knight_chevalier',
      unlockedAchievements: ['duel_starter'],
      unlockedKnights: ['knight_chevalier', 'knight_ancient', 'unknown_knight'],
      stats: {
        achievementProgress: { duelBattlesCompleted: 1, duelWins: 0 }
      }
    });

    assert.equal(tampered.knightId, 'knight_squire');
    assert.equal(tampered.stats.knightId, 'knight_squire');
    for (const starterId of AchievementsCatalog.getStandardKnightIds()) {
      assert.ok(tampered.unlockedKnights.includes(starterId), `Missing starter knight ${starterId}`);
    }
    assert.equal(tampered.unlockedKnights.includes('knight_chevalier'), false);
    assert.equal(tampered.unlockedKnights.includes('knight_ancient'), false);
    assert.equal(tampered.unlockedKnights.includes('unknown_knight'), false);

    // Unknown knightId also falls back cleanly; unlocked starter & earned reward knights are preserved
    assert.equal(
      AchievementsCatalog.resolveValidKnightId('missing_id', ['duel_starter']),
      'knight_squire'
    );
    assert.equal(
      AchievementsCatalog.resolveValidKnightId('knight_sage', []),
      'knight_sage'
    );

    const unlockedChevalier = AchievementsCatalog.reconcileStudentCatalogState({
      code: '09120000001',
      knightId: 'knight_chevalier',
      stats: {
        achievementProgress: {
          duelBattlesCompleted: 3,
          duelWins: 3,
          duelBestAccuracyPct: 90,
          duelBestWinStreak: 3
        }
      }
    });
    assert.ok(unlockedChevalier.unlockedKnights.includes('knight_chevalier'));
    assert.equal(unlockedChevalier.knightId, 'knight_chevalier');
  });

  it('3. Merges local and cloud student records monotonically without losing higher milestones or progress on stale sync', () => {
    const localStudent = {
      code: '09133333333',
      name: 'آرش',
      xp: 640,
      knightId: 'knight_warden',
      completedStages: ['w1-s1', 'w1-s2', 'w2-s1'],
      seenCards: { 'w1-s1': ['c1', 'c2', 'c3'] },
      unlockedAchievements: ['streak_volley', 'streak_unstoppable'],
      stats: {
        grade: '10',
        totalAttempts: 12,
        flawlessClears: 3,
        achievementProgress: {
          duelBattlesCompleted: 2,
          duelWins: 1,
          processedDuelBattleIds: ['b1', 'b2'],
          maxCorrectStreak: 18,
          currentCorrectStreak: 4,
          flashcardsSeenCount: 55,
          completedRoundAvgTimeSec: 3.4,
          completedRoundAccuracyPct: 95,
          fastHighAccuracyRoundCompleted: true,
          activeDays: ['2026-11-28', '2026-11-30'],
          activeDaysCount: 2,
          allusionCorrectCount: 24,
          litHistoryCorrectCount: 9
        }
      }
    };

    // Stale remote cloud record missing local streak/flashcards/allusion, BUT having an earlier remote duel win + older day
    const staleRemoteStudent = {
      code: '09133333333',
      name: 'آرش',
      xp: 410,
      knightId: 'knight_squire',
      completedStages: ['w1-s1'],
      seenCards: { 'w1-s1': ['c1', 'c4'], 'w1-s2': ['c9'] },
      unlockedAchievements: ['duel_starter', 'cons_companion'],
      stats: {
        grade: '10',
        totalAttempts: 15,
        flawlessClears: 1,
        achievementProgress: {
          duelBattlesCompleted: 3,
          duelWins: 3,
          duelBestAccuracyPct: 92,
          duelBestWinStreak: 3,
          processedDuelBattleIds: ['b2', 'b3'],
          maxCorrectStreak: 7,
          flashcardsSeenCount: 20,
          completedRoundAvgTimeSec: 4.8,
          completedRoundAccuracyPct: 85,
          fastHighAccuracyRoundCompleted: false,
          activeDays: ['2026-11-27', '2026-11-29', '2026-11-30'],
          activeDaysCount: 3,
          allusionCorrectCount: 5,
          litHistoryCorrectCount: 16
        }
      }
    };

    const merged = AchievementsCatalog.mergeStudentCatalogData(localStudent, staleRemoteStudent);

    assert.equal(merged.xp, 640);
    assert.deepEqual(new Set(merged.completedStages), new Set(['w1-s1', 'w1-s2', 'w2-s1']));
    assert.deepEqual(new Set(merged.seenCards['w1-s1']), new Set(['c1', 'c2', 'c3', 'c4']));
    assert.deepEqual(merged.seenCards['w1-s2'], ['c9']);
    assert.equal(merged.stats.totalAttempts, 15);
    assert.equal(merged.stats.flawlessClears, 3);

    const p = merged.stats.achievementProgress;
    assert.equal(p.maxCorrectStreak, 18);
    assert.equal(p.flashcardsSeenCount, 55);
    assert.equal(p.duelBattlesCompleted, 3);
    assert.equal(p.duelWins, 3);
    assert.equal(p.duelBestAccuracyPct, 92);
    assert.equal(p.completedRoundAvgTimeSec, 3.4);
    assert.equal(p.fastHighAccuracyRoundCompleted, true);
    assert.deepEqual(p.activeDays, ['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30']);
    assert.equal(p.activeDaysCount, 4);
    assert.equal(p.allusionCorrectCount, 24);
    assert.equal(p.litHistoryCorrectCount, 16);
    assert.deepEqual(new Set(p.processedDuelBattleIds), new Set(['b1', 'b2', 'b3']));

    // Union + re-evaluation unlocks BOTH local & remote milestones AND earns knight_chevalier!
    assert.ok(merged.unlockedAchievements.includes('streak_unstoppable'));
    assert.ok(merged.unlockedAchievements.includes('fc_persistent'));
    assert.ok(merged.unlockedAchievements.includes('duel_chevalier'));
    assert.ok(merged.unlockedKnights.includes('knight_chevalier'));

    // Valid customized local knightId is preserved over remote default knight_squire
    assert.equal(merged.knightId, 'knight_warden');
  });

  it('4. Refuses to bleed progress across different account codes during mergeStudentCatalogData', () => {
    const accountA = {
      code: '09111111111',
      xp: 900,
      knightId: 'knight_flawless',
      unlockedAchievements: ['streak_volley', 'streak_unstoppable', 'streak_flawless'],
      stats: { achievementProgress: { maxCorrectStreak: 35 } }
    };
    const accountB = {
      code: '09222222222',
      xp: 50,
      knightId: 'knight_chevalier', // Locked for B -> must fall back to knight_squire
      unlockedAchievements: [],
      stats: { achievementProgress: { maxCorrectStreak: 2 } }
    };

    const merged = AchievementsCatalog.mergeStudentCatalogData(accountA, accountB);
    assert.equal(merged.code, '09222222222');
    assert.equal(merged.xp, 50);
    assert.equal(merged.stats.achievementProgress.maxCorrectStreak, 2);
    assert.deepEqual(merged.unlockedAchievements, []);
    assert.equal(merged.knightId, 'knight_squire');
    assert.equal(merged.unlockedKnights.includes('knight_flawless'), false);
  });

  it('5. index.html persistence, cloud mapping, and sync helpers wire Layer 3 reconciliation and isolation cleanly', () => {
    const html = fs.readFileSync(path.join(PROJECT_DIR, 'index.html'), 'utf8');
    const sw = fs.readFileSync(path.join(PROJECT_DIR, 'sw.js'), 'utf8');

    assert.ok(html.includes('function reconcileStudentInPlace('), 'Missing reconcileStudentInPlace helper');
    assert.ok(html.includes('function mergeStudentRecords('), 'Missing mergeStudentRecords helper');
    assert.ok(html.includes('AchievementsCatalog.saveAccountCatalogToStorage('), 'saveLocal must persist per-account snapshot');
    assert.ok(html.includes('AchievementsCatalog.loadAccountCatalogFromStorage('), 'Hydration/cloud pull must load per-account snapshot');
    assert.ok(html.includes('AchievementsCatalog.reconcileStudentCatalogState(mapped)'), 'mapStudentRow must reconcile mapped student');
    assert.ok(html.includes('stats.knightId = student.knightId'), 'syncStudentToCloud must persist knightId in stats');
    assert.ok(html.includes('stats.achievementProgress ='), 'syncStudentToCloud must persist achievementProgress in stats');
    assert.ok(html.includes('nextStudents[code] = mergeStudentRecords('), 'fetchAllStudentsFromCloud must merge per-account cleanly');
    assert.ok(html.includes('register_student'), 'Registration RPC must remain intact');
    assert.ok(html.includes('syncDuelAchievementsForBattle'), 'Duel achievements sync must remain intact');
    assert.ok(sw.includes("'shovalie-vajeha-v6.0.5'"), 'sw.js CACHE_NAME should be bumped to v6.0.5');
  });
});
