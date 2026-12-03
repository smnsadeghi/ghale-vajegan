import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_DIR = path.resolve(__dirname, '..');

const AchievementsCatalog = (await import('../js/achievements.js')).default;

function extractFunctionSource(html, fnName) {
  const signature = `function ${fnName}(`;
  const start = html.indexOf(signature);
  assert.ok(start >= 0, `Could not find ${signature} in index.html`);
  const braceStart = html.indexOf('{', start);
  let depth = 0;
  for (let i = braceStart; i < html.length; i++) {
    const ch = html[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return html.slice(start, i + 1);
      }
    }
  }
  throw new Error(`Unclosed function body for ${fnName}`);
}

function makeFakeElement(id) {
  const attrs = new Map();
  const children = [];
  const styleProps = new Map();
  const classSet = new Set();
  const el = {
    id,
    textContent: '',
    innerHTML: '',
    src: '',
    alt: '',
    title: '',
    disabled: false,
    scrollTop: 0,
    style: {
      filter: '',
      width: '',
      setProperty(k, v) { styleProps.set(k, String(v)); },
      getPropertyValue(k) { return styleProps.get(k) || ''; }
    },
    classList: {
      add(...cls) { cls.forEach(c => classSet.add(c)); },
      remove(...cls) { cls.forEach(c => classSet.delete(c)); },
      contains(c) { return classSet.has(c); },
      toggle(c, force) {
        if (force === undefined) {
          if (classSet.has(c)) classSet.delete(c);
          else classSet.add(c);
        } else if (force) {
          classSet.add(c);
        } else {
          classSet.delete(c);
        }
      }
    },
    set className(val) {
      classSet.clear();
      String(val || '').split(/\s+/).filter(Boolean).forEach(c => classSet.add(c));
    },
    get className() {
      return Array.from(classSet).join(' ');
    },
    setAttribute(k, v) {
      if (k === 'src') el.src = String(v);
      attrs.set(k, String(v));
    },
    getAttribute(k) {
      if (k === 'src' && el.src) return el.src;
      return attrs.has(k) ? attrs.get(k) : null;
    },
    children
  };
  return el;
}

describe('Layer 4: Profile UI, Knight Selection, Persistence & Battle Rendering', () => {
  it('1. getProfileCatalogSummary lists all 13 knights (6 standard + 7 reward), 7 sections, and 21 milestones with progress vs target', () => {
    const student = {
      code: '09144444444',
      knightId: 'knight_warden',
      unlockedAchievements: ['duel_starter', 'duel_victor'],
      stats: {
        achievementProgress: {
          duelBattlesCompleted: 2,
          duelWins: 3,
          duelBestAccuracyPct: 80,
          duelBestWinStreak: 2,
          maxCorrectStreak: 12,
          flashcardsSeenCount: 40,
          fastStreakUnder4s: 5,
          fastStreakUnder7s: 6,
          activeDays: ['2026-12-01', '2026-12-02', '2026-12-03'],
          activeDaysCount: 3,
          allusionCorrectCount: 18,
          litHistoryCorrectCount: 30
        }
      }
    };

    const summary = AchievementsCatalog.getProfileCatalogSummary(student);
    assert.equal(summary.knights.length, 13);
    assert.equal(summary.standardKnights.length, 6);
    assert.equal(summary.rewardKnights.length, 7);
    assert.equal(summary.sections.length, 7);

    const totalMilestones = summary.sections.reduce((acc, s) => acc + s.milestones.length, 0);
    assert.equal(totalMilestones, 21);

    assert.equal(summary.activeKnightId, 'knight_warden');
    assert.equal(summary.standardKnights.every(k => k.unlocked), true);

    // lit_history has 30 correct -> all 3 milestones done -> knight_ancient unlocked
    const litHistSec = summary.sections.find(s => s.id === 'lit_history');
    assert.equal(litHistSec.completedCount, 3);
    assert.equal(litHistSec.knightUnlocked, true);
    assert.equal(litHistSec.rewardKnight.unlocked, true);

    // duel has 2/3 done -> knight_chevalier still locked
    const duelSec = summary.sections.find(s => s.id === 'duel');
    assert.equal(duelSec.completedCount, 2);
    assert.equal(duelSec.knightUnlocked, false);
    assert.equal(duelSec.rewardKnight.unlocked, false);
    assert.equal(duelSec.milestones[2].currentValue, 80);
    assert.equal(duelSec.milestones[2].targetValue, 85);

    // streak milestone tier 2 has 12/15 progress
    const streakSec = summary.sections.find(s => s.id === 'streak');
    const streakT2 = streakSec.milestones.find(m => m.id === 'streak_unstoppable');
    assert.equal(streakT2.unlocked, false);
    assert.equal(streakT2.currentValue, 12);
    assert.equal(streakT2.targetValue, 15);
  });

  it('2. selectStudentKnight blocks locked reward knights, permits unlocked starter & earned reward knights, and rejects invalid IDs', () => {
    const partialStudent = {
      code: '09155555555',
      knightId: 'knight_squire',
      stats: {
        achievementProgress: { duelBattlesCompleted: 2, duelWins: 2, duelBestAccuracyPct: 70 }
      }
    };

    const blocked = AchievementsCatalog.selectStudentKnight(partialStudent, 'knight_chevalier');
    assert.equal(blocked.ok, false);
    assert.equal(blocked.reason, 'locked');
    assert.equal(blocked.requiredSectionId, 'duel');
    assert.equal(blocked.knightId, 'knight_squire');
    assert.ok(blocked.message.includes('شهسوار'));

    const invalid = AchievementsCatalog.selectStudentKnight(partialStudent, 'knight_unknown');
    assert.equal(invalid.ok, false);
    assert.equal(invalid.reason, 'invalid_knight');

    const okStarter = AchievementsCatalog.selectStudentKnight(partialStudent, 'knight_paladin');
    assert.equal(okStarter.ok, true);
    assert.equal(okStarter.knightId, 'knight_paladin');
    assert.equal(okStarter.nextState.knightId, 'knight_paladin');
    assert.equal(okStarter.nextState.stats.knightId, 'knight_paladin');

    // Complete 3/3 duel milestones -> now knight_chevalier can be selected
    const afterDuel = AchievementsCatalog.trackDuelCompletion(okStarter.nextState, {
      battleId: 'b99',
      won: true,
      accuracyPct: 90
    }).nextState;
    const okReward = AchievementsCatalog.selectStudentKnight(afterDuel, 'knight_chevalier');
    assert.equal(okReward.ok, true);
    assert.equal(okReward.knightId, 'knight_chevalier');
  });

  it('3. Live index.html profile rendering, knight selection persistence, cloud sync, and battle arena rendering + fallback', () => {
    const html = fs.readFileSync(path.join(PROJECT_DIR, 'index.html'), 'utf8');

    const ids = [
      'tabProfileStats', 'tabProfileKnights', 'tabProfileBadges',
      'profileTabContentStats', 'profileTabContentKnights', 'profileTabContentBadges',
      'profileHeroKnightCard', 'profileHeroKnightImg', 'profileHeroKnightName', 'profileHeroKnightTitle',
      'profileKnightPreviewCard', 'profilePreviewLockCorner', 'profilePreviewKnightImg',
      'profilePreviewKnightName', 'profilePreviewKnightLockReason',
      'btnSelectPreviewKnight', 'profileKnightFeedback',
      'standardKnightsTitle', 'rewardKnightsTitle',
      'profileStandardKnightsGrid', 'profileRewardKnightsGrid',
      'profileCatalogSummaryCounter', 'profileSectionsCatalog',
      'knightActor', 'knightSprite', 'knightSpriteImg',
      'arenaKnightTag', 'arenaKnightTagName', 'arenaKnightTagIcon', 'arenaPlayerChip'
    ];
    const domMap = new Map(ids.map(id => [id, makeFakeElement(id)]));
    const viewport = makeFakeElement('viewport');
    const storageMap = new Map();
    const syncCalls = [];
    let saveLocalCount = 0;

    const sandbox = {
      AchievementsCatalog,
      toFaDigits: (v) => String(v),
      appState: {
        currentUserCode: '09166666666',
        students: {
          '09166666666': {
            code: '09166666666',
            name: 'سهراب',
            knightId: 'knight_squire',
            stats: {
              achievementProgress: {
                flashcardsSeenCount: 100 // unlocks knight_scribe (flashcards 3/3)
              }
            }
          }
        }
      },
      localStorage: {
        getItem(k) { return storageMap.has(k) ? storageMap.get(k) : null; },
        setItem(k, v) { storageMap.set(String(k), String(v)); },
        removeItem(k) { storageMap.delete(k); }
      },
      document: {
        getElementById(id) { return domMap.get(id) || null; },
        querySelector(sel) { return sel.includes('profile-tab-viewport') ? viewport : null; }
      },
      window: {},
      flushSaveLocal() {},
      saveLocal() {
        saveLocalCount++;
        const st = sandbox.appState.students['09166666666'];
        AchievementsCatalog.saveAccountCatalogToStorage(st, sandbox.localStorage);
      },
      flushCloudSync() {},
      syncStudentToCloud(u) { syncCalls.push({ code: u.code, knightId: u.knightId, statsKnightId: u.stats.knightId }); },
      reconcileStudentInPlace(u) {
        const rec = AchievementsCatalog.reconcileStudentCatalogState(u);
        u.unlockedAchievements = rec.unlockedAchievements;
        u.unlockedKnights = rec.unlockedKnights;
        u.knightId = rec.knightId;
        u.stats = Object.assign({}, u.stats || {}, rec.stats || {});
        return u;
      },
      playWrongSound() {},
      playSelectSound() {}
    };

    const fns = [
      'switchProfileTab',
      'buildKnightCardHtml',
      'renderProfileHeroKnight',
      'renderKnightPreviewCard',
      'renderProfileKnightsTab',
      'previewProfileKnight',
      'confirmPreviewKnightSelection',
      'renderProfileSectionsCatalog',
      'selectProfileKnight',
      'applySelectedKnightToArena'
    ];
    const code = 'let profilePreviewKnightId = null;\n\n' + fns.map(fn => extractFunctionSource(html, fn)).join('\n\n');
    vm.runInNewContext(code, sandbox);

    const user = sandbox.appState.students['09166666666'];
    sandbox.reconcileStudentInPlace(user);
    sandbox.renderProfileHeroKnight(user);
    sandbox.renderProfileKnightsTab(user);
    sandbox.renderProfileSectionsCatalog(user);

    // Initial preview shows active knight (knight_squire) with disabled "انتخاب‌شده" + check icon CTA
    assert.equal(domMap.get('profilePreviewKnightName').textContent, 'نگهبان پایه');
    assert.equal(domMap.get('btnSelectPreviewKnight').disabled, true);
    assert.ok(domMap.get('btnSelectPreviewKnight').innerHTML.includes('انتخاب‌شده'));
    assert.ok(domMap.get('btnSelectPreviewKnight').innerHTML.includes('#ic-check'));

    // Verify all 13 knights (6 standard + 7 reward) and 7 sections / 21 milestones rendered into HTML
    const stdGridHtml = domMap.get('profileStandardKnightsGrid').innerHTML;
    const rewGridHtml = domMap.get('profileRewardKnightsGrid').innerHTML;
    assert.equal((stdGridHtml.match(/data-knight-id="/g) || []).length, 6);
    assert.equal((rewGridHtml.match(/data-knight-id="/g) || []).length, 7);
    assert.equal((domMap.get('profileSectionsCatalog').innerHTML.match(/data-section-id="/g) || []).length, 7);
    assert.equal((domMap.get('profileSectionsCatalog').innerHTML.match(/data-achievement-id="/g) || []).length, 21);

    // Verify inline group counts (no separate count chips) & minimal card markup (portrait + 1-line name + selected check corner only)
    assert.equal(domMap.get('standardKnightsTitle').textContent, 'شوالیه‌های پایه (6)');
    assert.equal(domMap.get('rewardKnightsTitle').textContent, 'شوالیه‌های پاداش بخش‌ها (1 از 7)');
    assert.ok(!stdGridHtml.includes('knight-card-badge'), 'Roster card must not render badge pill');
    assert.ok(!stdGridHtml.includes('knight-card-title'), 'Roster card must not render subtitle/title');
    assert.ok(!stdGridHtml.includes('knight-card-req'), 'Roster card must not render status bar');
    assert.equal((stdGridHtml.match(/knight-card-selected-check/g) || []).length, 1, 'Only active selected knight gets corner checkmark');
    assert.ok(stdGridHtml.includes('knight-roster-portrait-img'), 'Roster card must use compact portrait img');
    assert.ok(html.includes('grid-template-columns: repeat(3, minmax(0, 1fr))'), 'Knights grid must use 3 columns');
    assert.ok(!html.includes('class="knights-group-count"'), 'Separate count chips must be removed from knights group headers');

    // Clicking another unlocked knight ONLY updates the preview (user.knightId stays knight_squire until CTA is pressed)
    sandbox.previewProfileKnight('knight_scribe');
    assert.equal(user.knightId, 'knight_squire');
    assert.equal(syncCalls.length, 0);
    assert.equal(domMap.get('profilePreviewKnightName').textContent, 'کتیبه‌دار');
    assert.equal(domMap.get('profilePreviewKnightImg').src, 'assets/knights/portraits/portrait_02_book.png');
    assert.equal(domMap.get('btnSelectPreviewKnight').disabled, false);
    assert.equal(domMap.get('btnSelectPreviewKnight').textContent, 'انتخاب برای نبرد');

    // Verify locked reward cards include corner lock + progress bar (0/3) with no centered portrait lock overlay
    assert.ok(rewGridHtml.includes('knight-card-lock-corner'), 'Locked card must render corner lock icon');
    assert.ok(!rewGridHtml.includes('knight-portrait-lock'), 'Locked card must NOT place lock icon over portrait face');
    assert.ok(rewGridHtml.includes('knight-card-progress-row'), 'Locked card must render slim progress bar');
    assert.ok(rewGridHtml.includes('0/3'), 'Zero-progress locked knight shows 0/3 beside empty bar');

    // Previewing a locked knight updates top preview with dark locked state, 1-line lockReason, and disabled "قفل" CTA
    sandbox.previewProfileKnight('knight_chevalier');
    assert.equal(user.knightId, 'knight_squire');
    assert.equal(domMap.get('profilePreviewKnightName').textContent, 'شهسوار');
    assert.ok(domMap.get('profileKnightPreviewCard').classList.contains('is-locked'));
    assert.ok(!domMap.get('profilePreviewLockCorner').classList.contains('hidden'));
    assert.ok(!domMap.get('profilePreviewKnightLockReason').classList.contains('hidden'));
    assert.ok(domMap.get('profilePreviewKnightLockReason').textContent.includes('دوئل و رقابت'));
    assert.equal(domMap.get('btnSelectPreviewKnight').disabled, true);
    assert.equal(domMap.get('btnSelectPreviewKnight').textContent, 'قفل');
    assert.ok(domMap.get('btnSelectPreviewKnight').classList.contains('is-locked'));

    // Selecting locked knight_chevalier directly is also blocked cleanly
    const blockedOk = sandbox.selectProfileKnight('knight_chevalier');
    assert.equal(blockedOk, false);
    assert.equal(user.knightId, 'knight_squire');
    assert.ok(domMap.get('profileKnightFeedback').classList.contains('is-locked'));
    assert.equal(syncCalls.length, 0);

    // Previewing unlocked knight_scribe and confirming via CTA persists, syncs & updates arena!
    sandbox.previewProfileKnight('knight_scribe');
    const scribeOk = sandbox.confirmPreviewKnightSelection();
    assert.equal(scribeOk, true);
    assert.equal(user.knightId, 'knight_scribe');
    assert.equal(user.stats.knightId, 'knight_scribe');
    assert.equal(domMap.get('btnSelectPreviewKnight').disabled, true);
    assert.ok(domMap.get('btnSelectPreviewKnight').innerHTML.includes('انتخاب‌شده'));
    assert.ok(domMap.get('btnSelectPreviewKnight').innerHTML.includes('#ic-check'));
    assert.ok(saveLocalCount >= 1);
    assert.equal(syncCalls.length, 1);
    assert.equal(syncCalls[0].knightId, 'knight_scribe');

    const stored = AchievementsCatalog.loadAccountCatalogFromStorage('09166666666', sandbox.localStorage);
    assert.equal(stored.knightId, 'knight_scribe');

    // Arena reflects knight_scribe using its real sprite sheet (no hue-rotate filter)
    assert.equal(domMap.get('knightActor').getAttribute('data-knight-id'), 'knight_scribe');
    assert.equal(domMap.get('knightSprite').getAttribute('data-knight-id'), 'knight_scribe');
    assert.ok(domMap.get('knightSprite').style.backgroundImage.includes('assets/knights/sheets/02_book_sheet.png'));
    assert.equal(domMap.get('knightSprite').style.filter, 'drop-shadow(0 2px 0 rgba(0, 0, 0, 0.75))');
    assert.equal(domMap.get('knightSpriteImg').src, 'assets/knights/portraits/portrait_02_book.png');
    assert.equal(domMap.get('arenaKnightTagName').textContent, 'کتیبه‌دار');

    // Missing/locked knight in arena safely falls back to knight_squire
    const fallbackApp = sandbox.applySelectedKnightToArena({
      code: '09999999999',
      knightId: 'knight_ancient',
      unlockedAchievements: []
    });
    assert.equal(fallbackApp.id, 'knight_squire');
    assert.equal(domMap.get('knightActor').getAttribute('data-knight-id'), 'knight_squire');
    assert.ok(domMap.get('knightSprite').style.backgroundImage.includes('assets/redesign/sprites/knight_x2.webp'));
    assert.equal(domMap.get('arenaKnightTagName').textContent, 'نگهبان پایه');
  });

  it('4. index.html and sw.js preserve mild-pixel kit, Vazirmatn weights 700-900, battle hooks, and existing features', () => {
    const html = fs.readFileSync(path.join(PROJECT_DIR, 'index.html'), 'utf8');
    const sw = fs.readFileSync(path.join(PROJECT_DIR, 'sw.js'), 'utf8');

    assert.ok(html.includes('Vazirmatn:wght@500;700;800;900'), 'Vazirmatn font link must include 700-900 weights');
    assert.ok(html.includes('id="tabProfileKnights"'), 'Profile must include Knights tab');
    assert.ok(html.includes('id="profileSectionsCatalog"'), 'Profile must include 7-section achievements catalog container');
    assert.ok(html.includes('id="arenaKnightTag"'), 'Arena stage scene must include active knight tag');
    assert.ok(html.includes('applySelectedKnightToArena('), 'Battle/arena setup must invoke applySelectedKnightToArena');
    assert.ok(html.includes('function startQuizBattle('), '2-player QuizBattle entry must remain intact');
    assert.ok(html.includes('generateLoginCaptcha'), 'Login CAPTCHA must remain intact');
    assert.ok(html.includes('register_student'), 'Registration approval flow must remain intact');
    assert.ok(sw.includes("'shovalie-vajeha-v6.0.7'"), 'sw.js CACHE_NAME should be bumped to v6.0.7');
    assert.ok(sw.includes('./assets/redesign/sprites/frames/knight_r1_c1.png'), 'sw.js must precache knight preview sprite frame');
  });

  it('5. All 13 knights map to real extracted portrait and sprite-sheet assets on disk and in sw.js precache', () => {
    const sw = fs.readFileSync(path.join(PROJECT_DIR, 'sw.js'), 'utf8');
    const seenPortraits = new Set();
    const seenSheets = new Set();

    assert.equal(AchievementsCatalog.KNIGHT_ROSTER.length, 13);
    for (const knight of AchievementsCatalog.KNIGHT_ROSTER) {
      const app = AchievementsCatalog.getKnightAppearance(knight.id);
      assert.equal(app.id, knight.id);
      assert.equal(app.spriteFilter, 'none', `${knight.id} must use real assets without CSS hue-rotate filter`);
      assert.ok(app.previewUrl, `${knight.id} missing previewUrl`);
      assert.ok(app.spriteUrl, `${knight.id} missing spriteUrl`);

      const portraitDisk = path.join(PROJECT_DIR, app.previewUrl);
      const sheetDisk = path.join(PROJECT_DIR, app.spriteUrl);
      const fallbackDisk = path.join(PROJECT_DIR, app.fallbackSpriteUrl);

      assert.ok(fs.existsSync(portraitDisk), `Missing portrait file on disk: ${app.previewUrl}`);
      assert.ok(fs.existsSync(sheetDisk), `Missing sheet file on disk: ${app.spriteUrl}`);
      assert.ok(fs.existsSync(fallbackDisk), `Missing fallback sprite on disk: ${app.fallbackSpriteUrl}`);

      assert.ok(!seenPortraits.has(app.previewUrl), `Duplicate portrait assigned to ${knight.id}: ${app.previewUrl}`);
      assert.ok(!seenSheets.has(app.spriteUrl), `Duplicate sheet assigned to ${knight.id}: ${app.spriteUrl}`);
      seenPortraits.add(app.previewUrl);
      seenSheets.add(app.spriteUrl);

      assert.ok(sw.includes(`./${app.previewUrl}`), `sw.js must precache ./${app.previewUrl}`);
      assert.ok(sw.includes(`./${app.spriteUrl}`), `sw.js must precache ./${app.spriteUrl}`);
    }

    // Unknown/missing ID safely falls back to knight_squire assets
    const unknownApp = AchievementsCatalog.getKnightAppearance('nonexistent_knight_xyz');
    assert.equal(unknownApp.id, 'knight_squire');
    assert.equal(unknownApp.previewUrl, 'assets/knights/portraits/portrait_13_dark_hooded.png');
    assert.equal(unknownApp.spriteUrl, 'assets/redesign/sprites/knight_x2.webp');
  });
});
