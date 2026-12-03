/**
 * AchievementsCatalog & KnightRoster - Layer 1 Achievement Catalog (7 Sections, 21 Milestones),
 * Knight Roster (6 Standard + 7 Section Reward Knights), and Pure Unlock Evaluator.
 * Ghale Vajegan (شوالیه واژه‌ها)
 */

(function (root, factory) {
  if (typeof define === "function" && define.amd) {
    define([], factory);
  } else if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.AchievementsCatalog = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : typeof window !== "undefined" ? window : this, function () {
  "use strict";

  const STANDARD_KNIGHTS = Object.freeze([
    Object.freeze({
      id: "knight_squire",
      name: "نگهبان پایه",
      title: "شوالیه تازهکار",
      unlockType: "standard",
      unlockedByDefault: true,
      sectionId: null
    }),
    Object.freeze({
      id: "knight_warden",
      name: "دژبان",
      title: "محافظ دروازه",
      unlockType: "standard",
      unlockedByDefault: true,
      sectionId: null
    }),
    Object.freeze({
      id: "knight_lancer",
      name: "نیزه‌دار",
      title: "سوار صف",
      unlockType: "standard",
      unlockedByDefault: true,
      sectionId: null
    }),
    Object.freeze({
      id: "knight_paladin",
      name: "سپردار",
      title: "پاسدار قلعه",
      unlockType: "standard",
      unlockedByDefault: true,
      sectionId: null
    }),
    Object.freeze({
      id: "knight_ranger",
      name: "دیده‌بان",
      title: "پیشتاز برج",
      unlockType: "standard",
      unlockedByDefault: true,
      sectionId: null
    }),
    Object.freeze({
      id: "knight_sage",
      name: "حکیم واژه",
      title: "پژوهنده ادب",
      unlockType: "standard",
      unlockedByDefault: true,
      sectionId: null
    })
  ]);

  const REWARD_KNIGHTS = Object.freeze([
    Object.freeze({
      id: "knight_chevalier",
      name: "شهسوار",
      title: "قهرمان دوئل",
      unlockType: "section_completion",
      unlockedByDefault: false,
      sectionId: "duel"
    }),
    Object.freeze({
      id: "knight_flawless",
      name: "بینقص",
      title: "فرمانروای استریک",
      unlockType: "section_completion",
      unlockedByDefault: false,
      sectionId: "streak"
    }),
    Object.freeze({
      id: "knight_scribe",
      name: "کتیبهدار",
      title: "نگهبان کتیبه‌ها",
      unlockType: "section_completion",
      unlockedByDefault: false,
      sectionId: "flashcards"
    }),
    Object.freeze({
      id: "knight_thunder",
      name: "آذرخش",
      title: "شوالیه صاعقه",
      unlockType: "section_completion",
      unlockedByDefault: false,
      sectionId: "speed"
    }),
    Object.freeze({
      id: "knight_immortal",
      name: "جاودان",
      title: "پاسدار همیشگی",
      unlockType: "section_completion",
      unlockedByDefault: false,
      sectionId: "consistency"
    }),
    Object.freeze({
      id: "knight_twofaced",
      name: "دوچهره",
      title: "استاد ایهام و کنایه",
      unlockType: "section_completion",
      unlockedByDefault: false,
      sectionId: "allusion"
    }),
    Object.freeze({
      id: "knight_ancient",
      name: "باستانی",
      title: "حکیم تاریخ ادب",
      unlockType: "section_completion",
      unlockedByDefault: false,
      sectionId: "lit_history"
    })
  ]);

  const KNIGHT_ROSTER = Object.freeze([...STANDARD_KNIGHTS, ...REWARD_KNIGHTS]);

  const ACHIEVEMENT_SECTIONS = Object.freeze([
    Object.freeze({
      id: "duel",
      title: "دوئل و رقابت",
      subtitle: "بتل کوییز ۲ نفره",
      rewardKnightId: "knight_chevalier",
      rewardKnightName: "شهسوار",
      achievementIds: Object.freeze(["duel_starter", "duel_victor", "duel_chevalier"])
    }),
    Object.freeze({
      id: "streak",
      title: "تسلط و استریک",
      subtitle: "زنجیره پاسخ درست",
      rewardKnightId: "knight_flawless",
      rewardKnightName: "بینقص",
      achievementIds: Object.freeze(["streak_volley", "streak_unstoppable", "streak_flawless"])
    }),
    Object.freeze({
      id: "flashcards",
      title: "کاوش و یادگیری",
      subtitle: "فلش‌کارت‌ها",
      rewardKnightId: "knight_scribe",
      rewardKnightName: "کتیبهدار",
      achievementIds: Object.freeze(["fc_curious", "fc_persistent", "fc_explorer"])
    }),
    Object.freeze({
      id: "speed",
      title: "سرعت و واکنش",
      subtitle: "پاسخ سریع و دقیق",
      rewardKnightId: "knight_thunder",
      rewardKnightName: "آذرخش",
      achievementIds: Object.freeze(["speed_sharp", "speed_lightning", "speed_thunderbolt"])
    }),
    Object.freeze({
      id: "consistency",
      title: "استمرار و پایمردی",
      subtitle: "حضور در روزهای مختلف",
      rewardKnightId: "knight_immortal",
      rewardKnightName: "جاودان",
      achievementIds: Object.freeze(["cons_companion", "cons_wayfarer", "cons_fellow"])
    }),
    Object.freeze({
      id: "allusion",
      title: "کنایه و ایهام",
      subtitle: "درک آرایه‌های نهفته",
      rewardKnightId: "knight_twofaced",
      rewardKnightName: "دوچهره",
      achievementIds: Object.freeze(["allusion_seeker", "allusion_decoder", "allusion_hunter"])
    }),
    Object.freeze({
      id: "lit_history",
      title: "تاریخ ادبیات",
      subtitle: "شناخت بزرگان و آثار",
      rewardKnightId: "knight_ancient",
      rewardKnightName: "باستانی",
      achievementIds: Object.freeze(["lithist_wayfarer", "lithist_narrator", "lithist_chronicler"])
    })
  ]);

  const ACHIEVEMENTS_CATALOG = Object.freeze([
    // 1. duel
    Object.freeze({
      id: "duel_starter",
      sectionId: "duel",
      tier: 1,
      title: "آغازگر",
      description: "تکمیل ۱ بتل کوییز ۲ نفره (برد یا باخت)",
      metric: "duelBattlesCompleted",
      target: 1,
      check: (p) => p.duelBattlesCompleted >= 1
    }),
    Object.freeze({
      id: "duel_victor",
      sectionId: "duel",
      tier: 2,
      title: "پیروز",
      description: "کسب ۳ پیروزی در بتل کوییز ۲ نفره",
      metric: "duelWins",
      target: 3,
      check: (p) => p.duelWins >= 3
    }),
    Object.freeze({
      id: "duel_chevalier",
      sectionId: "duel",
      tier: 3,
      title: "شهسوار",
      description: "دقت بالای ۸۵٪ در یک بتل تکمیل‌شده یا ۳ برد پیاپی",
      metric: "duelBestAccuracyPct",
      target: 85,
      check: (p) => p.duelBestAccuracyPct > 85 || p.duelBestWinStreak >= 3
    }),

    // 2. streak
    Object.freeze({
      id: "streak_volley",
      sectionId: "streak",
      tier: 1,
      title: "رگبار",
      description: "۸ پاسخ درست متوالی بدون خطا",
      metric: "maxCorrectStreak",
      target: 8,
      check: (p) => p.maxCorrectStreak >= 8
    }),
    Object.freeze({
      id: "streak_unstoppable",
      sectionId: "streak",
      tier: 2,
      title: "توقفناپذیر",
      description: "۱۵ پاسخ درست متوالی بدون خطا",
      metric: "maxCorrectStreak",
      target: 15,
      check: (p) => p.maxCorrectStreak >= 15
    }),
    Object.freeze({
      id: "streak_flawless",
      sectionId: "streak",
      tier: 3,
      title: "بیخطا",
      description: "۳۰ پاسخ درست متوالی بدون خطا",
      metric: "maxCorrectStreak",
      target: 30,
      check: (p) => p.maxCorrectStreak >= 30
    }),

    // 3. flashcards
    Object.freeze({
      id: "fc_curious",
      sectionId: "flashcards",
      tier: 1,
      title: "کنجکاو",
      description: "مشاهده و ثبت ۲۵ فلش‌کارت به‌عنوان دیده‌شده",
      metric: "flashcardsSeenCount",
      target: 25,
      check: (p) => p.flashcardsSeenCount >= 25
    }),
    Object.freeze({
      id: "fc_persistent",
      sectionId: "flashcards",
      tier: 2,
      title: "پیگیر",
      description: "مشاهده و ثبت ۵۰ فلش‌کارت به‌عنوان دیده‌شده",
      metric: "flashcardsSeenCount",
      target: 50,
      check: (p) => p.flashcardsSeenCount >= 50
    }),
    Object.freeze({
      id: "fc_explorer",
      sectionId: "flashcards",
      tier: 3,
      title: "کاوشگر",
      description: "مشاهده و ثبت ۱۰۰ فلش‌کارت به‌عنوان دیده‌شده",
      metric: "flashcardsSeenCount",
      target: 100,
      check: (p) => p.flashcardsSeenCount >= 100
    }),

    // 4. speed
    Object.freeze({
      id: "speed_sharp",
      sectionId: "speed",
      tier: 1,
      title: "تیز",
      description: "۵ پاسخ درست متوالی با زمان کمتر از ۴ ثانیه برای هرکدام",
      metric: "fastStreakUnder4s",
      target: 5,
      check: (p) => p.fastStreakUnder4s >= 5
    }),
    Object.freeze({
      id: "speed_lightning",
      sectionId: "speed",
      tier: 2,
      title: "برقآسا",
      description: "۱۰ پاسخ درست متوالی با زمان کمتر از ۷ ثانیه برای هرکدام",
      metric: "fastStreakUnder7s",
      target: 10,
      check: (p) => p.fastStreakUnder7s >= 10
    }),
    Object.freeze({
      id: "speed_thunderbolt",
      sectionId: "speed",
      tier: 3,
      title: "آذرخش",
      description: "تکمیل یک مرحله با میانگین زمان پاسخ سریع و دقت بالا",
      metric: "fastHighAccuracyRoundCompleted",
      target: 1,
      check: (p) =>
        Boolean(p.fastHighAccuracyRoundCompleted) ||
        (p.completedRoundAvgTimeSec > 0 && p.completedRoundAvgTimeSec <= 4 && p.completedRoundAccuracyPct >= 90)
    }),

    // 5. consistency
    Object.freeze({
      id: "cons_companion",
      sectionId: "consistency",
      tier: 1,
      title: "همسفر",
      description: "ثبت فعالیت در ۳ روز مجزا",
      metric: "activeDaysCount",
      target: 3,
      check: (p) => p.activeDaysCount >= 3
    }),
    Object.freeze({
      id: "cons_wayfarer",
      sectionId: "consistency",
      tier: 2,
      title: "هممسیر",
      description: "ثبت فعالیت در ۷ روز مجزا",
      metric: "activeDaysCount",
      target: 7,
      check: (p) => p.activeDaysCount >= 7
    }),
    Object.freeze({
      id: "cons_fellow",
      sectionId: "consistency",
      tier: 3,
      title: "همنورد",
      description: "ثبت فعالیت در ۱۵ روز مجزا",
      metric: "activeDaysCount",
      target: 15,
      check: (p) => p.activeDaysCount >= 15
    }),

    // 6. allusion
    Object.freeze({
      id: "allusion_seeker",
      sectionId: "allusion",
      tier: 1,
      title: "جوینده",
      description: "۵ پاسخ درست در بخش کنایه و ایهام",
      metric: "allusionCorrectCount",
      target: 5,
      check: (p) => p.allusionCorrectCount >= 5
    }),
    Object.freeze({
      id: "allusion_decoder",
      sectionId: "allusion",
      tier: 2,
      title: "رمزگشا",
      description: "۱۵ پاسخ درست در بخش کنایه و ایهام",
      metric: "allusionCorrectCount",
      target: 15,
      check: (p) => p.allusionCorrectCount >= 15
    }),
    Object.freeze({
      id: "allusion_hunter",
      sectionId: "allusion",
      tier: 3,
      title: "شکارچی",
      description: "۳۰ پاسخ درست در بخش کنایه و ایهام",
      metric: "allusionCorrectCount",
      target: 30,
      check: (p) => p.allusionCorrectCount >= 30
    }),

    // 7. lit_history
    Object.freeze({
      id: "lithist_wayfarer",
      sectionId: "lit_history",
      tier: 1,
      title: "رهسپار",
      description: "۵ پاسخ درست در بخش تاریخ ادبیات",
      metric: "litHistoryCorrectCount",
      target: 5,
      check: (p) => p.litHistoryCorrectCount >= 5
    }),
    Object.freeze({
      id: "lithist_narrator",
      sectionId: "lit_history",
      tier: 2,
      title: "راوی",
      description: "۱۵ پاسخ درست در بخش تاریخ ادبیات",
      metric: "litHistoryCorrectCount",
      target: 15,
      check: (p) => p.litHistoryCorrectCount >= 15
    }),
    Object.freeze({
      id: "lithist_chronicler",
      sectionId: "lit_history",
      tier: 3,
      title: "مورخ",
      description: "۳۰ پاسخ درست در بخش تاریخ ادبیات",
      metric: "litHistoryCorrectCount",
      target: 30,
      check: (p) => p.litHistoryCorrectCount >= 30
    })
  ]);

  function toNum(val, fallback = 0) {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  function toUniqueList(input) {
    if (!input) return [];
    const arr = input instanceof Set ? Array.from(input) : Array.isArray(input) ? input : [];
    const seen = new Set();
    const out = [];
    for (let i = 0; i < arr.length; i++) {
      const s = String(arr[i] || "").trim();
      if (s && !seen.has(s)) {
        seen.add(s);
        out.push(s);
      }
    }
    return out;
  }

  function countSeenFlashcards(seenCards) {
    if (!seenCards || typeof seenCards !== "object") return 0;
    let total = 0;
    Object.values(seenCards).forEach((list) => {
      if (Array.isArray(list)) {
        total += new Set(list).size;
      } else if (list instanceof Set) {
        total += list.size;
      }
    });
    return total;
  }

  function normalizeAchievementProgress(state = {}, progressOverride = {}) {
    const safeState = state && typeof state === "object" ? state : {};
    const stats = (typeof safeState.stats === "object" && safeState.stats) || {};
    const statsAchProg = (typeof stats.achievementProgress === "object" && stats.achievementProgress) || {};
    const nestedProgress = (typeof safeState.progress === "object" && safeState.progress) || {};
    const merged = Object.assign({}, stats, statsAchProg, nestedProgress, progressOverride || {});

    const activeDaysList = toUniqueList(
      merged.activeDays || safeState.activeDays || stats.activeDays
    ).sort();
    const processedDuelBattleIds = toUniqueList(
      merged.processedDuelBattleIds || statsAchProg.processedDuelBattleIds
    ).slice(-200);
    const derivedFlashcardsSeen = countSeenFlashcards(safeState.seenCards);

    return {
      duelBattlesCompleted: Math.max(0, toNum(merged.duelBattlesCompleted)),
      duelWins: Math.max(0, toNum(safeState.duelWins), toNum(merged.duelWins)),
      duelBestAccuracyPct: Math.max(0, toNum(merged.duelBestAccuracyPct !== undefined ? merged.duelBestAccuracyPct : merged.duelAccuracyPct)),
      duelBestWinStreak: Math.max(0, toNum(merged.duelBestWinStreak !== undefined ? merged.duelBestWinStreak : merged.duelWinStreak)),
      currentDuelWinStreak: Math.max(0, toNum(merged.currentDuelWinStreak)),
      processedDuelBattleIds,
      currentCorrectStreak: Math.max(0, toNum(merged.currentCorrectStreak)),
      maxCorrectStreak: Math.max(0, toNum(merged.maxCorrectStreak !== undefined ? merged.maxCorrectStreak : merged.maxCombo)),
      flashcardsSeenCount: Math.max(0, toNum(merged.flashcardsSeenCount, derivedFlashcardsSeen), derivedFlashcardsSeen),
      currentFastStreakUnder4s: Math.max(0, toNum(merged.currentFastStreakUnder4s)),
      fastStreakUnder4s: Math.max(0, toNum(merged.fastStreakUnder4s)),
      currentFastStreakUnder7s: Math.max(0, toNum(merged.currentFastStreakUnder7s)),
      fastStreakUnder7s: Math.max(0, toNum(merged.fastStreakUnder7s)),
      completedRoundAvgTimeSec: Math.max(0, toNum(merged.completedRoundAvgTimeSec)),
      completedRoundAccuracyPct: Math.max(0, toNum(merged.completedRoundAccuracyPct)),
      fastHighAccuracyRoundCompleted: Boolean(merged.fastHighAccuracyRoundCompleted),
      activeDays: activeDaysList,
      activeDaysCount: Math.max(activeDaysList.length, toNum(merged.activeDaysCount)),
      allusionCorrectCount: Math.max(0, toNum(merged.allusionCorrectCount)),
      litHistoryCorrectCount: Math.max(0, toNum(merged.litHistoryCorrectCount))
    };
  }

  function formatDateKey(dateInput) {
    if (typeof dateInput === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
      return dateInput.trim();
    }
    const d = dateInput instanceof Date ? dateInput : (dateInput ? new Date(dateInput) : new Date());
    if (isNaN(d.getTime())) {
      const fallback = new Date();
      return `${fallback.getFullYear()}-${String(fallback.getMonth() + 1).padStart(2, "0")}-${String(fallback.getDate()).padStart(2, "0")}`;
    }
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }

  function classifyQuestionTopic(item, stage) {
    const tag = String((item && item.tag) || "").trim();
    if (tag.includes("کنایه") || tag.includes("ایهام")) {
      return "allusion";
    }
    if (tag.includes("تاریخ ادب") || tag.includes("تاریخ ادبیات")) {
      return "lit_history";
    }
    if (!tag && stage && stage.world === 2) {
      return "allusion";
    }
    if (!tag && stage && stage.world === 3) {
      return "lit_history";
    }
    return "vocab";
  }

  function getSectionById(sectionId) {
    return ACHIEVEMENT_SECTIONS.find((s) => s.id === sectionId) || null;
  }

  function getAchievementById(achievementId) {
    return ACHIEVEMENTS_CATALOG.find((a) => a.id === achievementId) || null;
  }

  function getKnightById(knightId) {
    return KNIGHT_ROSTER.find((k) => k.id === knightId) || null;
  }

  function getStandardKnightIds() {
    return STANDARD_KNIGHTS.map((k) => k.id);
  }

  function isSectionCompleted(sectionId, unlockedAchievements) {
    const section = getSectionById(sectionId);
    if (!section) return false;
    const set = unlockedAchievements instanceof Set
      ? unlockedAchievements
      : new Set(toUniqueList(unlockedAchievements));
    return section.achievementIds.every((id) => set.has(id));
  }

  function getUnlockedSectionKnights(unlockedAchievements) {
    const set = unlockedAchievements instanceof Set
      ? unlockedAchievements
      : new Set(toUniqueList(unlockedAchievements));
    return ACHIEVEMENT_SECTIONS
      .filter((sec) => sec.achievementIds.every((id) => set.has(id)))
      .map((sec) => sec.rewardKnightId);
  }

  function isKnightUnlocked(knightId, unlockedAchievements) {
    const knight = getKnightById(knightId);
    if (!knight) return false;
    if (knight.unlockedByDefault || knight.unlockType === "standard") {
      return true;
    }
    return isSectionCompleted(knight.sectionId, unlockedAchievements);
  }

  /**
   * Pure evaluator: computes newly unlocked achievements and newly unlocked
   * section reward knights without mutating `state` or `progressOverride`.
   */
  function evaluateAchievementsAndKnights(state = {}, progressOverride = {}) {
    const safeState = state && typeof state === "object" ? state : {};
    const statsObj = (typeof safeState.stats === "object" && safeState.stats) || {};
    const prevAchSource = safeState.unlockedAchievements !== undefined
      ? safeState.unlockedAchievements
      : (statsObj.unlockedAchievements !== undefined ? statsObj.unlockedAchievements : safeState.achievements);
    const prevAchievements = toUniqueList(prevAchSource);
    const prevAchSet = new Set(prevAchievements);

    const standardIds = getStandardKnightIds();
    const prevKnightsSource = safeState.unlockedKnights !== undefined
      ? safeState.unlockedKnights
      : statsObj.unlockedKnights;
    const prevKnightsList = toUniqueList(prevKnightsSource);
    const prevKnightSet = new Set([...standardIds, ...prevKnightsList]);

    const normalizedProgress = normalizeAchievementProgress(safeState, progressOverride);
    const allAchSet = new Set(prevAchievements);
    const newlyUnlockedAchievements = [];

    for (let i = 0; i < ACHIEVEMENTS_CATALOG.length; i++) {
      const ach = ACHIEVEMENTS_CATALOG[i];
      if (!allAchSet.has(ach.id) && ach.check(normalizedProgress)) {
        allAchSet.add(ach.id);
        newlyUnlockedAchievements.push(ach.id);
      } else if (allAchSet.has(ach.id) && !prevAchSet.has(ach.id)) {
        newlyUnlockedAchievements.push(ach.id);
      }
    }

    const unlockedAchievements = ACHIEVEMENTS_CATALOG
      .filter((ach) => allAchSet.has(ach.id))
      .map((ach) => ach.id);

    const unlockedSectionKnights = getUnlockedSectionKnights(allAchSet);
    const newlyUnlockedKnights = unlockedSectionKnights.filter((kid) => !prevKnightSet.has(kid));
    const unlockedKnights = [...standardIds, ...unlockedSectionKnights];

    const sectionStatus = ACHIEVEMENT_SECTIONS.map((sec) => {
      const completedCount = sec.achievementIds.filter((id) => allAchSet.has(id)).length;
      const knightUnlocked = completedCount === sec.achievementIds.length;
      return {
        id: sec.id,
        title: sec.title,
        completedCount,
        total: sec.achievementIds.length,
        rewardKnightId: sec.rewardKnightId,
        rewardKnightName: sec.rewardKnightName,
        knightUnlocked
      };
    });

    return {
      progress: normalizedProgress,
      unlockedAchievements,
      newlyUnlockedAchievements,
      unlockedKnights,
      unlockedSectionKnights,
      newlyUnlockedKnights,
      sectionStatus
    };
  }

  /**
   * Pure state transition helper returning evaluation + cloned updated state.
   */
  function applyProgressSnapshot(state = {}, nextProgressPatch = {}) {
    const safeState = state && typeof state === "object" ? state : {};
    const evalResult = evaluateAchievementsAndKnights(safeState, nextProgressPatch);
    const nextStats = Object.assign(
      {},
      (typeof safeState.stats === "object" && safeState.stats) || {},
      {
        achievementProgress: evalResult.progress,
        unlockedAchievements: evalResult.unlockedAchievements,
        unlockedKnights: evalResult.unlockedKnights,
        activeDays: evalResult.progress.activeDays,
        activeDaysCount: evalResult.progress.activeDaysCount
      }
    );
    const nextState = Object.assign({}, safeState, {
      unlockedAchievements: evalResult.unlockedAchievements,
      unlockedKnights: evalResult.unlockedKnights,
      stats: nextStats
    });
    return Object.assign({}, evalResult, { nextState });
  }

  function trackActiveDay(state = {}, dateInput) {
    const base = normalizeAchievementProgress(state);
    const dateKey = formatDateKey(dateInput);
    const days = base.activeDays.includes(dateKey)
      ? base.activeDays
      : [...base.activeDays, dateKey].sort();
    return applyProgressSnapshot(state, {
      activeDays: days,
      activeDaysCount: days.length
    });
  }

  function trackFlashcardSeen(state = {}, seenCountOrMap = 0) {
    const base = normalizeAchievementProgress(state);
    const incomingCount = (seenCountOrMap && typeof seenCountOrMap === "object")
      ? countSeenFlashcards(seenCountOrMap)
      : toNum(seenCountOrMap);
    const nextCount = Math.max(base.flashcardsSeenCount, incomingCount);
    return applyProgressSnapshot(state, {
      flashcardsSeenCount: nextCount
    });
  }

  function trackQuizAnswer(state = {}, event = {}) {
    const base = normalizeAchievementProgress(state);
    const isCorrect = Boolean(event && event.isCorrect);
    const responseTimeMs = toNum(event && event.responseTimeMs, 0);

    if (!isCorrect) {
      return applyProgressSnapshot(state, {
        currentCorrectStreak: 0,
        currentFastStreakUnder4s: 0,
        currentFastStreakUnder7s: 0
      });
    }

    const nextCorrectStreak = base.currentCorrectStreak + 1;
    const nextMaxCorrectStreak = Math.max(base.maxCorrectStreak, nextCorrectStreak);

    const isUnder4s = responseTimeMs > 0 ? responseTimeMs < 4000 : false;
    const isUnder7s = responseTimeMs > 0 ? responseTimeMs < 7000 : false;
    const nextFast4 = isUnder4s ? base.currentFastStreakUnder4s + 1 : 0;
    const nextFast7 = isUnder7s ? base.currentFastStreakUnder7s + 1 : 0;

    const topic = classifyQuestionTopic(event.item, event.stage);
    const nextAllusion = base.allusionCorrectCount + (topic === "allusion" ? 1 : 0);
    const nextLitHist = base.litHistoryCorrectCount + (topic === "lit_history" ? 1 : 0);

    return applyProgressSnapshot(state, {
      currentCorrectStreak: nextCorrectStreak,
      maxCorrectStreak: nextMaxCorrectStreak,
      currentFastStreakUnder4s: nextFast4,
      fastStreakUnder4s: Math.max(base.fastStreakUnder4s, nextFast4),
      currentFastStreakUnder7s: nextFast7,
      fastStreakUnder7s: Math.max(base.fastStreakUnder7s, nextFast7),
      allusionCorrectCount: nextAllusion,
      litHistoryCorrectCount: nextLitHist
    });
  }

  function trackRoundCompletion(state = {}, event = {}) {
    const base = normalizeAchievementProgress(state);
    const correctCount = Math.max(0, toNum(event && event.correctCount));
    const totalAnswers = Math.max(0, toNum(event && event.totalAnswers));
    const durationSec = Math.max(0, toNum(event && event.durationSec));
    const explicitAvg = toNum(event && event.avgResponseTimeSec, 0);

    const accuracyPct = totalAnswers > 0
      ? Math.round((correctCount / totalAnswers) * 100)
      : toNum(event && event.accuracyPct, 0);
    const avgTimeSec = explicitAvg > 0
      ? explicitAvg
      : (totalAnswers > 0 && durationSec > 0 ? Number((durationSec / totalAnswers).toFixed(2)) : 0);

    const meetsThunderbolt =
      Boolean(event && event.fastHighAccuracyRoundCompleted) ||
      (totalAnswers >= 5 && avgTimeSec > 0 && avgTimeSec <= 4.0 && accuracyPct >= 90);

    return applyProgressSnapshot(state, {
      completedRoundAvgTimeSec: meetsThunderbolt
        ? (base.completedRoundAvgTimeSec > 0 ? Math.min(base.completedRoundAvgTimeSec, avgTimeSec || 4.0) : (avgTimeSec || 4.0))
        : base.completedRoundAvgTimeSec,
      completedRoundAccuracyPct: meetsThunderbolt
        ? Math.max(base.completedRoundAccuracyPct, accuracyPct || 90)
        : base.completedRoundAccuracyPct,
      fastHighAccuracyRoundCompleted: base.fastHighAccuracyRoundCompleted || meetsThunderbolt
    });
  }

  function trackDuelCompletion(state = {}, event = {}) {
    const base = normalizeAchievementProgress(state);
    const battleId = event && event.battleId ? String(event.battleId).trim() : "";

    if (battleId && base.processedDuelBattleIds.includes(battleId)) {
      return applyProgressSnapshot(state, {});
    }

    const won = Boolean(event && event.won);
    const totalQuestions = Math.max(0, toNum(event && event.totalQuestions));
    const correctCount = Math.max(0, toNum(event && event.correctCount));
    const accuracyPct = event && event.accuracyPct !== undefined
      ? Math.max(0, toNum(event.accuracyPct))
      : (totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0);

    const nextBattlesCompleted = base.duelBattlesCompleted + 1;
    const nextDuelWins = base.duelWins + (won ? 1 : 0);
    const nextCurrentWinStreak = won ? base.currentDuelWinStreak + 1 : 0;
    const nextBestWinStreak = Math.max(base.duelBestWinStreak, nextCurrentWinStreak);
    const nextBestAcc = Math.max(base.duelBestAccuracyPct, accuracyPct);
    const nextProcessedIds = battleId
      ? [...base.processedDuelBattleIds, battleId].slice(-200)
      : base.processedDuelBattleIds;

    return applyProgressSnapshot(state, {
      duelBattlesCompleted: nextBattlesCompleted,
      duelWins: nextDuelWins,
      currentDuelWinStreak: nextCurrentWinStreak,
      duelBestWinStreak: nextBestWinStreak,
      duelBestAccuracyPct: nextBestAcc,
      processedDuelBattleIds: nextProcessedIds
    });
  }

  const DEFAULT_KNIGHT_ID = "knight_squire";
  const ACCOUNT_STORAGE_PREFIX = "gv_ach_account_";

  function getAccountStorageKey(code) {
    const clean = String(code || "").trim();
    return clean ? `${ACCOUNT_STORAGE_PREFIX}${clean}` : "";
  }

  function resolveValidKnightId(candidateKnightId, unlockedAchievements) {
    const clean = String(candidateKnightId || "").trim();
    if (clean && isKnightUnlocked(clean, unlockedAchievements)) {
      return clean;
    }
    return DEFAULT_KNIGHT_ID;
  }

  function mergeSeenCardsMap(localSeen, remoteSeen) {
    const out = {};
    const absorb = (source) => {
      if (!source || typeof source !== "object") return;
      Object.keys(source).forEach((key) => {
        const vals = Array.isArray(source[key]) ? source[key] : [];
        if (!out[key]) out[key] = [];
        const seenSet = new Set(out[key].map((v) => String(v)));
        vals.forEach((v) => {
          const sv = String(v);
          if (!seenSet.has(sv)) {
            seenSet.add(sv);
            out[key].push(sv);
          }
        });
      });
    };
    absorb(localSeen);
    absorb(remoteSeen);
    return out;
  }

  function coerceProgressObject(input) {
    if (!input || typeof input !== "object") {
      return normalizeAchievementProgress({});
    }
    if (input.stats || input.achievementProgress || input.unlockedAchievements || input.code !== undefined) {
      return normalizeAchievementProgress(input);
    }
    return normalizeAchievementProgress({ progress: input });
  }

  function mergeAchievementProgress(localInput = {}, remoteInput = {}) {
    const a = coerceProgressObject(localInput);
    const b = coerceProgressObject(remoteInput);
    const activeDays = toUniqueList([...(a.activeDays || []), ...(b.activeDays || [])]).sort();
    const processedDuelBattleIds = toUniqueList([
      ...(a.processedDuelBattleIds || []),
      ...(b.processedDuelBattleIds || [])
    ]).slice(-200);

    const pickActiveStreak = (localVal, remoteVal, localTotal, remoteTotal) => {
      if (localTotal > remoteTotal) return localVal;
      if (remoteTotal > localTotal) return remoteVal;
      return Math.max(localVal, remoteVal);
    };

    let completedRoundAvgTimeSec = 0;
    if (a.completedRoundAvgTimeSec > 0 && b.completedRoundAvgTimeSec > 0) {
      completedRoundAvgTimeSec = Math.min(a.completedRoundAvgTimeSec, b.completedRoundAvgTimeSec);
    } else {
      completedRoundAvgTimeSec = a.completedRoundAvgTimeSec || b.completedRoundAvgTimeSec || 0;
    }

    return {
      duelBattlesCompleted: Math.max(a.duelBattlesCompleted, b.duelBattlesCompleted),
      duelWins: Math.max(a.duelWins, b.duelWins),
      duelBestAccuracyPct: Math.max(a.duelBestAccuracyPct, b.duelBestAccuracyPct),
      duelBestWinStreak: Math.max(a.duelBestWinStreak, b.duelBestWinStreak),
      currentDuelWinStreak: pickActiveStreak(
        a.currentDuelWinStreak,
        b.currentDuelWinStreak,
        a.duelBattlesCompleted,
        b.duelBattlesCompleted
      ),
      processedDuelBattleIds,
      currentCorrectStreak: pickActiveStreak(
        a.currentCorrectStreak,
        b.currentCorrectStreak,
        a.maxCorrectStreak,
        b.maxCorrectStreak
      ),
      maxCorrectStreak: Math.max(a.maxCorrectStreak, b.maxCorrectStreak),
      flashcardsSeenCount: Math.max(a.flashcardsSeenCount, b.flashcardsSeenCount),
      currentFastStreakUnder4s: pickActiveStreak(
        a.currentFastStreakUnder4s,
        b.currentFastStreakUnder4s,
        a.fastStreakUnder4s,
        b.fastStreakUnder4s
      ),
      fastStreakUnder4s: Math.max(a.fastStreakUnder4s, b.fastStreakUnder4s),
      currentFastStreakUnder7s: pickActiveStreak(
        a.currentFastStreakUnder7s,
        b.currentFastStreakUnder7s,
        a.fastStreakUnder7s,
        b.fastStreakUnder7s
      ),
      fastStreakUnder7s: Math.max(a.fastStreakUnder7s, b.fastStreakUnder7s),
      completedRoundAvgTimeSec,
      completedRoundAccuracyPct: Math.max(a.completedRoundAccuracyPct, b.completedRoundAccuracyPct),
      fastHighAccuracyRoundCompleted: Boolean(a.fastHighAccuracyRoundCompleted || b.fastHighAccuracyRoundCompleted),
      activeDays,
      activeDaysCount: Math.max(activeDays.length, a.activeDaysCount, b.activeDaysCount),
      allusionCorrectCount: Math.max(a.allusionCorrectCount, b.allusionCorrectCount),
      litHistoryCorrectCount: Math.max(a.litHistoryCorrectCount, b.litHistoryCorrectCount)
    };
  }

  function reconcileStudentCatalogState(student = {}) {
    const safeStudent = student && typeof student === "object" ? student : {};
    const safeStats = (safeStudent.stats && typeof safeStudent.stats === "object") ? safeStudent.stats : {};
    const combinedUnlockedAch = toUniqueList([
      ...(Array.isArray(safeStudent.unlockedAchievements) ? safeStudent.unlockedAchievements : []),
      ...(Array.isArray(safeStats.unlockedAchievements) ? safeStats.unlockedAchievements : [])
    ]);
    const mergedSeen = mergeSeenCardsMap(safeStudent.seenCards, safeStats.seenCards);
    const snap = applyProgressSnapshot(
      Object.assign({}, safeStudent, {
        seenCards: mergedSeen,
        unlockedAchievements: combinedUnlockedAch,
        stats: safeStats
      }),
      {}
    );
    const candidateKnight = safeStudent.knightId || safeStats.knightId;
    const validKnightId = resolveValidKnightId(candidateKnight, snap.unlockedAchievements);
    const reconciledStats = Object.assign({}, snap.nextState.stats, {
      knightId: validKnightId
    });
    if (Object.keys(mergedSeen).length > 0) {
      reconciledStats.seenCards = mergedSeen;
    }
    return Object.assign({}, snap.nextState, {
      knightId: validKnightId,
      stats: reconciledStats
    });
  }

  function mergeStudentCatalogData(localStudent, remoteStudent) {
    if (!localStudent && !remoteStudent) {
      return reconcileStudentCatalogState({});
    }
    if (!localStudent) {
      return reconcileStudentCatalogState(remoteStudent);
    }
    if (!remoteStudent) {
      return reconcileStudentCatalogState(localStudent);
    }

    const localCode = localStudent.code !== undefined && localStudent.code !== null ? String(localStudent.code).trim() : "";
    const remoteCode = remoteStudent.code !== undefined && remoteStudent.code !== null ? String(remoteStudent.code).trim() : "";
    // Strict account isolation: never merge records belonging to different student codes.
    if (localCode && remoteCode && localCode !== remoteCode) {
      return reconcileStudentCatalogState(remoteStudent);
    }

    const localStats = (localStudent.stats && typeof localStudent.stats === "object") ? localStudent.stats : {};
    const remoteStats = (remoteStudent.stats && typeof remoteStudent.stats === "object") ? remoteStudent.stats : {};

    const mergedProgress = mergeAchievementProgress(localStudent, remoteStudent);
    const mergedAch = toUniqueList([
      ...(Array.isArray(localStudent.unlockedAchievements) ? localStudent.unlockedAchievements : []),
      ...(Array.isArray(localStats.unlockedAchievements) ? localStats.unlockedAchievements : []),
      ...(Array.isArray(remoteStudent.unlockedAchievements) ? remoteStudent.unlockedAchievements : []),
      ...(Array.isArray(remoteStats.unlockedAchievements) ? remoteStats.unlockedAchievements : [])
    ]);
    const mergedLegacyAch = toUniqueList([
      ...(Array.isArray(localStudent.achievements) ? localStudent.achievements : []),
      ...(Array.isArray(remoteStudent.achievements) ? remoteStudent.achievements : [])
    ]);
    const mergedSeenCards = mergeSeenCardsMap(
      mergeSeenCardsMap(localStudent.seenCards, localStats.seenCards),
      mergeSeenCardsMap(remoteStudent.seenCards, remoteStats.seenCards)
    );
    const mergedCompletedStages = toUniqueList([
      ...(Array.isArray(localStudent.completedStages) ? localStudent.completedStages : []),
      ...(Array.isArray(remoteStudent.completedStages) ? remoteStudent.completedStages : [])
    ]);

    const mergeStagePerfMaps = (...maps) => {
      const merged = {};
      maps.forEach(src => {
        if (!src || typeof src !== "object") return;
        Object.keys(src).forEach(stageKey => {
          const entry = src[stageKey];
          if (!entry || typeof entry !== "object") return;
          const prev = merged[stageKey];
          if (!prev) {
            merged[stageKey] = Object.assign({}, entry);
            return;
          }
          const prevTime = (typeof prev.bestTimeSec === "number" && prev.bestTimeSec > 0 && prev.bestTimeSec < 9999) ? prev.bestTimeSec : 9999;
          const curTime = (typeof entry.bestTimeSec === "number" && entry.bestTimeSec > 0 && entry.bestTimeSec < 9999) ? entry.bestTimeSec : 9999;
          const prevAt = prev.completedAt ? Date.parse(prev.completedAt) || 0 : 0;
          const curAt = entry.completedAt ? Date.parse(entry.completedAt) || 0 : 0;
          const latest = curAt >= prevAt ? entry : prev;
          merged[stageKey] = Object.assign({}, prev, entry, {
            attempts: Math.max(toNum(prev.attempts), toNum(entry.attempts)),
            losses: Math.max(toNum(prev.losses), toNum(entry.losses)),
            flawless: Boolean(prev.flawless || entry.flawless),
            bestStageScore: Math.max(toNum(prev.bestStageScore), toNum(entry.bestStageScore)),
            bestTimeSec: Math.min(prevTime, curTime),
            score: Math.max(toNum(prev.score), toNum(entry.score), toNum(latest.score)),
            accuracy: latest.accuracy !== undefined ? latest.accuracy : prev.accuracy,
            timeSec: latest.timeSec !== undefined ? latest.timeSec : prev.timeSec,
            completedAt: latest.completedAt || prev.completedAt || entry.completedAt
          });
        });
      });
      return merged;
    };

    const mergedStagePerformance = mergeStagePerfMaps(
      localStudent.stagePerformance,
      localStats.stagePerformance,
      remoteStudent.stagePerformance,
      remoteStats.stagePerformance
    );

    const mergeMapObjects = (a, b, mergeEntry) => {
      const out = {};
      [a, b].forEach(obj => {
        if (!obj || typeof obj !== "object") return;
        Object.keys(obj).forEach(k => {
          out[k] = out[k] !== undefined ? mergeEntry(out[k], obj[k]) : obj[k];
        });
      });
      return out;
    };

    const mergedRankedAttempts = mergeMapObjects(
      localStudent.rankedAttempts,
      remoteStudent.rankedAttempts,
      (prev, cur) => {
        if (!prev || typeof prev !== "object") return cur;
        if (!cur || typeof cur !== "object") return prev;
        return toNum(cur.score) > toNum(prev.score) ? cur : prev;
      }
    );

    const mergedMistakes = mergeMapObjects(
      localStudent.mistakes,
      remoteStudent.mistakes,
      (prev, cur) => Math.max(toNum(prev), toNum(cur))
    );

    const prelimEval = evaluateAchievementsAndKnights(
      { unlockedAchievements: mergedAch, seenCards: mergedSeenCards },
      mergedProgress
    );
    const localKnight = String(localStudent.knightId || localStats.knightId || "").trim();
    const remoteKnight = String(remoteStudent.knightId || remoteStats.knightId || "").trim();
    const localKnightValid = localKnight && isKnightUnlocked(localKnight, prelimEval.unlockedAchievements);
    const remoteKnightValid = remoteKnight && isKnightUnlocked(remoteKnight, prelimEval.unlockedAchievements);

    let chosenKnightId = DEFAULT_KNIGHT_ID;
    if (localKnightValid && localKnight !== DEFAULT_KNIGHT_ID) {
      chosenKnightId = localKnight;
    } else if (remoteKnightValid && remoteKnight !== DEFAULT_KNIGHT_ID) {
      chosenKnightId = remoteKnight;
    } else if (localKnightValid) {
      chosenKnightId = localKnight;
    } else if (remoteKnightValid) {
      chosenKnightId = remoteKnight;
    }

    const mergedStats = Object.assign({}, localStats, remoteStats, {
      grade: remoteStudent.grade || remoteStats.grade || localStudent.grade || localStats.grade || "10",
      stagePerformance: mergedStagePerformance,
      totalLosses: Math.max(toNum(localStudent.totalLosses, toNum(localStats.totalLosses)), toNum(remoteStudent.totalLosses, toNum(remoteStats.totalLosses))),
      totalAttempts: Math.max(toNum(localStudent.totalAttempts, toNum(localStats.totalAttempts)), toNum(remoteStudent.totalAttempts, toNum(remoteStats.totalAttempts))),
      flawlessClears: Math.max(toNum(localStudent.flawlessClears, toNum(localStats.flawlessClears)), toNum(remoteStudent.flawlessClears, toNum(remoteStats.flawlessClears))),
      achievementProgress: mergedProgress,
      unlockedAchievements: prelimEval.unlockedAchievements,
      unlockedKnights: prelimEval.unlockedKnights,
      knightId: chosenKnightId,
      seenCards: mergedSeenCards
    });

    const combined = Object.assign({}, localStudent, remoteStudent, {
      xp: Math.max(toNum(localStudent.xp), toNum(remoteStudent.xp)),
      completedStages: mergedCompletedStages,
      achievements: mergedLegacyAch,
      seenCards: mergedSeenCards,
      stagePerformance: mergedStagePerformance,
      rankedAttempts: mergedRankedAttempts,
      mistakes: mergedMistakes,
      totalLosses: mergedStats.totalLosses,
      totalAttempts: mergedStats.totalAttempts,
      flawlessClears: mergedStats.flawlessClears,
      unlockedAchievements: prelimEval.unlockedAchievements,
      unlockedKnights: prelimEval.unlockedKnights,
      knightId: chosenKnightId,
      stats: mergedStats
    });

    return reconcileStudentCatalogState(combined);
  }

  function resolveStorage(storage) {
    if (storage && typeof storage.getItem === "function" && typeof storage.setItem === "function") {
      return storage;
    }
    try {
      if (typeof globalThis !== "undefined" && globalThis.localStorage) {
        return globalThis.localStorage;
      }
    } catch (_) {}
    return null;
  }

  function saveAccountCatalogToStorage(student, storage) {
    const store = resolveStorage(storage);
    const code = student && student.code !== undefined && student.code !== null ? String(student.code).trim() : "";
    const key = getAccountStorageKey(code);
    if (!store || !key) return null;

    const reconciled = reconcileStudentCatalogState(student);
    const payload = {
      code,
      knightId: reconciled.knightId,
      unlockedAchievements: reconciled.unlockedAchievements,
      unlockedKnights: reconciled.unlockedKnights,
      achievementProgress: reconciled.stats.achievementProgress,
      seenCards: (reconciled.seenCards && typeof reconciled.seenCards === "object")
        ? reconciled.seenCards
        : (reconciled.stats.seenCards || {}),
      updatedAt: Date.now()
    };
    try {
      store.setItem(key, JSON.stringify(payload));
    } catch (_) {}
    return payload;
  }

  function loadAccountCatalogFromStorage(code, storage) {
    const store = resolveStorage(storage);
    const cleanCode = String(code || "").trim();
    const key = getAccountStorageKey(cleanCode);
    if (!store || !key) return null;

    try {
      const raw = store.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return null;
      if (String(parsed.code || "").trim() !== cleanCode) return null;
      return reconcileStudentCatalogState({
        code: cleanCode,
        knightId: parsed.knightId,
        unlockedAchievements: parsed.unlockedAchievements,
        unlockedKnights: parsed.unlockedKnights,
        seenCards: parsed.seenCards,
        stats: {
          achievementProgress: parsed.achievementProgress,
          unlockedAchievements: parsed.unlockedAchievements,
          unlockedKnights: parsed.unlockedKnights,
          knightId: parsed.knightId,
          seenCards: parsed.seenCards
        }
      });
    } catch (_) {
      return null;
    }
  }

  function clearAccountCatalogFromStorage(code, storage) {
    const store = resolveStorage(storage);
    const key = getAccountStorageKey(code);
    if (!store || !key || typeof store.removeItem !== "function") return;
    try {
      store.removeItem(key);
    } catch (_) {}
  }

  const KNIGHT_APPEARANCES = Object.freeze({
    knight_squire: Object.freeze({
      id: "knight_squire",
      displayName: "نگهبان پایه",
      title: "شوالیه تازه‌کار",
      accentColor: "#e2c081",
      glowColor: "rgba(226, 192, 129, 0.35)",
      crestIcon: "ic-helmet",
      spriteUrl: "assets/redesign/sprites/knight_x2.webp",
      previewUrl: "assets/knights/portraits/portrait_13_dark_hooded.png",
      fallbackSpriteUrl: "assets/sprites/spr_knight_idle.png",
      fallbackPortraitUrl: "assets/redesign/sprites/frames/knight_r1_c1.png",
      spriteMeta: Object.freeze({ cell_w: 140, cell_h: 126, floor_y: 124, cols: 4, rows: 4 }),
      spriteFilter: "none"
    }),
    knight_warden: Object.freeze({
      id: "knight_warden",
      displayName: "دژبان",
      title: "محافظ دروازه",
      accentColor: "#d6c3a5",
      glowColor: "rgba(214, 195, 165, 0.38)",
      crestIcon: "ic-castle",
      spriteUrl: "assets/knights/sheets/05_tan_cloak_sheet.png",
      previewUrl: "assets/knights/portraits/portrait_05_tan_cloak.png",
      fallbackSpriteUrl: "assets/redesign/sprites/knight_x2.webp",
      fallbackPortraitUrl: "assets/redesign/sprites/frames/knight_r1_c1.png",
      spriteMeta: Object.freeze({ cell_w: 126, cell_h: 126, floor_y: 124, cols: 4, rows: 4 }),
      spriteFilter: "none"
    }),
    knight_lancer: Object.freeze({
      id: "knight_lancer",
      displayName: "نیزه‌دار",
      title: "سوار صف",
      accentColor: "#d98a85",
      glowColor: "rgba(217, 138, 133, 0.38)",
      crestIcon: "ic-flag",
      spriteUrl: "assets/knights/sheets/04_red_crest_sheet.png",
      previewUrl: "assets/knights/portraits/portrait_04_red_crest.png",
      fallbackSpriteUrl: "assets/redesign/sprites/knight_x2.webp",
      fallbackPortraitUrl: "assets/redesign/sprites/frames/knight_r1_c1.png",
      spriteMeta: Object.freeze({ cell_w: 126, cell_h: 126, floor_y: 124, cols: 4, rows: 4 }),
      spriteFilter: "none"
    }),
    knight_paladin: Object.freeze({
      id: "knight_paladin",
      displayName: "سپردار",
      title: "پاسدار قلعه",
      accentColor: "#f3c16f",
      glowColor: "rgba(243, 193, 111, 0.42)",
      crestIcon: "ic-shield",
      spriteUrl: "assets/knights/sheets/08_crusader_sheet.png",
      previewUrl: "assets/knights/portraits/portrait_08_crusader.png",
      fallbackSpriteUrl: "assets/redesign/sprites/knight_x2.webp",
      fallbackPortraitUrl: "assets/redesign/sprites/frames/knight_r1_c1.png",
      spriteMeta: Object.freeze({ cell_w: 126, cell_h: 126, floor_y: 124, cols: 4, rows: 4 }),
      spriteFilter: "none"
    }),
    knight_ranger: Object.freeze({
      id: "knight_ranger",
      displayName: "دیده‌بان",
      title: "پیشتاز برج",
      accentColor: "#6fb8a8",
      glowColor: "rgba(111, 184, 168, 0.38)",
      crestIcon: "ic-target",
      spriteUrl: "assets/knights/sheets/09_scout_sheet.png",
      previewUrl: "assets/knights/portraits/portrait_09_scout.png",
      fallbackSpriteUrl: "assets/redesign/sprites/knight_x2.webp",
      fallbackPortraitUrl: "assets/redesign/sprites/frames/knight_r1_c1.png",
      spriteMeta: Object.freeze({ cell_w: 126, cell_h: 126, floor_y: 124, cols: 4, rows: 4 }),
      spriteFilter: "none"
    }),
    knight_sage: Object.freeze({
      id: "knight_sage",
      displayName: "حکیم واژه",
      title: "پژوهنده ادب",
      accentColor: "#a7b48a",
      glowColor: "rgba(167, 180, 138, 0.4)",
      crestIcon: "ic-quill",
      spriteUrl: "assets/knights/sheets/06_horned_sheet.png",
      previewUrl: "assets/knights/portraits/portrait_06_horned.png",
      fallbackSpriteUrl: "assets/redesign/sprites/knight_x2.webp",
      fallbackPortraitUrl: "assets/redesign/sprites/frames/knight_r1_c1.png",
      spriteMeta: Object.freeze({ cell_w: 126, cell_h: 126, floor_y: 124, cols: 4, rows: 4 }),
      spriteFilter: "none"
    }),
    knight_chevalier: Object.freeze({
      id: "knight_chevalier",
      displayName: "شهسوار",
      title: "قهرمان دوئل",
      accentColor: "#e86a5e",
      glowColor: "rgba(232, 106, 94, 0.5)",
      crestIcon: "ic-swords",
      spriteUrl: "assets/knights/sheets/10_crimson_king_sheet.png",
      previewUrl: "assets/knights/portraits/portrait_10_crimson_king.png",
      fallbackSpriteUrl: "assets/redesign/sprites/knight_x2.webp",
      fallbackPortraitUrl: "assets/redesign/sprites/frames/knight_r1_c1.png",
      spriteMeta: Object.freeze({ cell_w: 126, cell_h: 126, floor_y: 124, cols: 4, rows: 4 }),
      spriteFilter: "none"
    }),
    knight_flawless: Object.freeze({
      id: "knight_flawless",
      displayName: "بی‌نقص",
      title: "فرمانروای استریک",
      accentColor: "#7ec4e8",
      glowColor: "rgba(126, 196, 232, 0.48)",
      crestIcon: "ic-crown",
      spriteUrl: "assets/knights/sheets/07_crown_blue_sheet.png",
      previewUrl: "assets/knights/portraits/portrait_07_crown_blue.png",
      fallbackSpriteUrl: "assets/redesign/sprites/knight_x2.webp",
      fallbackPortraitUrl: "assets/redesign/sprites/frames/knight_r1_c1.png",
      spriteMeta: Object.freeze({ cell_w: 126, cell_h: 126, floor_y: 124, cols: 4, rows: 4 }),
      spriteFilter: "none"
    }),
    knight_scribe: Object.freeze({
      id: "knight_scribe",
      displayName: "کتیبه‌دار",
      title: "نگهبان کتیبه‌ها",
      accentColor: "#6bb8e8",
      glowColor: "rgba(107, 184, 232, 0.45)",
      crestIcon: "ic-scroll",
      spriteUrl: "assets/knights/sheets/02_book_sheet.png",
      previewUrl: "assets/knights/portraits/portrait_02_book.png",
      fallbackSpriteUrl: "assets/redesign/sprites/knight_x2.webp",
      fallbackPortraitUrl: "assets/redesign/sprites/frames/knight_r1_c1.png",
      spriteMeta: Object.freeze({ cell_w: 126, cell_h: 126, floor_y: 124, cols: 4, rows: 4 }),
      spriteFilter: "none"
    }),
    knight_thunder: Object.freeze({
      id: "knight_thunder",
      displayName: "آذرخش",
      title: "شوالیه صاعقه",
      accentColor: "#fbbf24",
      glowColor: "rgba(251, 191, 36, 0.5)",
      crestIcon: "ic-bolt",
      spriteUrl: "assets/knights/sheets/01_lightning_sheet.png",
      previewUrl: "assets/knights/portraits/portrait_01_lightning.png",
      fallbackSpriteUrl: "assets/redesign/sprites/knight_x2.webp",
      fallbackPortraitUrl: "assets/redesign/sprites/frames/knight_r1_c1.png",
      spriteMeta: Object.freeze({ cell_w: 126, cell_h: 126, floor_y: 124, cols: 4, rows: 4 }),
      spriteFilter: "none"
    }),
    knight_immortal: Object.freeze({
      id: "knight_immortal",
      displayName: "جاودان",
      title: "پاسدار همیشگی",
      accentColor: "#df8258",
      glowColor: "rgba(223, 130, 88, 0.48)",
      crestIcon: "ic-flame",
      spriteUrl: "assets/knights/sheets/03_orange_stripe_sheet.png",
      previewUrl: "assets/knights/portraits/portrait_03_orange_stripe.png",
      fallbackSpriteUrl: "assets/redesign/sprites/knight_x2.webp",
      fallbackPortraitUrl: "assets/redesign/sprites/frames/knight_r1_c1.png",
      spriteMeta: Object.freeze({ cell_w: 126, cell_h: 126, floor_y: 124, cols: 4, rows: 4 }),
      spriteFilter: "none"
    }),
    knight_twofaced: Object.freeze({
      id: "knight_twofaced",
      displayName: "دوچهره",
      title: "استاد ایهام و کنایه",
      accentColor: "#a78bfa",
      glowColor: "rgba(167, 139, 250, 0.48)",
      crestIcon: "ic-eye",
      spriteUrl: "assets/knights/sheets/11_purple_winged_sheet.png",
      previewUrl: "assets/knights/portraits/portrait_11_purple_winged.png",
      fallbackSpriteUrl: "assets/redesign/sprites/knight_x2.webp",
      fallbackPortraitUrl: "assets/redesign/sprites/frames/knight_r1_c1.png",
      spriteMeta: Object.freeze({ cell_w: 126, cell_h: 126, floor_y: 124, cols: 4, rows: 4 }),
      spriteFilter: "none"
    }),
    knight_ancient: Object.freeze({
      id: "knight_ancient",
      displayName: "باستانی",
      title: "حکیم تاریخ ادب",
      accentColor: "#9bc4b7",
      glowColor: "rgba(155, 196, 183, 0.45)",
      crestIcon: "ic-hourglass",
      spriteUrl: "assets/knights/sheets/12_mossy_sheet.png",
      previewUrl: "assets/knights/portraits/portrait_12_mossy.png",
      fallbackSpriteUrl: "assets/redesign/sprites/knight_x2.webp",
      fallbackPortraitUrl: "assets/redesign/sprites/frames/knight_r1_c1.png",
      spriteMeta: Object.freeze({ cell_w: 126, cell_h: 126, floor_y: 124, cols: 4, rows: 4 }),
      spriteFilter: "none"
    })
  });

  const MILESTONE_DISPLAY_TITLES = Object.freeze({
    "توقفناپذیر": "توقف‌ناپذیر",
    "بیخطا": "بی‌خطا",
    "برقآسا": "برق‌آسا",
    "هممسیر": "هم‌مسیر"
  });

  function getKnightAppearance(knightId) {
    const clean = String(knightId || "").trim();
    return KNIGHT_APPEARANCES[clean] || KNIGHT_APPEARANCES[DEFAULT_KNIGHT_ID];
  }

  function getAchievementProgressMetricView(achievement, progress, unlockedSet) {
    const unlocked = unlockedSet.has(achievement.id);
    const targetValue = Math.max(1, toNum(achievement.target, 1));
    let currentValue = 0;

    if (achievement.id === "speed_thunderbolt") {
      currentValue = unlocked ? 1 : 0;
    } else if (achievement.id === "duel_chevalier") {
      currentValue = unlocked
        ? Math.max(86, toNum(progress.duelBestAccuracyPct))
        : Math.min(85, toNum(progress.duelBestAccuracyPct));
    } else {
      currentValue = Math.max(0, toNum(progress[achievement.metric]));
    }

    const clampedCurrent = Math.min(targetValue, currentValue);
    const progressPct = unlocked ? 100 : Math.max(0, Math.min(99, Math.round((clampedCurrent / targetValue) * 100)));

    let unitSuffix = "";
    if (achievement.id === "duel_chevalier") {
      unitSuffix = "٪";
    }

    return {
      currentValue: unlocked ? Math.max(clampedCurrent, targetValue) : clampedCurrent,
      rawCurrentValue: currentValue,
      targetValue,
      progressPct,
      unitSuffix
    };
  }

  function getProfileCatalogSummary(student = {}) {
    const reconciled = reconcileStudentCatalogState(student || {});
    const progress = (reconciled.stats && reconciled.stats.achievementProgress) || normalizeAchievementProgress({});
    const unlockedAchSet = new Set(reconciled.unlockedAchievements || []);
    const activeKnightId = resolveValidKnightId(reconciled.knightId, unlockedAchSet);
    const activeKnightDef = getKnightById(activeKnightId) || STANDARD_KNIGHTS[0];
    const activeKnightAppearance = getKnightAppearance(activeKnightId);

    const sections = ACHIEVEMENT_SECTIONS.map((sec) => {
      const milestones = ACHIEVEMENTS_CATALOG
        .filter((a) => a.sectionId === sec.id)
        .map((a) => {
          const unlocked = unlockedAchSet.has(a.id);
          const metricView = getAchievementProgressMetricView(a, progress, unlockedAchSet);
          return {
            id: a.id,
            sectionId: a.sectionId,
            tier: a.tier,
            title: a.title,
            displayTitle: MILESTONE_DISPLAY_TITLES[a.title] || a.title,
            description: a.description,
            metric: a.metric,
            target: a.target,
            unlocked,
            currentValue: metricView.currentValue,
            rawCurrentValue: metricView.rawCurrentValue,
            targetValue: metricView.targetValue,
            progressPct: metricView.progressPct,
            unitSuffix: metricView.unitSuffix
          };
        });

      const completedCount = milestones.filter((m) => m.unlocked).length;
      const knightUnlocked = isKnightUnlocked(sec.rewardKnightId, unlockedAchSet);
      const rewardKnightAppearance = getKnightAppearance(sec.rewardKnightId);
      const rewardKnightDef = getKnightById(sec.rewardKnightId);

      return {
        id: sec.id,
        title: sec.title,
        subtitle: sec.subtitle,
        completedCount,
        total: milestones.length,
        knightUnlocked,
        rewardKnight: {
          id: sec.rewardKnightId,
          name: sec.rewardKnightName,
          displayName: rewardKnightAppearance.displayName,
          title: (rewardKnightDef && rewardKnightDef.title) || rewardKnightAppearance.title,
          unlocked: knightUnlocked,
          selected: activeKnightId === sec.rewardKnightId,
          appearance: rewardKnightAppearance
        },
        milestones
      };
    });

    const sectionLookup = new Map(sections.map((s) => [s.id, s]));

    const knights = KNIGHT_ROSTER.map((k) => {
      const appearance = getKnightAppearance(k.id);
      const unlocked = isKnightUnlocked(k.id, unlockedAchSet);
      const secSummary = k.sectionId ? sectionLookup.get(k.sectionId) : null;
      const lockReason = !unlocked && secSummary
        ? `تکمیل همه ۳ نشان بخش «${secSummary.title}» (${secSummary.completedCount}/${secSummary.total})`
        : "";
      return {
        id: k.id,
        name: k.name,
        displayName: appearance.displayName,
        title: appearance.title || k.title,
        unlockType: k.unlockType,
        unlockedByDefault: Boolean(k.unlockedByDefault),
        sectionId: k.sectionId,
        sectionTitle: secSummary ? secSummary.title : null,
        sectionCompletedCount: secSummary ? secSummary.completedCount : null,
        sectionTotal: secSummary ? secSummary.total : null,
        unlocked,
        selected: activeKnightId === k.id,
        lockReason,
        appearance
      };
    });

    return {
      activeKnightId,
      activeKnight: Object.assign({}, activeKnightDef, {
        displayName: activeKnightAppearance.displayName,
        appearance: activeKnightAppearance
      }),
      knights,
      standardKnights: knights.filter((k) => k.unlockType === "standard"),
      rewardKnights: knights.filter((k) => k.unlockType === "section_completion"),
      sections,
      progress,
      unlockedAchievements: reconciled.unlockedAchievements,
      unlockedKnights: reconciled.unlockedKnights,
      totalUnlockedAchievements: unlockedAchSet.size,
      totalAchievements: ACHIEVEMENTS_CATALOG.length,
      totalCompletedSections: sections.filter((s) => s.knightUnlocked).length,
      totalSections: sections.length,
      totalUnlockedKnights: knights.filter((k) => k.unlocked).length,
      totalKnights: knights.length
    };
  }

  function selectStudentKnight(student = {}, targetKnightId) {
    const reconciled = reconcileStudentCatalogState(student || {});
    const cleanTarget = String(targetKnightId || "").trim();
    const targetDef = getKnightById(cleanTarget);

    if (!targetDef) {
      return {
        ok: false,
        reason: "invalid_knight",
        message: "شوالیه انتخاب‌شده در فهرست وجود ندارد.",
        knightId: reconciled.knightId
      };
    }

    if (!isKnightUnlocked(cleanTarget, reconciled.unlockedAchievements)) {
      const sec = targetDef.sectionId ? getSectionById(targetDef.sectionId) : null;
      const appearance = getKnightAppearance(cleanTarget);
      const secTitle = sec ? sec.title : "مربوطه";
      return {
        ok: false,
        reason: "locked",
        requiredSectionId: targetDef.sectionId,
        requiredSectionTitle: secTitle,
        message: `شوالیه «${appearance.displayName}» قفل است؛ برای آزادسازی، هر ۳ نشان بخش «${secTitle}» را کامل کنید.`,
        knightId: reconciled.knightId
      };
    }

    const updatedStats = Object.assign({}, reconciled.stats || {}, {
      knightId: cleanTarget
    });
    const nextState = Object.assign({}, reconciled, {
      knightId: cleanTarget,
      stats: updatedStats
    });
    return {
      ok: true,
      knightId: cleanTarget,
      knight: targetDef,
      appearance: getKnightAppearance(cleanTarget),
      nextState
    };
  }

  return {
    DEFAULT_KNIGHT_ID,
    ACCOUNT_STORAGE_PREFIX,
    STANDARD_KNIGHTS,
    REWARD_KNIGHTS,
    KNIGHT_ROSTER,
    KNIGHT_APPEARANCES,
    ACHIEVEMENT_SECTIONS,
    ACHIEVEMENTS_CATALOG,
    normalizeAchievementProgress,
    formatDateKey,
    classifyQuestionTopic,
    getSectionById,
    getAchievementById,
    getKnightById,
    getKnightAppearance,
    getStandardKnightIds,
    isSectionCompleted,
    getUnlockedSectionKnights,
    isKnightUnlocked,
    evaluateAchievementsAndKnights,
    applyProgressSnapshot,
    trackActiveDay,
    trackFlashcardSeen,
    trackQuizAnswer,
    trackRoundCompletion,
    trackDuelCompletion,
    getAccountStorageKey,
    resolveValidKnightId,
    mergeAchievementProgress,
    reconcileStudentCatalogState,
    mergeStudentCatalogData,
    saveAccountCatalogToStorage,
    loadAccountCatalogFromStorage,
    clearAccountCatalogFromStorage,
    getProfileCatalogSummary,
    selectStudentKnight
  };
});
