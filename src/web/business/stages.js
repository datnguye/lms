const STAGE_SIZE = 20;

/** The parts of the bank a beginner studies, in order: critical questions, then each chapter, or each group of a chapter that has them. */
function sections({ chapters, questions }) {
  return [
    { name: 'Câu điểm liệt', critical: true, opening: true, questions: questions.filter((q) => q.critical) },
    ...chapters.flatMap((chapter, i) => {
      const own = questions.filter((q) => q.chapter === chapter.id && !q.critical);
      const parts = chapter.groups
        ? chapter.groups.map((group) => ({ name: `${chapter.short}: ${group.short}`, questions: own.filter((q) => q.group === group.id) }))
        : [{ name: chapter.short, questions: own }];
      return parts.map((part) => ({ ...part, critical: false, opening: i === 0 }));
    }),
  ].filter((section) => section.questions.length);
}

/** Học từ đầu: the whole bank as numbered stages of about 20 questions; `opening` stages come before the first mock exam. */
export function stagesOf(module) {
  return sections(module).flatMap(({ questions, ...section }) => {
    const parts = Math.max(1, Math.round(questions.length / STAGE_SIZE));
    const size = Math.floor(questions.length / parts);
    const longer = questions.length % parts;
    return Array.from({ length: parts }, (_, i) => {
      const from = i * size + Math.min(i, longer);
      return { ...section, part: i + 1, parts, ids: questions.slice(from, from + size + (i < longer ? 1 : 0)).map((q) => q.id) };
    });
  }).map((stage, i) => ({ ...stage, no: i + 1 }));
}

/** A stage's questions still to learn, next one first: never answered by id, then the one answered longest ago; `report` comes from `weakReport()`. */
export function stageLeft(stage, { learned, lastAt }) {
  return stage.ids.filter((id) => !learned.has(id)).sort((a, b) => (lastAt.get(a) ?? 0) - (lastAt.get(b) ?? 0));
}
