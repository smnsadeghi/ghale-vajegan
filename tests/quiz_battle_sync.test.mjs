// ====================================================================
// GHALE VAJEGAN - CROSS-DEVICE 2-PLAYER DUEL SYNC TESTS (MIGRATION 006)
// Simulates 2 independent devices with separate localStorage stores
// communicating through the quiz_battles Supabase SECURITY DEFINER RPCs
// ====================================================================

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const PROJECT_DIR = 'C:/Users/acer/.gemini/antigravity/scratch/ghale-vajegan';
const qbSrc = fs.readFileSync(path.join(PROJECT_DIR, 'js', 'quiz_battle.js'), 'utf8');
const htmlSrc = fs.readFileSync(path.join(PROJECT_DIR, 'index.html'), 'utf8');
const sqlSrc = fs.readFileSync(path.join(PROJECT_DIR, 'supabase', 'migrations', '006_quiz_battles_sync.sql'), 'utf8');

function createDeviceSandbox(cloudFetchImpl) {
  const store = new Map();
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
    clear: () => { store.clear(); }
  };

  const sandbox = {
    window: {},
    localStorage,
    fetch: cloudFetchImpl,
    console,
    Math,
    Date,
    JSON,
    Set,
    Map,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Error,
    Promise
  };
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  const ctx = vm.createContext(sandbox);
  vm.runInContext(qbSrc, ctx);
  return {
    QuizBattle: ctx.window.QuizBattle || ctx.QuizBattle,
    localStorage,
    store
  };
}

function createInMemorySupabaseServer() {
  const table = new Map(); // id -> row

  const normalizeCode = (c) => String(c || '')
    .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .trim()
    .toUpperCase();

  const cleanupExpired = () => {
    const now = Date.now();
    for (const [id, row] of table.entries()) {
      if (row.expiresAtMs <= now) table.delete(id);
    }
  };

  const findByCode = (code) => {
    cleanupExpired();
    const norm = normalizeCode(code);
    const stripped = norm.replace(/^B/, '');
    for (const row of table.values()) {
      const rCode = normalizeCode(row.code);
      if (rCode === norm || rCode.replace(/^B/, '') === stripped) {
        return row;
      }
    }
    return null;
  };

  const toPublicJson = (row) => JSON.parse(JSON.stringify({
    id: row.id,
    code: row.code,
    grade: row.grade,
    questionCount: row.questionCount,
    seed: row.seed,
    questions: row.questions,
    isBot: row.isBot,
    status: row.status,
    winner: row.winner,
    xpAwarded: row.xpAwarded,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    player1: row.player1,
    player2: row.player2
  }));

  async function mockFetch(url, options = {}) {
    const match = String(url).match(/\/rest\/v1\/rpc\/([a-z0-9_]+)$/i);
    if (!match) {
      return { ok: false, status: 404, json: async () => ({ message: 'Unknown endpoint' }) };
    }
    const fn = match[1];
    const params = options.body ? JSON.parse(options.body) : {};

    try {
      if (fn === 'qb_create_battle') {
        cleanupExpired();
        const b = params.p_battle;
        if (!b || !b.id || !b.code || !b.player1?.code) {
          return { ok: false, status: 400, json: async () => ({ message: 'Invalid duel payload' }) };
        }
        if (!table.has(b.id)) {
          table.set(b.id, {
            ...JSON.parse(JSON.stringify(b)),
            code: normalizeCode(b.code),
            player1_code: String(b.player1.code),
            player2_code: b.player2 && b.player2.code ? String(b.player2.code) : null,
            updatedAt: new Date().toISOString(),
            expiresAtMs: Date.now() + 7 * 24 * 3600 * 1000
          });
        }
        return { ok: true, status: 200, json: async () => toPublicJson(table.get(b.id)) };
      }

      if (fn === 'qb_get_battle_by_code') {
        const row = findByCode(params.p_code);
        return { ok: true, status: 200, json: async () => (row ? toPublicJson(row) : null) };
      }

      if (fn === 'qb_join_battle') {
        const row = findByCode(params.p_code);
        if (!row) {
          return { ok: false, status: 404, json: async () => ({ message: 'دوئلی با این کد یافت نشد یا منقضی شده است.' }) };
        }
        const p2 = params.p_player2 || {};
        const joinerCode = String(p2.code || '').trim();
        if (row.player1_code === joinerCode || row.player2_code === joinerCode) {
          return { ok: true, status: 200, json: async () => toPublicJson(row) };
        }
        if (row.player2_code && row.player2_code !== 'bot_ai_opponent') {
          return { ok: false, status: 409, json: async () => ({ message: 'ظرفیت این دوئل تکمیل شده است.' }) };
        }
        row.player2_code = joinerCode;
        row.player2 = {
          ...row.player2,
          code: joinerCode,
          name: p2.name || 'حریف',
          knightId: p2.knightId || 'knight_squire'
        };
        row.updatedAt = new Date().toISOString();
        return { ok: true, status: 200, json: async () => toPublicJson(row) };
      }

      if (fn === 'qb_submit_battle_result') {
        const row = table.get(params.p_battle_id);
        if (!row) {
          return { ok: false, status: 404, json: async () => ({ message: 'دوئل مورد نظر در سرور یافت نشد.' }) };
        }
        const pCode = String(params.p_player_code || '').trim();
        const pState = params.p_player_state || {};
        if (row.player1_code === pCode) {
          row.player1 = { ...row.player1, ...pState };
        } else if (!row.player2_code || row.player2_code === pCode) {
          row.player2_code = pCode;
          row.player2 = { ...row.player2, ...pState, code: pCode };
        } else {
          return { ok: false, status: 403, json: async () => ({ message: 'کد بازیکن در این دوئل مجاز نیست.' }) };
        }

        if (row.player1.completed && row.player2.completed) {
          row.status = 'completed';
          if (row.player1.score > row.player2.score) row.winner = 'player1';
          else if (row.player2.score > row.player1.score) row.winner = 'player2';
          else if ((row.player1.timeSpentSec || 9999) < (row.player2.timeSpentSec || 9999)) row.winner = 'player1';
          else if ((row.player2.timeSpentSec || 9999) < (row.player1.timeSpentSec || 9999)) row.winner = 'player2';
          else row.winner = 'tie';
          row.expiresAtMs = Date.now() + 30 * 24 * 3600 * 1000;
        }
        row.xpAwarded = Boolean(row.xpAwarded || params.p_xp_awarded);
        row.updatedAt = new Date().toISOString();
        return { ok: true, status: 200, json: async () => toPublicJson(row) };
      }

      if (fn === 'qb_get_user_battles') {
        cleanupExpired();
        const code = String(params.p_student_code || '').trim();
        const matches = [...table.values()]
          .filter(r => r.player1_code === code || r.player2_code === code)
          .map(toPublicJson);
        return { ok: true, status: 200, json: async () => matches };
      }

      if (fn === 'qb_delete_battle') {
        const normId = normalizeCode(params.p_battle_id);
        const code = String(params.p_student_code || '').trim();
        let removed = false;
        for (const [id, r] of table.entries()) {
          if ((id === params.p_battle_id || normalizeCode(r.code) === normId) &&
              (r.player1_code === code || r.player2_code === code)) {
            table.delete(id);
            removed = true;
          }
        }
        return { ok: true, status: 200, json: async () => removed };
      }

      return { ok: false, status: 404, json: async () => ({ message: `Unknown RPC ${fn}` }) };
    } catch (err) {
      return { ok: false, status: 500, json: async () => ({ message: err.message }) };
    }
  }

  return { mockFetch, table };
}

describe('Cross-Device 2-Player Duel Sync (quiz_battles table + RPCs)', () => {
  it('Migration 006 defines quiz_battles table, RLS lockdown, expiry cleanup, and SECURITY DEFINER RPCs', () => {
    assert.ok(sqlSrc.includes('CREATE TABLE IF NOT EXISTS public.quiz_battles'));
    assert.ok(sqlSrc.includes('ALTER TABLE public.quiz_battles ENABLE ROW LEVEL SECURITY;'));
    assert.ok(sqlSrc.includes('REVOKE ALL ON TABLE public.quiz_battles FROM anon, authenticated;'));
    assert.ok(sqlSrc.includes('idx_quiz_battles_code'));
    assert.ok(sqlSrc.includes('idx_quiz_battles_expires_at'));
    [
      'qb_cleanup_expired_battles',
      'qb_create_battle',
      'qb_get_battle_by_code',
      'qb_join_battle',
      'qb_submit_battle_result',
      'qb_get_user_battles',
      'qb_delete_battle'
    ].forEach(fn => {
      assert.ok(sqlSrc.includes(`CREATE OR REPLACE FUNCTION public.${fn}`), `Missing RPC ${fn}`);
      assert.ok(sqlSrc.includes('SECURITY DEFINER'), 'RPCs must be SECURITY DEFINER');
      assert.ok(sqlSrc.includes(`GRANT EXECUTE ON FUNCTION public.${fn}`), `Missing GRANT EXECUTE on ${fn}`);
    });
  });

  it('index.html & quiz_battle.js wire cross-device duel RPCs without writing battles to student.stats', () => {
    assert.ok(!qbSrc.includes('student.stats.quizBattles'), 'Must not persist duels inside student.stats.quizBattles');
    assert.ok(qbSrc.includes('qb_get_battle_by_code'));
    assert.ok(qbSrc.includes('qb_create_battle'));
    assert.ok(qbSrc.includes('qb_join_battle'));
    assert.ok(qbSrc.includes('qb_submit_battle_result'));
    assert.ok(htmlSrc.includes('qb.resolveBattleByCode('));
    assert.ok(htmlSrc.includes('qb.createBattleInCloud('));
    assert.ok(htmlSrc.includes('qb.joinBattleInCloud('));
    assert.ok(htmlSrc.includes('qb.submitBattleResultToCloud('));
  });

  it('Simulates 2 completely separate devices: create -> fetch by code -> join -> play both -> sync winner & block 3rd player', async () => {
    const server = createInMemorySupabaseServer();
    const dev1 = createDeviceSandbox(server.mockFetch);
    const dev2 = createDeviceSandbox(server.mockFetch);

    const state1 = { sbUrl: 'https://mock.supabase.co', sbKey: 'anon-key', currentUserCode: '09121111111' };
    const state2 = { sbUrl: 'https://mock.supabase.co', sbKey: 'anon-key', currentUserCode: '09122222222' };
    const state3 = { sbUrl: 'https://mock.supabase.co', sbKey: 'anon-key', currentUserCode: '09123333333' };

    // 1. Device 1 creates duel
    const created = dev1.QuizBattle.createBattle({
      creator: { code: '09121111111', name: 'علی', knightId: 'knight_warden' },
      grade: '10',
      count: 10
    });
    const cloudCreateRes = await dev1.QuizBattle.createBattleInCloud(created, state1);
    assert.equal(cloudCreateRes.success, true);

    // 2. Device 2 has empty localStorage initially -> synchronous getBattleByCode returns null
    assert.equal(dev2.QuizBattle.getBattleByCode(created.code), null);

    // 3. Device 2 resolves by code from cloud RPC (even using Persian digits without 'B' prefix)
    const faCode = created.code.slice(1).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
    const resolved2 = await dev2.QuizBattle.resolveBattleByCode(faCode, state2);
    assert.equal(resolved2.source, 'cloud');
    assert.ok(resolved2.battle);
    assert.equal(resolved2.battle.id, created.id);
    assert.equal(resolved2.battle.player1.knightId, 'knight_warden');
    assert.deepEqual(
      Array.from(resolved2.battle.questions.map(q => q.word)),
      Array.from(created.questions.map(q => q.word)),
      'Both devices must receive the exact same question deck'
    );

    // Device 2 localStorage now caches the battle for instant local lookup
    assert.ok(dev2.QuizBattle.getBattleByCode(created.code));

    // 4. Device 2 joins and finishes FIRST
    const join2 = await dev2.QuizBattle.joinBattleInCloud(created.code, {
      code: '09122222222',
      name: 'رضا',
      knightId: 'knight_paladin'
    }, state2);
    assert.equal(join2.success, true);
    assert.equal(join2.battle.player2.code, '09122222222');

    const p2Answers = join2.battle.questions.map((q, idx) => ({
      questionIndex: idx,
      isCorrect: idx < 8,
      responseTimeMs: 2200
    }));
    const p2SubmitRes = dev2.QuizBattle.submitPlayerResult(join2.battle, '09122222222', {
      answers: p2Answers,
      timeSpentSec: 22,
      playerName: 'رضا',
      knightId: 'knight_paladin'
    });
    const p2LocalBattle = p2SubmitRes.battle;
    assert.equal(p2LocalBattle.status, 'pending');

    const p2SubmitCloud = await dev2.QuizBattle.submitBattleResultToCloud(p2LocalBattle, '09122222222', state2);
    assert.equal(p2SubmitCloud.success, true);
    assert.equal(p2SubmitCloud.battle.status, 'pending');

    // 5. Device 3 tries to join full duel -> blocked cleanly
    const dev3 = createDeviceSandbox(server.mockFetch);
    const join3 = await dev3.QuizBattle.joinBattleInCloud(created.code, {
      code: '09123333333',
      name: 'مزاحم',
      knightId: 'knight_squire'
    }, state3);
    assert.equal(join3.success, false);
    assert.ok(join3.message.includes('ظرفیت این دوئل تکمیل شده است'));

    // 6. Device 1 finishes SECOND -> server merges both slots without overwriting player2 & picks winner
    const p1Answers = created.questions.map((q, idx) => ({
      questionIndex: idx,
      isCorrect: true, // 10/10
      responseTimeMs: 1800
    }));
    const p1SubmitRes = dev1.QuizBattle.submitPlayerResult(created, '09121111111', {
      answers: p1Answers,
      timeSpentSec: 18,
      playerName: 'علی',
      knightId: 'knight_warden'
    });
    const p1Local = p1SubmitRes.battle;
    const p1SubmitCloud = await dev1.QuizBattle.submitBattleResultToCloud(p1Local, '09121111111', state1);
    assert.equal(p1SubmitCloud.success, true);
    assert.equal(p1SubmitCloud.battle.status, 'completed');
    assert.equal(p1SubmitCloud.battle.winner, 'player1');
    assert.equal(p1SubmitCloud.battle.player2.completed, true, 'Device 2 answers must NOT be overwritten');
    assert.equal(p1SubmitCloud.battle.player2.knightId, 'knight_paladin');

    // 7. Device 2 refreshes via syncBattlesWithCloud -> sees completed battle & winner
    const sync2 = await dev2.QuizBattle.syncBattlesWithCloud(state2);
    assert.equal(sync2.success, true);
    const syncedOnDev2 = dev2.QuizBattle.getBattleById(created.id);
    assert.equal(syncedOnDev2.status, 'completed');
    assert.equal(syncedOnDev2.winner, 'player1');
    assert.equal(syncedOnDev2.player1.completed, true);
    assert.equal(syncedOnDev2.player2.completed, true);
  });

  it('Falls back cleanly to localStorage cache when network fails or offline', async () => {
    const failingFetch = async () => { throw new Error('Network down'); };
    const dev1 = createDeviceSandbox(failingFetch);
    const b = dev1.QuizBattle.createBattle({
      creator: { code: '09124444444', name: 'تست آفلاین', knightId: 'knight_squire' },
      grade: '10',
      count: 10
    });

    const resolved = await dev1.QuizBattle.resolveBattleByCode(b.code, {
      sbUrl: 'https://mock.supabase.co',
      sbKey: 'anon-key'
    });
    assert.equal(resolved.source, 'local');
    assert.equal(resolved.battle.id, b.id);
  });
});
