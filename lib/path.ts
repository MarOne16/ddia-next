/**
 * The learning path: which module is "up next", and the state of every module node.
 * Pure functions over the saved answers; the path never blocks navigation (learners may still peek ahead).
 */
import type { ModuleInfo } from "./game/engine";
import { moduleStats, type ProgressState } from "./progress";
import type { ChapterNav, ModuleSummary } from "./types";

export type NodeState = "done" | "current" | "started" | "open" | "locked";

export const toModuleInfo = (m: ModuleSummary): ModuleInfo => ({
  chapterId: m.chapterId,
  moduleId: m.id,
  questionIds: m.questionIds,
  quizIds: m.quizIds,
  isAssessment: m.isAssessment,
});

/**
 * Up next: if the most recently answered module is unfinished, that one; otherwise the first
 * unfinished module after it; otherwise the first unfinished module of the course.
 */
export function nextModule(p: ProgressState | null, nav: ChapterNav[]): ModuleSummary | null {
  const all = nav.flatMap((c) => c.modules);
  const unfinished = (m: ModuleSummary) => !moduleStats(p, m).complete;
  let lastIndex = -1;
  let lastAt = "";
  if (p) {
    all.forEach((m, i) => {
      for (const q of m.questionIds) {
        const at = p.answers[`${m.chapterId}/${m.id}/${q}`]?.answeredAt;
        if (at && at > lastAt) {
          lastAt = at;
          lastIndex = i;
        }
      }
    });
  }
  if (lastIndex >= 0) {
    const after = [...all.slice(lastIndex), ...all.slice(0, lastIndex)].find(unfinished);
    if (after) return after;
  }
  return all.find(unfinished) ?? null;
}

export function nodeStates(p: ProgressState | null, nav: ChapterNav[]): Map<string, NodeState> {
  const next = nextModule(p, nav);
  const states = new Map<string, NodeState>();
  let pastNext = false;
  for (const m of nav.flatMap((c) => c.modules)) {
    const s = moduleStats(p, m);
    const isNext = next !== null && m.chapterId === next.chapterId && m.id === next.id;
    const state: NodeState = s.complete ? "done" : isNext ? "current" : s.answered > 0 ? "started" : pastNext ? "locked" : "open";
    if (isNext) pastNext = true;
    states.set(`${m.chapterId}/${m.id}`, state);
  }
  return states;
}
