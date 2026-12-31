import type { ModuleInfo } from "../lib/game/engine.ts";

/** A module with two "your turn" questions and two quiz questions. */
export const mod = (moduleId = "01", chapterId = "chapter-01", extra: Partial<ModuleInfo> = {}): ModuleInfo => ({
  chapterId,
  moduleId,
  questionIds: ["QUESTION_1", "QUESTION_2", "QUESTION_AUTO_3", "QUESTION_AUTO_4"],
  quizIds: ["QUESTION_AUTO_3", "QUESTION_AUTO_4"],
  isAssessment: false,
  ...extra,
});

/** Local noon on a given day, far from midnight and DST switches. */
export const at = (day: string, hour = 12) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, hour, 0, 0);
};
