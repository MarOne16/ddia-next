/**
 * Every gamification number lives here so the game can be rebalanced in one place.
 * Pure data: no imports, safe for the server, the client and `node --test`.
 */
export const GAME = {
  /** localStorage key. Bump the version (and add a migration in state.ts) when the shape changes. */
  storageKey: "ddia:gamification:v1",
  version: 1,

  xp: {
    /** First time every question of a module is answered. */
    moduleCompleted: 20,
    /** First time a question scores at least `correctScore`. */
    correctAnswer: 5,
    /** First time every quiz question of a module scores `perfectScore`. */
    perfectQuiz: 25,
    /** First time the daily goal is reached on a given day. */
    dailyGoal: 15,
    /** Each daily quest, once per day. */
    quest: 10,
    /** Each badge, once. */
    badge: 10,
    /** A revision that turns an earlier wrong answer into a correct one earns this share of `correctAnswer`. */
    revisionFactor: 0.6,
    /** Correct answers in a practice run (ghost race / challenge) of a quiz. */
    replayCorrect: 1,
    /** Most XP practice runs can earn in one day. */
    replayDailyCap: 20,
  },

  scoring: {
    /** Grader scores are 1–5. This and above counts as a correct answer. */
    correctScore: 4,
    /** Every quiz question at this score makes a perfect quiz. */
    perfectScore: 5,
  },

  combo: {
    /** Bonus XP per correct answer in a row, after the first one. */
    step: 1,
    /** Highest combo bonus for a single answer. */
    maxBonus: 5,
    /** A mistake keeps this share of the combo (rounded down) instead of dropping to zero. */
    keepOnMistake: 0.5,
  },

  levels: {
    /** XP needed to go from level 1 to level 2. */
    base: 60,
    /** Each next level costs `growth` times more than the one before. */
    growth: 1.35,
    /** Titles for the first levels live in messages/*.ts → game.levelTitles. */
  },

  daily: {
    /** Questions to answer (first answers or revisions) to reach the daily goal. */
    goalAnswers: 3,
    /** Daily quests shown each day. */
    questsPerDay: 3,
  },

  streak: {
    /** Missed days a streak freeze can cover in one Monday–Sunday week. */
    freezesPerWeek: 1,
  },

  league: {
    /** Practice bots in the weekly league. They are always labelled as bots. */
    bots: 9,
    /** Weekly XP a bot aims for when the learner has no history yet. */
    defaultTarget: 140,
    /** Bot targets spread from `minFactor` to `maxFactor` times the learner's reference XP. */
    minFactor: 0.4,
    maxFactor: 1.6,
  },

  race: {
    /** A timed run at or under this many seconds per question earns the "speed" badge. */
    fastSecondsPerQuestion: 120,
  },

  challenge: {
    nicknameMax: 20,
    /** Longest encoded challenge accepted from a URL. */
    maxEncodedLength: 400,
  },

  history: {
    /** Days of per-day stats kept (weekly comparisons and the league need 14). */
    dayStatsDays: 60,
    /** Days of activity kept for the streak. */
    activeDays: 400,
    /** Runs kept per quiz. */
    runsPerQuiz: 5,
  },
} as const;

export type QuestKind = "answers" | "correct" | "combo" | "xp" | "module" | "quiz" | "improve";

/** The daily quest pool. Each day picks `questsPerDay` of them from the date. */
export const QUEST_POOL: readonly { id: string; kind: QuestKind; target: number }[] = [
  { id: "answer-2", kind: "answers", target: 2 },
  { id: "answer-5", kind: "answers", target: 5 },
  { id: "correct-2", kind: "correct", target: 2 },
  { id: "correct-4", kind: "correct", target: 4 },
  { id: "combo-3", kind: "combo", target: 3 },
  { id: "xp-40", kind: "xp", target: 40 },
  { id: "module-1", kind: "module", target: 1 },
  { id: "quiz-2", kind: "quiz", target: 2 },
  { id: "improve-1", kind: "improve", target: 1 },
];

export type BadgeCategory = "consistency" | "mastery" | "speed" | "exploration";

export type BadgeMetric =
  | "bestStreak"
  | "dailyGoals"
  | "excellent"
  | "correct"
  | "perfectQuizzes"
  | "bestCombo"
  | "ghostWins"
  | "fastRuns"
  | "modulesCompleted"
  | "chaptersTouched"
  | "assessmentsCompleted"
  | "bookOpens"
  | "locales"
  | "challengesSent";

/** Badges. Names and descriptions live in messages/*.ts → game.badges[id]. */
export const BADGES = [
  // Consistency
  { id: "streak-3", category: "consistency", metric: "bestStreak", target: 3, icon: "🔥" },
  { id: "streak-7", category: "consistency", metric: "bestStreak", target: 7, icon: "📅" },
  { id: "streak-30", category: "consistency", metric: "bestStreak", target: 30, icon: "🏔️" },
  { id: "goal-5", category: "consistency", metric: "dailyGoals", target: 5, icon: "🎯" },
  // Mastery
  { id: "first-excellent", category: "mastery", metric: "excellent", target: 1, icon: "🌟" },
  { id: "correct-25", category: "mastery", metric: "correct", target: 25, icon: "🧠" },
  { id: "perfect-1", category: "mastery", metric: "perfectQuizzes", target: 1, icon: "💎" },
  { id: "perfect-5", category: "mastery", metric: "perfectQuizzes", target: 5, icon: "👑" },
  // Speed
  { id: "combo-5", category: "speed", metric: "bestCombo", target: 5, icon: "⚡" },
  { id: "combo-10", category: "speed", metric: "bestCombo", target: 10, icon: "🌩️" },
  { id: "ghost-1", category: "speed", metric: "ghostWins", target: 1, icon: "👻" },
  { id: "fast-run", category: "speed", metric: "fastRuns", target: 1, icon: "⏱️" },
  // Exploration
  { id: "first-module", category: "exploration", metric: "modulesCompleted", target: 1, icon: "🧩" },
  { id: "chapters-3", category: "exploration", metric: "chaptersTouched", target: 3, icon: "🗺️" },
  { id: "assessment-1", category: "exploration", metric: "assessmentsCompleted", target: 1, icon: "🏁" },
  { id: "book-5", category: "exploration", metric: "bookOpens", target: 5, icon: "📚" },
  { id: "polyglot", category: "exploration", metric: "locales", target: 2, icon: "🌍" },
  { id: "challenger", category: "exploration", metric: "challengesSent", target: 1, icon: "🤝" },
] as const satisfies readonly { id: string; category: BadgeCategory; metric: BadgeMetric; target: number; icon: string }[];

export type BadgeId = (typeof BADGES)[number]["id"];
