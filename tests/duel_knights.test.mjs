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
const QuizBattle = (await import('../js/quiz_battle.js')).default;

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
      if (depth === 0) return html.slice(start, i + 1);
    }
  }
  throw new Error(`Unclosed function body for ${fnName}`);
}

function makeFakeEl(id) {
  const attrs = new Map();
  const styleProps = new Map();
  const classSet = new Set();
  return {
    id,
    textContent: '',
    innerHTML: '',
    src: '',
    alt: '',
    title: '',
    style: {
      filter: '',
      width: '',
      height: '',
      right: '',
      left: '',
      bottom: '',
      display: '',
      backgroundImage: '',
      backgroundSize: '',
      transform: '',
      transformOrigin: '',
      removeProperty(p) { this[p] = ''; },
      setProperty(k, v) { styleProps.set(k, String(v)); },
      getPropertyValue(k) { return styleProps.get(k) || ''; }
    },
    classList: {
      add(...cls) { cls.forEach(c => classSet.add(c)); },
      remove(...cls) { cls.forEach(c => classSet.delete(c)); },
      contains(c) { return classSet.has(c); }
    },
    set className(v) {
      classSet.clear();
      String(v || '').split(/\s+/).filter(Boolean).forEach(c => classSet.add(c));
    },
    get className() {
      return Array.from(classSet).join(' ');
    },
    setAttribute(k, v) {
      if (k === 'src') this.src = String(v);
      attrs.set(k, String(v));
    },
    getAttribute(k) {
      if (k === 'src' && this.src) return this.src;
      return attrs.has(k) ? attrs.get(k) : null;
    },
    removeAttribute(k) {
      attrs.delete(k);
    }
  };
}

describe('Two-Player Duel Knight Resolution, Persistence & Face-to-Face Rendering', () => {
  it('1. createBattle and submitPlayerResult persist player1 and player2 knightId cleanly with safe fallback', () => {
    const battle = QuizBattle.createBattle({
      creator: { code: '09110001111', name: 'رستم', knightId: 'knight_paladin' },
      opponent: { code: '09120002222', name: 'سهراب', knightId: 'knight_thunder' },
      grade: '10',
      count: 5,
      seed: 123456
    });

    assert.equal(battle.player1.knightId, 'knight_paladin');
    assert.equal(battle.player2.knightId, 'knight_thunder');

    // Join & submit as player2 without opponent pre-assigned
    const openBattle = QuizBattle.createBattle({
      creator: { code: '09110001111', name: 'رستم', knightId: 'knight_lancer' },
      opponent: null,
      grade: '10',
      count: 3,
      seed: 234567
    });
    assert.equal(openBattle.player1.knightId, 'knight_lancer');
    assert.equal(openBattle.player2.knightId, 'knight_squire');

    const submitted = QuizBattle.submitPlayerResult(openBattle, '09130003333', {
      playerName: 'کاوه',
      knightId: 'knight_sage',
      timeSpentSec: 12,
      answers: [
        { isCorrect: true, responseTimeMs: 1200 },
        { isCorrect: true, responseTimeMs: 1500 },
        { isCorrect: true, responseTimeMs: 1400 }
      ]
    });
    assert.equal(submitted.battle.player2.knightId, 'knight_sage');
  });

  it('2. resolveDuelKnights resolves active player and opponent knights accurately and handles perspective + missing fallbacks', () => {
    const p1Profile = {
      code: '09111111111',
      name: 'رستم',
      knightId: 'knight_paladin',
      unlockedAchievements: []
    };
    const p2Profile = {
      code: '09222222222',
      name: 'سهراب',
      knightId: 'knight_chevalier',
      unlockedAchievements: ['duel_starter', 'duel_victor', 'duel_chevalier'],
      stats: {
        achievementProgress: { duelBattlesCompleted: 3, duelWins: 3, duelBestAccuracyPct: 90 }
      }
    };
    const studentsMap = {
      '09111111111': p1Profile,
      '09222222222': p2Profile
    };

    const battle = QuizBattle.createBattle({
      creator: { code: '09111111111', name: 'رستم', knightId: 'knight_paladin' },
      opponent: { code: '09222222222', name: 'سهراب', knightId: 'knight_squire' }, // stale payload knightId
      grade: '10',
      count: 4,
      seed: 555555
    });

    // From player 1 perspective, opponent uses live profile's knight_chevalier!
    const asP1 = QuizBattle.resolveDuelKnights(battle, p1Profile, studentsMap, AchievementsCatalog);
    assert.equal(asP1.playerKnightId, 'knight_paladin');
    assert.equal(asP1.opponentKnightId, 'knight_chevalier');
    assert.equal(asP1.playerAppearance.spriteUrl, 'assets/knights/sheets/08_crusader_sheet.png');
    assert.equal(asP1.opponentAppearance.spriteUrl, 'assets/knights/sheets/10_crimson_king_sheet.png');

    // From player 2 perspective, perspectives swap cleanly!
    const asP2 = QuizBattle.resolveDuelKnights(battle, p2Profile, studentsMap, AchievementsCatalog);
    assert.equal(asP2.playerKnightId, 'knight_chevalier');
    assert.equal(asP2.opponentKnightId, 'knight_paladin');
    assert.equal(asP2.playerAppearance.spriteUrl, 'assets/knights/sheets/10_crimson_king_sheet.png');
    assert.equal(asP2.opponentAppearance.spriteUrl, 'assets/knights/sheets/08_crusader_sheet.png');

    // Bot or missing opponent knightId falls back cleanly to knight_squire
    const botBattle = QuizBattle.createBattle({
      creator: p1Profile,
      isBot: true,
      grade: '10',
      count: 4,
      seed: 666666
    });
    const asP1VsBot = QuizBattle.resolveDuelKnights(botBattle, p1Profile, studentsMap, AchievementsCatalog);
    assert.equal(asP1VsBot.playerKnightId, 'knight_paladin');
    assert.equal(asP1VsBot.opponentKnightId, 'knight_squire');
    assert.equal(asP1VsBot.opponentAppearance.spriteUrl, 'assets/redesign/sprites/knight_x2.webp');
  });

  it('3. Live index.html arena renders both player and opponent knights face-to-face in duels and keeps stage monsters intact otherwise', () => {
    const html = fs.readFileSync(path.join(PROJECT_DIR, 'index.html'), 'utf8');

    const ids = [
      'knightActor', 'knightSprite', 'knightSpriteImg',
      'roadObstacle', 'enemySprite', 'obstacleSpriteImg',
      'arenaKnightTag', 'arenaKnightTagName', 'arenaKnightTagIcon',
      'arenaOpponentTag', 'arenaOpponentTagName', 'arenaOpponentTagIcon',
      'arenaPlayerChip', 'enemyNameLabel', 'speakerTag',
      'stageBgLayer', 'stageScene', 'enemyHpFill', 'enemyHpNum'
    ];
    const domMap = new Map(ids.map(id => [id, makeFakeEl(id)]));

    const sandbox = {
      AchievementsCatalog,
      QuizBattle,
      currentStage: null,
      quizQueue: new Array(5).fill({}),
      totalInitialWords: 5,
      isHellRound: true,
      DEFAULT_SPRITE_METAS: {
        knight: { cell_w: 140, cell_h: 126, floor_y: 124, cols: 4, rows: 4 },
        enemy_w1: { cell_w: 160, cell_h: 126, floor_y: 124, cols: 4, rows: 4 },
        enemy_w4: { cell_w: 164, cell_h: 110, floor_y: 108, cols: 4, rows: 4 }
      },
      SPRITE_METAS: {
        knight: { cell_w: 140, cell_h: 126, floor_y: 124, cols: 4, rows: 4 },
        enemy_w1: { cell_w: 160, cell_h: 126, floor_y: 124, cols: 4, rows: 4 },
        enemy_w4: { cell_w: 164, cell_h: 110, floor_y: 108, cols: 4, rows: 4 }
      },
      appState: {
        currentUserCode: '09111111111',
        students: {
          '09111111111': { code: '09111111111', name: 'آرش', knightId: 'knight_lancer' }
        }
      },
      document: {
        body: { setAttribute() {}, getAttribute() { return '4'; } },
        getElementById(id) { return domMap.get(id) || null; }
      },
      window: {},
      playSprite() {},
      loadSpriteMeta: () => Promise.resolve(null),
      requestAnimationFrame(fn) { fn(); }
    };

    const fns = [
      'applySpriteMetaToActor',
      'applySelectedKnightToArena',
      'applyDuelOpponentKnightToArena',
      'updateEnemyHP',
      'setupArenaEnemy'
    ];
    const code = fns.map(fn => extractFunctionSource(html, fn)).join('\n\n');
    vm.runInNewContext(code, sandbox);

    // 3A. Quiz Battle duel stage: Lancer (player, right, scaleX(-1)) vs Thunder (opponent, left, scale(1, 1))
    sandbox.currentStage = {
      id: 'battle_duel_1',
      world: 4,
      isQuizBattle: true,
      playerName: 'آرش',
      playerKnightId: 'knight_lancer',
      opponentKnightId: 'knight_thunder',
      enemyName: 'سهراب'
    };
    sandbox.setupArenaEnemy(sandbox.currentStage);

    // Player fighter on right faces LEFT
    assert.equal(domMap.get('knightActor').getAttribute('data-knight-id'), 'knight_lancer');
    assert.ok(domMap.get('knightSprite').style.backgroundImage.includes('04_red_crest_sheet.png'));
    assert.equal(domMap.get('knightActor').style.right, '28px');
    assert.equal(domMap.get('knightSprite').style.transform, 'scaleX(-1)');
    assert.ok(domMap.get('arenaKnightTagName').textContent.includes('آرش'));
    assert.ok(domMap.get('arenaKnightTagName').textContent.includes('نیزه‌دار'));

    // Opponent fighter on left faces RIGHT
    assert.equal(domMap.get('roadObstacle').getAttribute('data-knight-id'), 'knight_thunder');
    assert.ok(domMap.get('roadObstacle').classList.contains('is-duel-knight'));
    assert.equal(domMap.get('roadObstacle').classList.contains('is-boss'), false);
    assert.ok(domMap.get('enemySprite').style.backgroundImage.includes('01_lightning_sheet.png'));
    assert.equal(domMap.get('roadObstacle').style.left, '28px');
    assert.equal(domMap.get('enemySprite').style.transform, 'scale(1, 1)');
    assert.equal(domMap.get('arenaOpponentTag').classList.contains('hidden'), false);
    assert.ok(domMap.get('arenaOpponentTagName').textContent.includes('سهراب'));
    assert.ok(domMap.get('arenaOpponentTagName').textContent.includes('آذرخش'));

    // 3B. Opponent missing knightId falls back cleanly to knight_squire
    sandbox.applyDuelOpponentKnightToArena(null, 'ربات');
    assert.equal(domMap.get('roadObstacle').getAttribute('data-knight-id'), 'knight_squire');
    assert.ok(domMap.get('enemySprite').style.backgroundImage.includes('assets/redesign/sprites/knight_x2.webp'));
    assert.ok(domMap.get('arenaOpponentTagName').textContent.includes('نگهبان پایه'));

    // 3C. Regular stage keeps enemy monster sprite and hides opponent tag
    sandbox.currentStage = { id: 'w1-s1', world: 1, isQuizBattle: false };
    sandbox.setupArenaEnemy(sandbox.currentStage);
    assert.equal(domMap.get('arenaOpponentTag').classList.contains('hidden'), true);
    assert.ok(domMap.get('enemySprite').style.backgroundImage.includes('enemy_w1_x2.webp'));
  });

  it('4. index.html script load order, duel UI markup, sw.js, and existing features are intact', () => {
    const html = fs.readFileSync(path.join(PROJECT_DIR, 'index.html'), 'utf8');
    const sw = fs.readFileSync(path.join(PROJECT_DIR, 'sw.js'), 'utf8');

    const achIdx = html.indexOf('<script src="./js/achievements.js"></script>');
    const qbIdx = html.indexOf('<script src="./js/quiz_battle.js"></script>');
    assert.ok(achIdx >= 0 && qbIdx > achIdx, 'achievements.js must load before quiz_battle.js');

    assert.ok(html.includes('id="arenaOpponentTag"'), 'Stage scene must include arenaOpponentTag');
    assert.ok(html.includes('applyDuelOpponentKnightToArena('), 'Arena must wire applyDuelOpponentKnightToArena');
    assert.ok(html.includes('qb-fighter-knight-chip'), 'Scorecard modal must display duel fighter knight chips');
    assert.ok(html.includes('generateLoginCaptcha'), 'Login CAPTCHA must remain intact');
    assert.ok(html.includes('register_student'), 'Registration approval flow must remain intact');
    assert.ok(sw.includes("'shovalie-vajeha-v6.0.9'"), 'sw.js CACHE_NAME should be bumped to v6.0.9');
  });

  it('5. Dedicated #viewDuel and #btnNavDuel host the duel hub while World 4 renders دژ جهنمی on the map', () => {
    const html = fs.readFileSync(path.join(PROJECT_DIR, 'index.html'), 'utf8');

    const renderDuelViewSrc = extractFunctionSource(html, 'renderDuelView');
    assert.ok(renderDuelViewSrc.includes('pendingBattlesCount'), 'renderDuelView references pendingBattlesCount');
    assert.ok(/const\s+pendingBattlesCount\s*=/.test(renderDuelViewSrc), 'renderDuelView must declare pendingBattlesCount before using it');
    assert.ok(html.includes('id="btnNavDuel"'), 'Bottom navigation must include 4th Duel button');
    assert.ok(html.includes('id="viewDuel"'), 'App must include dedicated #viewDuel container');
    assert.ok(html.includes('data-world="4" onclick="switchWorld(4)" aria-label="دژ جهنمی"'), 'Map tab 4 must return to دژ جهنمی');

    const handleQuizBattleAnswerSrc = extractFunctionSource(html, 'handleQuizBattleAnswer');
    assert.ok(handleQuizBattleAnswerSrc.includes('quizQueue.shift()'), 'handleQuizBattleAnswer must advance quizQueue via shift()');
    assert.ok(html.includes('hadSwController'), 'SW controllerchange must guard initial install and active battles against unexpected reload');
  });
});
