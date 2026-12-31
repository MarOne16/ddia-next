export type SectionStyle =
  | "objective"
  | "scenario"
  | "question-intro"
  | "reveal"
  | "quiz"
  | "takeaway"
  | "critical"
  | "navigation"
  | "assessment"
  | "default";

export type Part =
  | { type: "markdown"; html: string }
  | { type: "question"; id: string; number: number; promptHtml: string };

export type Section = {
  id: string;
  title: string;
  style: SectionStyle;
  parts: Part[];
};

export type PageRange = { start: number; end: number; label: string };

export type ModuleSummary = {
  id: string;
  chapterId: string;
  title: string;
  position: number;
  questionIds: string[];
  /** Questions of the 🧪 checkpoint quiz; every question for a final assessment. */
  quizIds: string[];
  isAssessment: boolean;
  estimatedMinutes: number | null;
};

export type ModuleDetail = ModuleSummary & {
  sections: Section[];
  toc: { id: string; title: string; style: SectionStyle }[];
  pdfPages: PageRange | null;
  prevId: string | null;
  nextId: string | null;
};

export type ChapterNav = {
  id: string;
  number: number;
  title: string;
  active: boolean;
  modules: ModuleSummary[];
};

/** What the grading API returns, and what the browser stores per answer. */
export type GradeResult = {
  score: number | null;
  feedback: string;
  strengths: string[];
  keyMissing: string[];
  fallbackUsed: boolean;
  warning: string | null;
  correctAnswer: string;
};
