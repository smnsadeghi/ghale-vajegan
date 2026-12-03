/**
 * QuizBattle - Two-Player Quiz Battle Engine («بتل کوییز ۲ نفره»)
 * Deterministic seeded 2-player battles with fair questions, accuracy tracking, and sync.
 * Ghale Vajegan (شوالیه واژه‌ها)
 */

(function (root, factory) {
  if (typeof define === "function" && define.amd) {
    define([], factory);
  } else if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.QuizBattle = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : typeof window !== "undefined" ? window : this, function () {
  "use strict";

  const STORAGE_KEY = "gv_quiz_battles";

  // Fallback questions for headless test environments or offline initial boots
  const FALLBACK_BANK = [
    { word: "سفینه", correct: "کشتی", distractors: ["هواپیما", "قایق بادبانی", "سفره"], tag: "واژه" },
    { word: "کفایت", correct: "بسندگی و شایستگی", distractors: ["کمبود", "زیاده‌روی", "ناتوانی"], tag: "واژه" },
    { word: "مونس", correct: "همدم و انس‌گرفته", distractors: ["دشمن", "بیگانه", "سرگردان"], tag: "واژه" },
    { word: "التفات", correct: "توجه و نگاه محبت‌آمیز", distractors: ["بی‌اعتنایی", "انکار", "فراموشی"], tag: "واژه" },
    { word: "حاذق", correct: "چیره‌دست و ماهر", distractors: ["تازه‌کار", "ناتوان", "سست"], tag: "واژه" },
    { word: "ضایع", correct: "تباه و تلف‌شده", distractors: ["سالم", "ماندگار", "ارزشمند"], tag: "واژه" },
    { word: "مستغنی", correct: "بی‌نیاز و توانگر", distractors: ["نیازمند", "محتاج", "فقیر"], tag: "واژه" },
    { word: "مولَع", correct: "حریص و بسیار آزمند", distractors: ["سیرچشم", "بی‌میل", "گریزان"], tag: "واژه" },
    { word: "دست دراز کردن", correct: "تقاضا و خواهش کردن", distractors: ["سلام کردن", "کتک زدن", "فرار کردن"], tag: "کنایه" },
    { word: "پنبه در گوش کردن", correct: "نادیده گرفتن سخن و پند", distractors: ["خوابیدن", "درمان گوش‌درد", "شرمنده شدن"], tag: "کنایه" },
    { word: "آب در هاون کوبیدن", correct: "کار بیهوده و بی‌فایده انجام دادن", distractors: ["صبر و شکیبایی", "خستگی‌ناپذیری", "کسب دانش"], tag: "کنایه" },
    { word: "گلستان", correct: "سعدی شیرازی", distractors: ["حافظ", "فردوسی", "مولوی"], tag: "تاریخ ادبیات" },
    { word: "شاهنامه", correct: "ابوالقاسم فردوسی", distractors: ["سعدی", "نظامی", "عطار"], tag: "تاریخ ادبیات" },
    { word: "مثنوی معنوی", correct: "جلال‌الدین محمد بلخی (مولوی)", distractors: ["سنایی", "عطار", "نظامی"], tag: "تاریخ ادبیات" },
    { word: "منطق‌الطیر", correct: "فریدالدین عطار نیشابوری", distractors: ["مولوی", "سعدی", "جامی"], tag: "تاریخ ادبیات" }
  ];

  /**
   * Mulberry32 Deterministic 32-bit PRNG
   * Guarantees identical sequence of numbers for both players given the same integer seed.
   */
  function createPrng(seed) {
    let s = Number(seed) >>> 0;
    if (!s || isNaN(s)) s = 1337;
    return function () {
      s |= 0;
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Deterministic Fisher-Yates array shuffle with seeded PRNG
   */
  function shuffleWithPrng(array, prng) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(prng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  /**
   * Generates a 6-digit deterministic integer seed
   */
  function generateBattleSeed() {
    return Math.floor(100000 + Math.random() * 900000);
  }

  /**
   * Generates a short, readable 6-character battle code (e.g. B58392)
   */
  function generateBattleCode() {
    return "B" + Math.floor(10000 + Math.random() * 90000);
  }

  /**
   * Extracts pool of cards from curriculum bank or fallbacks
   */
  function extractCurriculumCards(grade, bank) {
    const targetBank = bank || (typeof window !== "undefined" && window.CURRICULUM_BANK) || (typeof globalThis !== "undefined" && globalThis.CURRICULUM_BANK) || null;
    const cards = [];
    const gBank = targetBank && targetBank[String(grade)];

    if (gBank) {
      const pushCard = (c, defaultTag) => {
        if (c && c.word && (c.correct || (Array.isArray(c.meanings) && c.meanings[0]))) {
          cards.push({
            word: c.word,
            correct: c.correct || c.meanings[0],
            tag: c.tag || defaultTag,
            distractors: Array.isArray(c.meanings) && c.meanings.length > 1 ? c.meanings.slice(1) : []
          });
        }
      };

      [
        ["world1_vocab", "واژه"],
        ["world2_kenayeh_iham", "کنایه"],
        ["world3_history", "تاریخ ادبیات"]
      ].forEach(([key, tag]) => {
        if (Array.isArray(gBank[key])) {
          gBank[key].forEach(c => pushCard(c, tag));
        }
      });

      if (cards.length === 0 && gBank.worlds) {
        Object.keys(gBank.worlds).forEach(wKey => {
          const w = gBank.worlds[wKey];
          if (Array.isArray(w.cards)) {
            const tag = Number(wKey) === 2 ? "کنایه" : Number(wKey) === 3 ? "تاریخ ادبیات" : "واژه";
            w.cards.forEach(c => pushCard(c, tag));
          }
        });
      }
    }

    if (cards.length >= 8) {
      return cards;
    }
    return FALLBACK_BANK;
  }

  /**
   * Generates a deterministic list of quiz questions from seed and grade
   */
  function generateBattleQuestions({ seed, grade = "10", count = 10, bank = null }) {
    const prng = createPrng(seed);
    const pool = extractCurriculumCards(grade, bank);
    const shuffledPool = shuffleWithPrng(pool, prng);

    const selectedCards = [];
    const usedWords = new Set();

    for (let i = 0; i < shuffledPool.length && selectedCards.length < count; i++) {
      const item = shuffledPool[i];
      if (!usedWords.has(item.word)) {
        usedWords.add(item.word);
        selectedCards.push(item);
      }
    }

    // If pool is small, allow repeat with index suffix
    let fillIdx = 0;
    while (selectedCards.length < count && pool.length > 0) {
      selectedCards.push({ ...pool[fillIdx % pool.length] });
      fillIdx++;
    }

    // All available distinct answers in the pool for distractor picking
    const allAnswers = Array.from(new Set(pool.map(c => c.correct).filter(Boolean)));

    const questions = selectedCards.map((card, idx) => {
      const correctAns = card.correct;
      // Pick 3 distinct distractors different from correct answer
      const availableDistractors = allAnswers.filter(a => a !== correctAns);
      const shuffledDistractors = shuffleWithPrng(availableDistractors, prng);
      let pickedDistractors = shuffledDistractors.slice(0, 3);

      if (pickedDistractors.length < 3) {
        const backup = ["گزینه نادرست ۱", "گزینه نادرست ۲", "گزینه نادرست ۳"];
        while (pickedDistractors.length < 3) {
          pickedDistractors.push(backup[pickedDistractors.length]);
        }
      }

      // 4 options: 1 correct + 3 distractors, shuffled with PRNG
      const rawOptions = [correctAns, ...pickedDistractors];
      const finalOptions = shuffleWithPrng(rawOptions, prng);

      let promptLead = "معنای صحیح واژه چیست؟";
      if (card.tag === "کنایه") promptLead = "مفهوم کنایی عبارت چیست؟";
      if (card.tag === "تاریخ ادبیات") promptLead = "پدیدآورنده یا صاحب اثر کیست؟";

      return {
        id: `q_${idx + 1}`,
        questionIndex: idx,
        word: card.word,
        tag: card.tag || "واژه",
        prompt: promptLead,
        correctAnswer: correctAns,
        options: finalOptions
      };
    });

    return questions;
  }

  /**
   * Calculates score for a single answer:
   * Base: 100 XP for correct answer
   * Speed bonus: Up to 50 XP if answered in <= 5 seconds
   * Streak bonus: streak * 10 (max 50)
   */
  function calculateAnswerScore({ isCorrect, responseTimeMs = 3000, streak = 0 }) {
    if (!isCorrect) return 0;
    const base = 100;
    const speedBonus = Math.max(0, Math.min(50, Math.round((5000 - Math.min(5000, responseTimeMs)) / 100)));
    const streakBonus = Math.min(50, (streak || 0) * 10);
    return base + speedBonus + streakBonus;
  }

  /**
   * Evaluates battle outcome:
   * If both completed: determines winner (player1, player2, or tie)
   * If not completed: sets status to pending
   */
  function evaluateBattle(battle) {
    if (!battle) return { status: "pending", winner: null, isComplete: false };

    const p1 = battle.player1;
    const p2 = battle.player2;

    const p1Done = Boolean(p1 && p1.completed);
    const p2Done = Boolean(p2 && p2.completed);

    if (p1Done && p2Done) {
      battle.status = "completed";

      if (p1.score > p2.score) {
        battle.winner = "player1";
      } else if (p2.score > p1.score) {
        battle.winner = "player2";
      } else {
        // Equal score -> Tie-breakers:
        // 1. Accuracy (correct answers count)
        if (p1.correctCount > p2.correctCount) {
          battle.winner = "player1";
        } else if (p2.correctCount > p1.correctCount) {
          battle.winner = "player2";
        } else {
          // 2. Completion speed (faster time wins)
          const t1 = p1.timeSpentSec || 9999;
          const t2 = p2.timeSpentSec || 9999;
          if (t1 < t2) {
            battle.winner = "player1";
          } else if (t2 < t1) {
            battle.winner = "player2";
          } else {
            battle.winner = "tie";
          }
        }
      }

      return {
        status: "completed",
        winner: battle.winner,
        isComplete: true,
        summaryFa:
          battle.winner === "player1"
            ? `پیروزی ${p1.name} با امتیاز ${p1.score}`
            : battle.winner === "player2"
            ? `پیروزی ${p2.name} با امتیاز ${p2.score}`
            : "رقابت برابر و تساوی کامل"
      };
    }

    battle.status = "pending";
    battle.winner = null;

    return {
      status: "pending",
      winner: null,
      isComplete: false,
      summaryFa: p1Done ? `در انتظار تکمیل آزمون توسط ${p2 ? p2.name : "حریف"}` : "در جریان"
    };
  }

  const DEFAULT_KNIGHT_ID = "knight_squire";

  function getAchievementsCatalogRef() {
    if (typeof AchievementsCatalog !== "undefined" && AchievementsCatalog) return AchievementsCatalog;
    if (typeof globalThis !== "undefined" && globalThis.AchievementsCatalog) return globalThis.AchievementsCatalog;
    if (typeof window !== "undefined" && window.AchievementsCatalog) return window.AchievementsCatalog;
    if (typeof require === "function") {
      try {
        return require("./achievements.js");
      } catch (_) {}
    }
    return null;
  }

  function resolveKnightForParticipant(recordOrId, catalogOverride = null) {
    const cat = catalogOverride || getAchievementsCatalogRef();
    let candidate = "";
    let unlocked = [];

    if (typeof recordOrId === "string") {
      candidate = recordOrId.trim();
    } else if (recordOrId && typeof recordOrId === "object") {
      candidate = String(
        recordOrId.knightId ||
        (recordOrId.stats && recordOrId.stats.knightId) ||
        ""
      ).trim();
      unlocked = Array.isArray(recordOrId.unlockedAchievements)
        ? recordOrId.unlockedAchievements
        : (recordOrId.stats && Array.isArray(recordOrId.stats.unlockedAchievements)
          ? recordOrId.stats.unlockedAchievements
          : []);
    }

    if (!candidate) return DEFAULT_KNIGHT_ID;

    if (cat) {
      if (recordOrId && typeof recordOrId === "object" && (Array.isArray(recordOrId.unlockedAchievements) || (recordOrId.stats && recordOrId.stats.achievementProgress))) {
        return cat.resolveValidKnightId(candidate, unlocked);
      }
      if (typeof cat.getKnightById === "function") {
        return cat.getKnightById(candidate) ? candidate : DEFAULT_KNIGHT_ID;
      }
    }

    return candidate;
  }

  function resolveDuelKnights(battle, currentStudent = null, studentsMap = null, catalogOverride = null) {
    const cat = catalogOverride || getAchievementsCatalogRef();
    const fallbackAppearance = {
      id: DEFAULT_KNIGHT_ID,
      displayName: "نگهبان پایه",
      title: "شوالیه تازه‌کار",
      accentColor: "#e2c081",
      crestIcon: "ic-helmet",
      spriteUrl: "assets/redesign/sprites/knight_x2.webp",
      previewUrl: "assets/knights/portraits/portrait_13_dark_hooded.png",
      fallbackSpriteUrl: "assets/sprites/spr_knight_idle.png",
      fallbackPortraitUrl: "assets/redesign/sprites/frames/knight_r1_c1.png",
      spriteMeta: { cell_w: 140, cell_h: 126, floor_y: 124, cols: 4, rows: 4 },
      spriteFilter: "none"
    };

    const currentCode = currentStudent && currentStudent.code !== undefined && currentStudent.code !== null
      ? String(currentStudent.code)
      : "";
    const p1 = (battle && battle.player1) || { code: "", name: "بازیکن ۱" };
    const p2 = (battle && battle.player2) || { code: null, name: "حریف" };
    const isP1 = currentCode ? String(p1.code) === currentCode : true;
    const isP2 = currentCode ? (p2.code !== null && p2.code !== undefined && String(p2.code) === currentCode) : false;

    const meSlot = (isP2 && !isP1) ? p2 : p1;
    const oppSlot = (isP2 && !isP1) ? p1 : p2;

    const myProfile = currentStudent || (studentsMap && meSlot.code ? studentsMap[String(meSlot.code)] : null);
    const oppProfile = (studentsMap && oppSlot.code) ? studentsMap[String(oppSlot.code)] : null;

    let playerKnightId = DEFAULT_KNIGHT_ID;
    if (myProfile) {
      playerKnightId = resolveKnightForParticipant(myProfile, cat);
    }
    if ((!myProfile || (!myProfile.knightId && !(myProfile.stats && myProfile.stats.knightId))) && meSlot.knightId) {
      playerKnightId = resolveKnightForParticipant(meSlot.knightId, cat);
    }

    let opponentKnightId = DEFAULT_KNIGHT_ID;
    if (oppProfile && (oppProfile.knightId || (oppProfile.stats && oppProfile.stats.knightId))) {
      opponentKnightId = resolveKnightForParticipant(oppProfile, cat);
    } else if (oppSlot && oppSlot.knightId) {
      opponentKnightId = resolveKnightForParticipant(oppSlot.knightId, cat);
    } else if (battle && battle.opponentKnightId) {
      opponentKnightId = resolveKnightForParticipant(battle.opponentKnightId, cat);
    }

    const playerAppearance = (cat && typeof cat.getKnightAppearance === "function")
      ? cat.getKnightAppearance(playerKnightId)
      : fallbackAppearance;
    const opponentAppearance = (cat && typeof cat.getKnightAppearance === "function")
      ? cat.getKnightAppearance(opponentKnightId)
      : fallbackAppearance;

    return {
      isP1: !isP2 || isP1,
      playerKnightId: playerAppearance.id || DEFAULT_KNIGHT_ID,
      opponentKnightId: opponentAppearance.id || DEFAULT_KNIGHT_ID,
      playerAppearance,
      opponentAppearance,
      playerName: (myProfile && myProfile.name) || meSlot.name || "شوالیه",
      opponentName: (oppProfile && oppProfile.name) || oppSlot.name || "حریف"
    };
  }

  /**
   * Creates a new Two-Player Quiz Battle
   */
  function createBattle({ creator, opponent = null, grade = "10", count = 10, seed = null, bank = null, isBot = false }) {
    if (!creator || !creator.code) {
      throw new Error("اطلاعات سازنده نبرد الزامی است.");
    }

    const battleSeed = seed || generateBattleSeed();
    const battleCode = generateBattleCode();
    const questions = generateBattleQuestions({ seed: battleSeed, grade, count, bank });

    const oppName = opponent ? opponent.name || "حریف" : isBot ? "هماورد هوشمند (ربات)" : "در انتظار حریف";
    const oppCode = opponent ? opponent.code : isBot ? "bot_ai_opponent" : null;
    const creatorKnightId = resolveKnightForParticipant(creator);
    const opponentKnightId = opponent ? resolveKnightForParticipant(opponent) : DEFAULT_KNIGHT_ID;

    const battle = {
      id: "battle_" + Date.now() + "_" + Math.floor(Math.random() * 10000),
      code: battleCode,
      seed: battleSeed,
      grade: String(grade || "10"),
      questionCount: count,
      isBot: Boolean(isBot),
      createdAt: new Date().toISOString(),
      status: "pending", // pending | completed
      winner: null,
      questions: questions,
      player1: {
        code: String(creator.code),
        name: creator.name || "بازیکن ۱",
        knightId: creatorKnightId,
        score: 0,
        correctCount: 0,
        totalQuestions: count,
        timeSpentSec: 0,
        completed: false,
        completedAt: null,
        answers: []
      },
      player2: {
        code: oppCode,
        name: oppName,
        knightId: opponentKnightId,
        score: 0,
        correctCount: 0,
        totalQuestions: count,
        timeSpentSec: 0,
        completed: false,
        completedAt: null,
        answers: []
      }
    };

    // If opponent is a bot, auto-simulate bot answers deterministically
    if (isBot) {
      simulateBotPlayer(battle);
    }

    saveBattle(battle);
    return battle;
  }

  /**
   * Simulates a realistic bot score/answers based on battle seed
   */
  function simulateBotPlayer(battle) {
    const prng = createPrng(battle.seed + 777);
    const answers = [];
    let score = 0;
    let correctCount = 0;
    let streak = 0;
    const totalTime = Math.floor(18 + prng() * 20); // 18-38 seconds

    battle.questions.forEach((q, idx) => {
      // 70%-80% accuracy for the bot
      const isCorrect = prng() < 0.75;
      const respTime = Math.floor(1500 + prng() * 2500);
      streak = isCorrect ? streak + 1 : 0;
      const qScore = calculateAnswerScore({ isCorrect, responseTimeMs: respTime, streak });
      if (isCorrect) correctCount++;
      score += qScore;
      answers.push({
        questionIndex: idx,
        isCorrect,
        score: qScore,
        responseTimeMs: respTime
      });
    });

    battle.player2.completed = true;
    battle.player2.completedAt = new Date().toISOString();
    battle.player2.score = score;
    battle.player2.correctCount = correctCount;
    battle.player2.timeSpentSec = totalTime;
    battle.player2.answers = answers;
  }

  /**
   * Submits a player's quiz results to the battle
   */
  function submitPlayerResult(battle, playerCode, { answers = [], timeSpentSec = 0, playerName = null, knightId = null }) {
    if (!battle) throw new Error("نبرد نامعتبر است.");
    const pCodeStr = String(playerCode);

    let targetPlayerKey = null;
    if (String(battle.player1.code) === pCodeStr) {
      targetPlayerKey = "player1";
    } else if (!battle.player2.code || String(battle.player2.code) === pCodeStr) {
      targetPlayerKey = "player2";
    }

    if (!targetPlayerKey) {
      throw new Error("کد بازیکن در این نبرد ثبت نشده است.");
    }

    const player = battle[targetPlayerKey];
    player.code = pCodeStr;
    if (playerName && (!player.name || player.name === "در انتظار حریف")) {
      player.name = playerName;
    }
    if (knightId) {
      player.knightId = resolveKnightForParticipant(knightId);
    } else if (!player.knightId) {
      player.knightId = DEFAULT_KNIGHT_ID;
    }

    let totalScore = 0;
    let correctCount = 0;
    let streak = 0;

    const formattedAnswers = answers.map((ans, idx) => {
      const isCorrect = Boolean(ans.isCorrect);
      streak = isCorrect ? streak + 1 : 0;
      const qScore = typeof ans.score === "number" ? ans.score : calculateAnswerScore({
        isCorrect,
        responseTimeMs: ans.responseTimeMs || 3000,
        streak
      });
      if (isCorrect) correctCount++;
      totalScore += qScore;
      return {
        questionIndex: idx,
        isCorrect,
        score: qScore,
        selectedAnswer: ans.selectedAnswer || null,
        correctAnswer: ans.correctAnswer || (battle.questions[idx] && battle.questions[idx].correctAnswer) || null,
        responseTimeMs: ans.responseTimeMs || 0
      };
    });

    player.answers = formattedAnswers;
    player.score = totalScore;
    player.correctCount = correctCount;
    player.timeSpentSec = Math.max(1, Math.round(timeSpentSec || 1));
    player.completed = true;
    player.completedAt = new Date().toISOString();

    const evalResult = evaluateBattle(battle);
    saveBattle(battle);

    return {
      battle,
      evaluation: evalResult
    };
  }

  /**
   * Formats player-facing summary for a specific student
   */
  function getBattleUserSummary(battle, studentCode) {
    if (!battle) return null;
    const sCode = String(studentCode);
    const isP1 = String(battle.player1.code) === sCode;
    const isP2 = String(battle.player2.code) === sCode;

    if (!isP1 && !isP2) {
      return {
        isParticipant: false,
        status: battle.status,
        summaryFa: "شما شرکت‌کننده این نبرد نیستید."
      };
    }

    const me = isP1 ? battle.player1 : battle.player2;
    const opp = isP1 ? battle.player2 : battle.player1;

    let result = "pending";
    let statusText = "در انتظار پاسخ حریف";
    let badgeClass = "badge-pending";

    if (!me.completed) {
      result = "needs_play";
      statusText = "نوبت شما برای نبرد";
      badgeClass = "badge-action";
    } else if (battle.status === "completed") {
      if (battle.winner === "tie") {
        result = "tie";
        statusText = "تساوی کامل";
        badgeClass = "badge-tie";
      } else if ((isP1 && battle.winner === "player1") || (isP2 && battle.winner === "player2")) {
        result = "win";
        statusText = "پیروزی شما";
        badgeClass = "badge-win";
      } else {
        result = "loss";
        statusText = "شکست";
        badgeClass = "badge-loss";
      }
    }

    return {
      isParticipant: true,
      isP1,
      me,
      opp,
      result,
      statusText,
      badgeClass,
      isCompleted: battle.status === "completed"
    };
  }

  /**
   * Storage helpers: load and persist battles
   */
  let inMemoryBattles = [];

  function loadBattles() {
    try {
      if (typeof localStorage === "undefined" || !localStorage) return inMemoryBattles;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return inMemoryBattles;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        inMemoryBattles = parsed;
        return parsed;
      }
      return inMemoryBattles;
    } catch (e) {
      return inMemoryBattles;
    }
  }

  function saveBattles(battles) {
    inMemoryBattles = battles || [];
    try {
      if (typeof localStorage === "undefined" || !localStorage) return;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(battles || []));
    } catch (e) {
      console.warn("Failed to persist battles to localStorage:", e);
    }
  }

  function saveBattle(battle) {
    if (!battle || !battle.id) return;
    const list = loadBattles();
    const idx = list.findIndex(b => b.id === battle.id || (battle.code && b.code === battle.code));
    if (idx >= 0) {
      list[idx] = battle;
    } else {
      list.unshift(battle);
    }
    // Cap stored battles at 100 for memory efficiency
    if (list.length > 100) list.length = 100;
    saveBattles(list);
  }

  function getBattleById(id) {
    const list = loadBattles();
    return list.find(b => b.id === id) || null;
  }

  function normalizeDuelCode(code) {
    if (!code) return "";
    return String(code)
      .replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
      .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
      .trim()
      .toUpperCase();
  }

  function getBattleByCode(code) {
    const cleanCode = normalizeDuelCode(code);
    if (!cleanCode) return null;
    const list = loadBattles();
    return (
      list.find(b => {
        if (!b || !b.code) return false;
        const bCode = String(b.code).toUpperCase();
        return bCode === cleanCode || bCode.replace(/^B/, "") === cleanCode.replace(/^B/, "");
      }) || null
    );
  }

  function mergePlayerSlot(localSlot, remoteSlot) {
    if (!localSlot && !remoteSlot) return { code: null, name: "حریف", completed: false, score: 0, correctCount: 0, timeSpentSec: 0, answers: [] };
    if (!localSlot) return Object.assign({}, remoteSlot);
    if (!remoteSlot) return Object.assign({}, localSlot);
    const localDone = Boolean(localSlot.completed);
    const remoteDone = Boolean(remoteSlot.completed);
    if (remoteDone && !localDone) return Object.assign({}, localSlot, remoteSlot);
    if (localDone && !remoteDone) return Object.assign({}, remoteSlot, localSlot);
    return Object.assign({}, remoteSlot, localSlot, {
      code: remoteSlot.code || localSlot.code || null,
      name: (remoteSlot.name && remoteSlot.name !== "در انتظار حریف") ? remoteSlot.name : (localSlot.name || remoteSlot.name),
      knightId: remoteSlot.knightId || localSlot.knightId || DEFAULT_KNIGHT_ID
    });
  }

  function mergeBattleRecord(localBattle, remoteBattle) {
    if (!localBattle) return remoteBattle || null;
    if (!remoteBattle) return localBattle || null;
    const merged = Object.assign({}, localBattle, remoteBattle, {
      player1: mergePlayerSlot(localBattle.player1, remoteBattle.player1),
      player2: mergePlayerSlot(localBattle.player2, remoteBattle.player2),
      xpAwarded: Boolean(localBattle.xpAwarded || remoteBattle.xpAwarded)
    });
    if (typeof evaluateBattle === "function") {
      evaluateBattle(merged);
    }
    return merged;
  }

  function isCloudConfigured(appState) {
    return Boolean(appState && appState.sbUrl && appState.sbKey);
  }

  async function callBattleRpc(appState, fnName, params = {}) {
    if (!isCloudConfigured(appState)) {
      throw new Error("offline_or_unconfigured");
    }
    const fetchFn = (appState && typeof appState.fetchImpl === "function")
      ? appState.fetchImpl
      : (typeof fetch === "function" ? fetch : null);
    if (!fetchFn) {
      throw new Error("fetch_unavailable");
    }
    const baseUrl = String(appState.sbUrl).replace(/\/$/, "");
    const res = await fetchFn(`${baseUrl}/rest/v1/rpc/${fnName}`, {
      method: "POST",
      headers: {
        apikey: appState.sbKey,
        Authorization: `Bearer ${appState.sbKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(params || {})
    });
    if (!res.ok) {
      let msg = `Cloud RPC error (${res.status})`;
      try {
        const errJson = await res.json();
        msg = (errJson && (errJson.message || errJson.error || errJson.details)) || msg;
      } catch (_) {}
      throw new Error(msg);
    }
    if (res.status === 204) return null;
    return await res.json();
  }

  async function resolveBattleByCode(code, appState) {
    const cleanCode = normalizeDuelCode(code);
    if (!cleanCode) return { battle: null, source: "none" };
    const localMatch = getBattleByCode(cleanCode);

    if (!isCloudConfigured(appState)) {
      return { battle: localMatch, source: localMatch ? "local" : "none", offline: true };
    }

    try {
      const cloudBattle = await callBattleRpc(appState, "qb_get_battle_by_code", { p_code: cleanCode });
      if (cloudBattle && cloudBattle.id) {
        const merged = mergeBattleRecord(localMatch, cloudBattle);
        saveBattle(merged);
        return { battle: merged, source: localMatch ? "merged" : "cloud" };
      }
      return { battle: localMatch, source: localMatch ? "local" : "none" };
    } catch (e) {
      return { battle: localMatch, source: localMatch ? "local" : "none", error: e };
    }
  }

  async function createBattleInCloud(battle, appState) {
    if (!battle || !battle.id || !isCloudConfigured(appState)) {
      return { success: false, battle, reason: "offline_or_unconfigured" };
    }
    try {
      const cloudBattle = await callBattleRpc(appState, "qb_create_battle", { p_battle: battle });
      if (cloudBattle && cloudBattle.id) {
        const merged = mergeBattleRecord(battle, cloudBattle);
        saveBattle(merged);
        return { success: true, battle: merged };
      }
      return { success: false, battle };
    } catch (e) {
      console.warn("QuizBattle createBattleInCloud offline:", e);
      return { success: false, battle, error: e };
    }
  }

  async function joinBattleInCloud(code, player2Obj, appState) {
    if (!code || !player2Obj || !player2Obj.code || !isCloudConfigured(appState)) {
      return { success: false, battle: getBattleByCode(code), reason: "offline_or_unconfigured" };
    }
    const cleanCode = normalizeDuelCode(code);
    const localMatch = getBattleByCode(cleanCode);
    try {
      const cloudBattle = await callBattleRpc(appState, "qb_join_battle", {
        p_code: cleanCode,
        p_player2: player2Obj
      });
      if (cloudBattle && cloudBattle.id) {
        const merged = mergeBattleRecord(localMatch, cloudBattle);
        saveBattle(merged);
        return { success: true, battle: merged };
      }
      return { success: false, battle: localMatch };
    } catch (e) {
      return { success: false, battle: localMatch, error: e, message: e && e.message };
    }
  }

  async function submitBattleResultToCloud(battle, playerCode, appState) {
    if (!battle || !battle.id || !isCloudConfigured(appState)) {
      return { success: false, battle, reason: "offline_or_unconfigured" };
    }
    const pCodeStr = String(playerCode || "");
    const playerKey = String(battle.player1 && battle.player1.code) === pCodeStr ? "player1" : "player2";
    const playerState = battle[playerKey];
    if (!playerState) {
      return { success: false, battle };
    }

    try {
      let cloudBattle = null;
      try {
        cloudBattle = await callBattleRpc(appState, "qb_submit_battle_result", {
          p_battle_id: battle.id,
          p_player_code: pCodeStr,
          p_player_state: playerState,
          p_xp_awarded: Boolean(battle.xpAwarded)
        });
      } catch (innerErr) {
        // Ensure battle exists on server if created offline before submitting
        await callBattleRpc(appState, "qb_create_battle", { p_battle: battle });
        cloudBattle = await callBattleRpc(appState, "qb_submit_battle_result", {
          p_battle_id: battle.id,
          p_player_code: pCodeStr,
          p_player_state: playerState,
          p_xp_awarded: Boolean(battle.xpAwarded)
        });
      }

      if (cloudBattle && cloudBattle.id) {
        const merged = mergeBattleRecord(battle, cloudBattle);
        saveBattle(merged);
        return { success: true, battle: merged };
      }
      return { success: false, battle };
    } catch (e) {
      console.warn("QuizBattle submitBattleResultToCloud offline:", e);
      return { success: false, battle, error: e };
    }
  }

  async function deleteBattleInCloud(battleId, userCode, appState) {
    if (!battleId || !userCode || !isCloudConfigured(appState)) {
      return { success: false, reason: "offline_or_unconfigured" };
    }
    try {
      const res = await callBattleRpc(appState, "qb_delete_battle", {
        p_battle_id: String(battleId),
        p_student_code: String(userCode)
      });
      return { success: Boolean(res) };
    } catch (e) {
      console.warn("QuizBattle deleteBattleInCloud offline:", e);
      return { success: false, error: e };
    }
  }

  function getUserBattles(studentCode) {
    if (!studentCode) return [];
    const codeStr = String(studentCode);
    const list = loadBattles();
    return list.filter(b =>
      String(b.player1.code) === codeStr ||
      (b.player2.code && String(b.player2.code) === codeStr)
    );
  }

  /**
   * Deletes a battle by ID or code.
   * If userCode is provided, verifies user is a participant.
   */
  function deleteBattle(id, userCode) {
    if (!id) return false;
    const list = loadBattles();
    const cleanId = String(id).toUpperCase();
    const idx = list.findIndex(b => {
      if (!b) return false;
      if (b.id === id) return true;
      if (b.code && String(b.code).toUpperCase() === cleanId) return true;
      return false;
    });
    if (idx < 0) return false;

    if (userCode) {
      const b = list[idx];
      const uCode = String(userCode);
      const isP1 = b.player1 && String(b.player1.code) === uCode;
      const isP2 = b.player2 && String(b.player2.code) === uCode;
      if (!isP1 && !isP2) return false;
    }

    list.splice(idx, 1);
    saveBattles(list);
    return true;
  }

  /**
   * Dedicated Cross-Device Quiz Battle Cloud Sync via quiz_battles Supabase RPCs
   */
  async function syncBattlesWithCloud(appState) {
    if (!isCloudConfigured(appState)) {
      return { success: false, reason: "offline_or_unconfigured" };
    }
    try {
      const userCode = appState.currentUserCode ? String(appState.currentUserCode) : "";
      if (!userCode) {
        return { success: true, battles: loadBattles() };
      }

      const remoteList = await callBattleRpc(appState, "qb_get_user_battles", {
        p_student_code: userCode
      });
      const remoteArr = Array.isArray(remoteList) ? remoteList : [];
      const remoteById = new Map();
      remoteArr.forEach(rb => {
        if (rb && rb.id) remoteById.set(rb.id, rb);
      });

      const localBattles = loadBattles();
      const userLocal = localBattles.filter(b =>
        b && (
          String(b.player1 && b.player1.code) === userCode ||
          (b.player2 && b.player2.code && String(b.player2.code) === userCode)
        )
      );

      // Push locally created / completed battles that aren't reflected remotely yet
      for (const lb of userLocal) {
        const rb = remoteById.get(lb.id);
        if (!rb) {
          const created = await createBattleInCloud(lb, appState);
          if (created && created.battle && created.battle.id) {
            remoteById.set(created.battle.id, created.battle);
          }
        } else {
          const isP1 = lb.player1 && String(lb.player1.code) === userCode;
          const localSlot = isP1 ? lb.player1 : lb.player2;
          const remoteSlot = isP1 ? rb.player1 : rb.player2;
          if ((localSlot && localSlot.completed && !(remoteSlot && remoteSlot.completed)) || (lb.xpAwarded && !rb.xpAwarded)) {
            const subRes = await submitBattleResultToCloud(lb, userCode, appState);
            if (subRes && subRes.battle && subRes.battle.id) {
              remoteById.set(subRes.battle.id, subRes.battle);
            }
          }
        }
      }

      // Merge remote updates into local cache cleanly
      remoteById.forEach(rb => {
        const localExisting = getBattleById(rb.id);
        saveBattle(mergeBattleRecord(localExisting, rb));
      });

      return { success: true, battles: getUserBattles(userCode) };
    } catch (e) {
      console.warn("QuizBattle syncBattlesWithCloud offline:", e);
      return { success: false, error: e };
    }
  }

  return {
    STORAGE_KEY,
    DEFAULT_KNIGHT_ID,
    FALLBACK_BANK,
    createPrng,
    shuffleWithPrng,
    generateBattleSeed,
    generateBattleCode,
    generateBattleQuestions,
    calculateAnswerScore,
    evaluateBattle,
    resolveKnightForParticipant,
    resolveDuelKnights,
    createBattle,
    submitPlayerResult,
    getBattleUserSummary,
    loadBattles,
    saveBattles,
    saveBattle,
    getBattleById,
    normalizeDuelCode,
    getBattleByCode,
    resolveBattleByCode,
    createBattleInCloud,
    joinBattleInCloud,
    submitBattleResultToCloud,
    deleteBattleInCloud,
    mergeBattleRecord,
    getUserBattles,
    deleteBattle,
    syncBattlesWithCloud
  };
});
