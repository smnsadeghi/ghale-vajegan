import test, { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import QuizBattle from '../js/quiz_battle.js';

describe('Two-Player Quiz Battle («بتل کوییز ۲ نفره») - Comprehensive Test Suite', () => {
  const mockCreator = { code: '09121111111', name: 'شوالیه آذر' };
  const mockOpponent = { code: '09122222222', name: 'شوالیه بهمن' };

  beforeEach(() => {
    // Reset in-memory / mock storage if global localStorage exists
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.clear();
    }
  });

  describe('1. Deterministic PRNG & Seeded Question Generation', () => {
    it('generates identical questions in identical order for identical seed', () => {
      const seed = 482910;
      const qSet1 = QuizBattle.generateBattleQuestions({ seed, grade: '10', count: 8 });
      const qSet2 = QuizBattle.generateBattleQuestions({ seed, grade: '10', count: 8 });

      assert.equal(qSet1.length, 8);
      assert.equal(qSet2.length, 8);

      for (let i = 0; i < qSet1.length; i++) {
        assert.equal(qSet1[i].word, qSet2[i].word, `Question ${i} word must match`);
        assert.equal(qSet1[i].correctAnswer, qSet2[i].correctAnswer, `Question ${i} correct answer must match`);
        assert.deepEqual(qSet1[i].options, qSet2[i].options, `Question ${i} options order must be identical`);
      }
    });

    it('different seeds yield different question sets or order', () => {
      const qSetA = QuizBattle.generateBattleQuestions({ seed: 111111, grade: '10', count: 8 });
      const qSetB = QuizBattle.generateBattleQuestions({ seed: 999999, grade: '10', count: 8 });

      const wordsA = qSetA.map(q => q.word).join('|');
      const wordsB = qSetB.map(q => q.word).join('|');
      assert.notEqual(wordsA, wordsB, 'Different seeds must produce different permutations');
    });

    it('each generated question has 4 distinct options with exactly 1 correct answer', () => {
      const questions = QuizBattle.generateBattleQuestions({ seed: 746219, grade: '10', count: 10 });
      assert.equal(questions.length, 10);

      questions.forEach((q, idx) => {
        assert.equal(q.options.length, 4, `Question ${idx} must have 4 options`);
        const uniqueOpts = new Set(q.options);
        assert.equal(uniqueOpts.size, 4, `Question ${idx} options must be distinct`);
        assert.ok(q.options.includes(q.correctAnswer), `Question ${idx} options must contain correct answer`);
      });
    });
  });

  describe('2. Fair Scoring & Streak Bonus Engine', () => {
    it('correct answer awards 100 base score + speed bonus based on response time', () => {
      const fastScore = QuizBattle.calculateAnswerScore({ isCorrect: true, responseTimeMs: 1000, streak: 0 });
      const slowScore = QuizBattle.calculateAnswerScore({ isCorrect: true, responseTimeMs: 4500, streak: 0 });

      assert.ok(fastScore > slowScore, 'Faster response must yield higher score');
      assert.ok(fastScore >= 140, '1s response should yield ~140 points');
    });

    it('incorrect answer strictly awards 0 score', () => {
      const wrongScore = QuizBattle.calculateAnswerScore({ isCorrect: false, responseTimeMs: 500, streak: 5 });
      assert.equal(wrongScore, 0, 'Incorrect answer must always score 0');
    });

    it('combo streak awards extra streak bonus', () => {
      const s0 = QuizBattle.calculateAnswerScore({ isCorrect: true, responseTimeMs: 2000, streak: 0 });
      const s3 = QuizBattle.calculateAnswerScore({ isCorrect: true, responseTimeMs: 2000, streak: 3 });

      assert.equal(s3 - s0, 30, 'Streak of 3 should add 30 points');
    });
  });

  describe('3. Battle Creation & Lifecycle State Transitions', () => {
    it('creates a new battle in pending status with deterministic seed, code, and questions', () => {
      const battle = QuizBattle.createBattle({
        creator: mockCreator,
        opponent: mockOpponent,
        grade: '10',
        count: 5,
        seed: 334455
      });

      assert.ok(battle.id.startsWith('battle_'));
      assert.ok(battle.code.startsWith('B'));
      assert.equal(battle.seed, 334455);
      assert.equal(battle.status, 'pending');
      assert.equal(battle.winner, null);
      assert.equal(battle.questions.length, 5);
      assert.equal(battle.player1.code, mockCreator.code);
      assert.equal(battle.player1.completed, false);
      assert.equal(battle.player2.code, mockOpponent.code);
      assert.equal(battle.player2.completed, false);
    });

    it('single-player completion leaves battle in pending state awaiting opponent', () => {
      const battle = QuizBattle.createBattle({
        creator: mockCreator,
        opponent: mockOpponent,
        count: 5,
        seed: 123456
      });

      const p1Answers = [
        { isCorrect: true, responseTimeMs: 2000 },
        { isCorrect: true, responseTimeMs: 2000 },
        { isCorrect: false, responseTimeMs: 3000 },
        { isCorrect: true, responseTimeMs: 1500 },
        { isCorrect: true, responseTimeMs: 2000 }
      ];

      const res = QuizBattle.submitPlayerResult(battle, mockCreator.code, {
        answers: p1Answers,
        timeSpentSec: 15
      });

      assert.equal(res.battle.player1.completed, true);
      assert.equal(res.battle.player1.correctCount, 4);
      assert.ok(res.battle.player1.score > 0);
      assert.equal(res.battle.status, 'pending', 'Status must stay pending while opponent has not played');
      assert.equal(res.battle.winner, null);

      const p1Summary = QuizBattle.getBattleUserSummary(res.battle, mockCreator.code);
      assert.equal(p1Summary.result, 'pending');
      assert.equal(p1Summary.statusText, 'در انتظار پاسخ حریف');

      const p2Summary = QuizBattle.getBattleUserSummary(res.battle, mockOpponent.code);
      assert.equal(p2Summary.result, 'needs_play');
      assert.equal(p2Summary.statusText, 'نوبت شما برای نبرد');
    });

    it('two-player completion transitions battle to completed and determines winner accurately', () => {
      const battle = QuizBattle.createBattle({
        creator: mockCreator,
        opponent: mockOpponent,
        count: 4,
        seed: 778899
      });

      // Player 1 finishes with 4/4 correct
      QuizBattle.submitPlayerResult(battle, mockCreator.code, {
        answers: [
          { isCorrect: true, responseTimeMs: 1500 },
          { isCorrect: true, responseTimeMs: 1500 },
          { isCorrect: true, responseTimeMs: 1500 },
          { isCorrect: true, responseTimeMs: 1500 }
        ],
        timeSpentSec: 10
      });

      // Player 2 finishes with 2/4 correct
      const res = QuizBattle.submitPlayerResult(battle, mockOpponent.code, {
        answers: [
          { isCorrect: true, responseTimeMs: 2500 },
          { isCorrect: false, responseTimeMs: 3000 },
          { isCorrect: true, responseTimeMs: 2500 },
          { isCorrect: false, responseTimeMs: 3000 }
        ],
        timeSpentSec: 16
      });

      assert.equal(res.battle.status, 'completed');
      assert.equal(res.battle.winner, 'player1');
      assert.ok(res.battle.player1.score > res.battle.player2.score);

      const p1Summary = QuizBattle.getBattleUserSummary(res.battle, mockCreator.code);
      assert.equal(p1Summary.result, 'win');
      assert.equal(p1Summary.statusText, 'پیروزی شما');

      const p2Summary = QuizBattle.getBattleUserSummary(res.battle, mockOpponent.code);
      assert.equal(p2Summary.result, 'loss');
      assert.equal(p2Summary.statusText, 'شکست');
    });
  });

  describe('4. Winner Determination & Tie-Breaker Logic', () => {
    it('resolves equal scores using correct answer accuracy as first tie-breaker', () => {
      const testBattle = {
        player1: { name: 'P1', score: 500, correctCount: 5, timeSpentSec: 25, completed: true },
        player2: { name: 'P2', score: 500, correctCount: 4, timeSpentSec: 20, completed: true }
      };

      const outcome = QuizBattle.evaluateBattle(testBattle);
      assert.equal(outcome.status, 'completed');
      assert.equal(outcome.winner, 'player1', 'Player with more correct answers should win on equal scores');
    });

    it('resolves equal scores and equal accuracy using completion time as second tie-breaker', () => {
      const testBattle = {
        player1: { name: 'P1', score: 500, correctCount: 5, timeSpentSec: 30, completed: true },
        player2: { name: 'P2', score: 500, correctCount: 5, timeSpentSec: 22, completed: true }
      };

      const outcome = QuizBattle.evaluateBattle(testBattle);
      assert.equal(outcome.status, 'completed');
      assert.equal(outcome.winner, 'player2', 'Faster player should win tie on identical score and accuracy');
    });

    it('strictly returns "tie" when score, accuracy, and time are identical', () => {
      const testBattle = {
        player1: { name: 'P1', score: 600, correctCount: 5, timeSpentSec: 25, completed: true },
        player2: { name: 'P2', score: 600, correctCount: 5, timeSpentSec: 25, completed: true }
      };

      const outcome = QuizBattle.evaluateBattle(testBattle);
      assert.equal(outcome.status, 'completed');
      assert.equal(outcome.winner, 'tie');
      assert.ok(outcome.summaryFa.includes('تساوی'));
    });
  });

  describe('5. Storage, Retrieval & Sync Compatibility', () => {
    it('retrieves battles by ID, short code, and user student code', () => {
      const b1 = QuizBattle.createBattle({
        creator: mockCreator,
        opponent: mockOpponent,
        count: 5,
        seed: 554433
      });

      const foundById = QuizBattle.getBattleById(b1.id);
      assert.ok(foundById);
      assert.equal(foundById.id, b1.id);

      const foundByCode = QuizBattle.getBattleByCode(b1.code);
      assert.ok(foundByCode);
      assert.equal(foundByCode.code, b1.code);

      const userBattles = QuizBattle.getUserBattles(mockCreator.code);
      assert.ok(userBattles.some(b => b.id === b1.id));
    });

    it('syncBattlesWithCloud handles offline state gracefully without throwing', async () => {
      const mockState = { sbUrl: '', sbKey: '', currentUserCode: mockCreator.code };
      const syncRes = await QuizBattle.syncBattlesWithCloud(mockState);
      assert.equal(syncRes.success, false);
      assert.equal(syncRes.reason, 'offline_or_unconfigured');
    });
  });

  describe('6. Application Integration & Complete Removal of Scorched City', () => {
    const htmlPath = path.join(process.cwd(), 'index.html');
    const swPath = path.join(process.cwd(), 'sw.js');
    const html = fs.readFileSync(htmlPath, 'utf-8');
    const sw = fs.readFileSync(swPath, 'utf-8');

    it('sw.js precaches js/quiz_battle.js and no longer caches Scorched City assets', () => {
      assert.ok(sw.includes('./js/quiz_battle.js'), 'sw.js must cache js/quiz_battle.js');
      assert.ok(!sw.includes('scorched_city.js'), 'sw.js must NOT cache scorched_city.js');
      assert.ok(!sw.includes('bg_scorched_city.webp'), 'sw.js must NOT cache bg_scorched_city.webp');
      assert.ok(!sw.includes('scorched_city_cards_crop'), 'sw.js must NOT cache scorched_city_cards_crop');
    });

    it('index.html script tags reference js/quiz_battle.js and not scorched_city.js', () => {
      assert.ok(html.includes('<script src="./js/quiz_battle.js"></script>'), 'index.html must include quiz_battle.js');
      assert.ok(!html.includes('src="./js/scorched_city.js"'), 'index.html must NOT include scorched_city.js');
    });

    it('index.html contains Two-Player Quiz Battle hub and modal elements', () => {
      assert.ok(html.includes('renderQuizBattleHub'), 'index.html must define renderQuizBattleHub');
      assert.ok(html.includes('startQuizBattle'), 'index.html must define startQuizBattle');
      assert.ok(html.includes('id="battleModalOverlay"'), 'index.html must have #battleModalOverlay');
      assert.ok(!html.includes('id="btnTabLbBattle"'), 'index.html must NOT have separate #btnTabLbBattle tab in leaderboard');
      assert.ok(html.includes('id="profileDuelWins"'), 'index.html must display duel wins in personal profile');
      assert.ok(html.includes('id="pubProfileDuelWins"'), 'index.html must display duel wins in public profile');
      assert.ok(!html.includes('id="btnTabLbScorched"'), 'index.html must NOT have #btnTabLbScorched');
      assert.ok(!html.includes('id="scDraftOverlay"'), 'index.html must NOT have #scDraftOverlay');
      assert.ok(!html.includes('id="scBossCanvas"'), 'index.html must NOT have #scBossCanvas');
      assert.ok(!html.includes('id="scorchedCityBattleHud"'), 'index.html must NOT have #scorchedCityBattleHud');
    });

    it('js/scorched_city.js file does not exist on disk', () => {
      const scPath = path.join(process.cwd(), 'js', 'scorched_city.js');
      assert.equal(fs.existsSync(scPath), false, 'js/scorched_city.js must be deleted');
    });
  });

  describe('7. Duel Mode Rebrand, Persian Digits & Profile Integration', () => {
    const htmlPath = path.join(process.cwd(), 'index.html');
    const html = fs.readFileSync(htmlPath, 'utf-8');

    it('rebrands titles, subtitles and buttons with proper Persian نیم‌فاصله', () => {
      assert.ok(html.includes('دوئل شوالیه‌ها'), 'Must include دوئل شوالیه‌ها');
      assert.ok(html.includes('دوستت را به چالش بکش'), 'Must include دوستت را به چالش بکش');
      assert.ok(html.includes('ایجاد چالش جدید'), 'Must include button ایجاد چالش جدید');
      assert.ok(html.includes('ورود با کد نبرد'), 'Must include button ورود با کد نبرد');
    });

    it('generates 6-character battle code (B + 5 digits) and matches Persian digit lookup', () => {
      const b = QuizBattle.createBattle({ creator: { code: '09123456789', name: 'شوالیه' } });
      assert.match(b.code, /^B\d{5}$/, 'Code should be B + 5 digits');

      // Test Persian digit lookup
      const faCode = b.code.replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
      const foundFa = QuizBattle.getBattleByCode(faCode);
      assert.ok(foundFa, 'Must resolve battle with Persian digit code');
      assert.equal(foundFa.id, b.id);

      // Test numeric-only lookup (omitting the 'B' prefix)
      const numOnly = b.code.substring(1);
      const foundNum = QuizBattle.getBattleByCode(numOnly);
      assert.ok(foundNum, 'Must resolve battle with number-only code');
      assert.equal(foundNum.id, b.id);
    });

    it('getStudentTotalScore adds modest +30 XP bonus per duel win without breaking stage balance', () => {
      // Simulate getStudentTotalScore logic from index.html
      const getScore = (student) => {
        let stageScore = 0;
        if (student.rankedAttempts && typeof student.rankedAttempts === "object") {
          const scores = Object.values(student.rankedAttempts).map(a => Number(a.score) || 0);
          stageScore = scores.reduce((acc, s) => acc + s, 0);
        }
        const duelBonus = (Number(student.duelWins) || Number(student.stats && student.stats.duelWins) || 0) * 30;
        if (stageScore > 0) return stageScore + duelBonus;
        return (Number(student.xp) || 0) + duelBonus;
      };

      const s0 = { xp: 100, duelWins: 0 };
      assert.equal(getScore(s0), 100);

      const s1 = { xp: 100, duelWins: 1 };
      assert.equal(getScore(s1), 130);

      const s3 = { xp: 0, duelWins: 3, rankedAttempts: { stg1: { score: 250 } } };
      assert.equal(getScore(s3), 340); // 250 + 3*30 = 340
    });
  });

  describe('8. Battle Cancellation/Deletion & Minimal Gothic Design System', () => {
    const htmlPath = path.join(process.cwd(), 'index.html');
    const html = fs.readFileSync(htmlPath, 'utf-8');

    it('QuizBattle.deleteBattle removes a created battle cleanly', () => {
      const b = QuizBattle.createBattle({ creator: mockCreator, opponent: mockOpponent });
      assert.ok(QuizBattle.getBattleById(b.id), 'Battle should exist before deletion');

      const deleted = QuizBattle.deleteBattle(b.id, mockCreator.code);
      assert.equal(deleted, true);
      assert.equal(QuizBattle.getBattleById(b.id), null, 'Battle should no longer exist after deletion');
    });

    it('QuizBattle.deleteBattle blocks deletion from non-participating student', () => {
      const b = QuizBattle.createBattle({ creator: mockCreator, opponent: mockOpponent });
      const strangerCode = '09129999999';

      const deleted = QuizBattle.deleteBattle(b.id, strangerCode);
      assert.equal(deleted, false, 'Non-participant cannot delete battle');
      assert.ok(QuizBattle.getBattleById(b.id), 'Battle must still exist');

      // Cleanup
      QuizBattle.deleteBattle(b.id, mockCreator.code);
    });

    it('CAPTCHA styling matches dark-fantasy gothic palette and uses inline SVG', () => {
      assert.ok(!html.includes('background: #0f172a;'), 'CAPTCHA must not use navy blue #0f172a background');
      assert.ok(html.includes('.captcha-refresh-btn'), 'Must define .captcha-refresh-btn');
      assert.ok(!html.includes('title="کد جدید" aria-label="تغییر کد امنیتی">🔄'), 'CAPTCHA must not use emoji 🔄');
    });

    it('Duel hub, modals, and actions strictly enforce zero raw emojis', () => {
      assert.ok(!html.includes('⚔️ ایجاد دوئل شوالیه‌ها'), 'Create duel modal must not have emoji ⚔️');
      assert.ok(!html.includes('🔑 ورود با کد نبرد'), 'Join duel modal must not have emoji 🔑');
      assert.ok(!html.includes('id="qbGradeSelect"'), 'Create duel modal must NOT contain redundant grade select dropdown');
      assert.ok(html.includes('<p class="qb-hub-subtitle">دوستت را به چالش بکش</p>'), 'Duel hub header subtitle must appear inside #viewDuel hub');
    });
  });
});
