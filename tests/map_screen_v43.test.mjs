import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve('C:/Users/acer/.gemini/antigravity/scratch/ghale-vajegan');
const htmlContent = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');

describe('Map Screen & Battle Review Gating Suite (v4.3)', () => {

  describe('TASK 1: Header - Single Compact Row', () => {
    it('defines .top-hud:not(.hud-arena) as a single row with 56-64px height and vertical alignment', () => {
      assert.ok(htmlContent.includes('.top-hud:not(.hud-arena) {'), 'Must have dedicated single-row rule for top-hud outside arena');
      assert.ok(htmlContent.includes('flex-direction: row;'), 'Must be flex-direction row');
      assert.ok(htmlContent.includes('height: 60px;') || htmlContent.includes('min-height: 56px;'), 'Must have height around 56-64px');
      assert.ok(htmlContent.includes('align-items: center;'), 'Must vertically center items');
    });

    it('contains user greeting with ellipsis and XP chip on the right', () => {
      assert.ok(htmlContent.includes('id="userGreeting"'), 'Must have userGreeting');
      assert.ok(htmlContent.includes('text-overflow: ellipsis;'), 'Name must truncate with ellipsis if long');
      assert.ok(htmlContent.includes('class="xp-readout'), 'Must have XP chip next to greeting');
    });

    it('contains two 36px square .btn-ghost icon buttons with accessible labels on the left', () => {
      assert.ok(htmlContent.includes('.top-hud-icon-btn {') && htmlContent.includes('width: 36px;') && htmlContent.includes('height: 36px;'), 'Must define 36px square .top-hud-icon-btn style');
      assert.ok(htmlContent.includes('id="btnAudio"') && htmlContent.includes('class="btn-ghost top-hud-icon-btn"') && htmlContent.includes('aria-label="تنظیمات صدا"'), 'Sound button must be .btn-ghost with aria-label');
      assert.ok(htmlContent.includes('id="btnLogout"') && htmlContent.includes('class="btn-ghost top-hud-icon-btn"') && htmlContent.includes('aria-label="خروج از حساب"'), 'Logout button must be .btn-ghost with aria-label');
    });
  });

  describe('TASK 2: World Tabs - 4-Column Equal Grid & Map Canvas Banner', () => {
    it('defines .world-portal-grid with repeat(4, 1fr) and .w / .w.off stepped tabs', () => {
      assert.ok(htmlContent.includes('grid-template-columns: repeat(4, 1fr);'), 'Tabs must be equal-width grid');
      assert.ok(htmlContent.includes('.portal-tab.w.off,') && htmlContent.includes('class="portal-tab w active"'), 'World tabs must use .w and .w.off styles');
      assert.ok(htmlContent.includes('>واژگان<') && htmlContent.includes('>کنایه<') && htmlContent.includes('>تاریخ<') && htmlContent.includes('>دوئل<'), 'Tabs must have clean labels: واژگان، کنایه، تاریخ، دوئل');
    });

    it('uses Press Start 2P exclusively for XP capsule and world progress percentage, and moves stage count to worldBanner', () => {
      assert.ok(htmlContent.includes("font-family: 'Press Start 2P', monospace;") && htmlContent.includes('font-size: 10px;'), 'XP capsule must use 10px Press Start 2P');
      assert.ok(!htmlContent.includes('id="portalCount1"'), 'Stage ratio counters must be removed from world tabs');
      assert.ok(htmlContent.includes('id="worldBannerCount"'), 'World banner must host stage completion count');
    });

    it('uses world-colored stepped tabs without crosses or gothic arch watermark', () => {
      assert.ok(htmlContent.includes('.portal-tab.active {') && htmlContent.includes('transform: scale(1.04);'), 'Active tab scales smoothly');
      assert.ok(!htmlContent.includes('gothic-arch-bg'), 'Gothic arch cross watermark must be removed from worldBanner');
    });

    it('renders #worldBanner as .glass-card--hero with 21px gold-light title and segmented progress bar', () => {
      assert.ok(htmlContent.includes('id="worldBanner" class="glass-card glass-card--hero section-summary"'), 'worldBanner must be a .glass-card--hero card');
      assert.ok(htmlContent.includes('font-size: 21px;') && htmlContent.includes('color: var(--gold-light, #e2c081);'), 'World banner title must be 21px gold-light');
      assert.ok(htmlContent.includes('class="progress progress-bar-track"'), 'Segmented progress bar must appear below banner header');
    });

    it('restricts internal scrolling strictly to #towersList and renders 4px rail + 12px square nodes', () => {
      assert.ok(htmlContent.includes('#towersList {') && htmlContent.includes('overflow-y: auto;'), '#towersList must hold internal scroll');
      assert.ok(htmlContent.includes('width: 4px;') && htmlContent.includes('background: var(--gold-dark, #8f7247);'), 'Spine rail must be 4px dark gold');
      assert.ok(htmlContent.includes('.path-node {') && htmlContent.includes('width: 12px;') && htmlContent.includes('height: 12px;'), 'Timeline nodes must be 12px squares');
    });
  });

  describe('TASK 3: Map Canvas Stage Card States & 68px Bottom Nav', () => {
    it('styles completed, current (.gf), and locked (opacity 0.5) cards and 68px bottom nav (.nv .on)', () => {
      assert.ok(htmlContent.includes('stage-conquered-label') && htmlContent.includes('فتح شد'), 'Completed card must show "فتح شد" in verdigris');
      assert.ok(htmlContent.includes('stage-open glass-card--active gf'), 'Current stage card must use .gf gold frame');
      assert.ok(htmlContent.includes('.tower-card.stage-locked {\n      opacity: 0.5;'), 'Locked card must have opacity 0.5');
      assert.ok(htmlContent.includes('height: 68px;') && htmlContent.includes('.nv .on {') && htmlContent.includes('#ic-book') && htmlContent.includes('#ic-crown') && htmlContent.includes('#ic-user'), 'Bottom nav must be 68px with .nv .on and ic-book, ic-crown, ic-user');
    });
  });

  describe('TASK 4: Review Gating, Shared Helper & Bottom Sheet', () => {
    it('defines canBattleForStage and exports useCanBattle as shared helper', () => {
      assert.ok(htmlContent.includes('function canBattleForStage(stage)'), 'canBattleForStage must be defined');
      assert.ok(htmlContent.includes('function useCanBattle(worldIdOrStage, stageId)'), 'useCanBattle must be defined');
      assert.ok(htmlContent.includes('window.canBattleForStage = canBattleForStage;'), 'canBattleForStage must be attached to window');
      assert.ok(htmlContent.includes('window.useCanBattle = useCanBattle;'), 'useCanBattle must be attached to window');
    });

    it('canBattleForStage excludes World 4 (Inferno Fortress) and 0-card stages', () => {
      assert.ok(htmlContent.includes('if (stage.isHellMix || stage.world === 4) return true;'), 'World 4 must be excluded from review lock');
      assert.ok(htmlContent.includes('if (words.length === 0) return true;'), '0-word stages must not be locked');
      assert.ok(htmlContent.includes('seen.size >= words.length;'), 'Must check seen.size against words.length');
    });

    it('renders real seen counts and "مرور کامل شد" badge on completed stage cards', () => {
      assert.ok(htmlContent.includes('const seenSet = loadSeenIds(st);'), 'Must read real seen cards via loadSeenIds');
      assert.ok(htmlContent.includes('class="stage-complete-badge"'), 'Must have stage-complete-badge element');
      assert.ok(htmlContent.includes('مرور کامل شد'), 'Must display "مرور کامل شد" on card when complete');
    });

    it('swaps button emphasis: review is primary when incomplete, battle is primary when complete', () => {
      assert.ok(htmlContent.includes('studyBtn.className = "btn-primary tower-btn-action tower-btn-study-primary";'), 'Review is filled primary when incomplete');
      assert.ok(htmlContent.includes('battleBtn.className = "btn-ghost tower-btn-action tower-btn-battle-locked";'), 'Battle is secondary locked look when incomplete');
      assert.ok(htmlContent.includes('battleBtn.className = "btn-primary tower-btn-action tower-btn-battle-ready";'), 'Battle is primary filled when complete');
    });

    it('opens #studyLockedSheet when locked battle is tapped with message and two buttons', () => {
      assert.ok(htmlContent.includes('openStudyLockedSheet(st);'), 'Tapping locked battle button calls openStudyLockedSheet(st)');
      assert.ok(htmlContent.includes('اول مرور این مرحله رو تموم کن تا بتونی وارد نبرد بشی'), 'Bottom sheet has exact required copy');
      assert.ok(htmlContent.includes('id="btnStudySheetGoStudy"'), 'Bottom sheet has "برو به مرور" button');
      assert.ok(htmlContent.includes('id="btnCloseStudySheet"'), 'Bottom sheet has "باشه" button');
    });

    it('places #studyLockedSheet outside #viewStudy so it can be opened from map view', () => {
      const idxStudy = htmlContent.indexOf('id="viewStudy"');
      const idxStudyEnd = htmlContent.indexOf('</div>\n\n  <!-- 5. Bottom Sheet: Locked Notice Modal');
      const idxSheet = htmlContent.indexOf('id="studyLockedSheet"');
      assert.ok(idxSheet > idxStudyEnd, '#studyLockedSheet must be placed outside #viewStudy');
    });

    it('protects the battle route at showView and startBattleMode', () => {
      assert.ok(htmlContent.includes('if (viewId === "viewArena") {\n    const battleStage = currentStage || studyStage || (appState.stages && appState.stages[0]);\n    if (battleStage && typeof canBattleForStage === "function" && !canBattleForStage(battleStage)) {\n      openStudyMode(battleStage);\n      return;\n    }\n  }'), 'showView("viewArena") must redirect to openStudyMode if not canBattle');
      assert.ok(htmlContent.includes('function startBattleMode(stage, isRanked = false) {\n  if (!stage) return;\n  if (typeof canBattleForStage === "function" && !canBattleForStage(stage)) {\n    openStudyMode(stage);\n    return;\n  }'), 'startBattleMode must guard entry against unreviewed stages');
    });
  });
});
