import { isMotorbike } from './catalog.js';
import { selectableRuleSets } from './exam.js';

/** What an exam part asks, read from the rule sets so the journey's data never repeats their numbers. */
const EXAM_ITEMS = {
  theory: (rule) => [
    { label: 'Làm gì', text: `${rule.questions} câu trắc nghiệm trong ${rule.minutes} phút.` },
    { label: 'Đạt khi', text: `Đúng từ ${rule.passMark}/${rule.questions} câu${rule.criticalFails ? '. Sai câu điểm liệt là trượt, dù đủ điểm' : ', không còn câu điểm liệt'}.` },
  ],
  sim: (_, sim, motorbike) => [
    { label: 'Làm gì', text: `Lái ${sim.exercises.length} bài liên hoàn trong ${sim.minutes} phút. ${motorbike ? 'Sát hạch viên chấm cùng thiết bị' : 'Xe tự chấm'}, bắt đầu ${sim.start} điểm.` },
    { label: 'Đạt khi', text: `Còn từ ${sim.passMark}/${sim.start} điểm.` },
  ],
};

/** Lộ trình lấy bằng under the chosen rule set: items out of date are gone, items of another rule set wait for it to be chosen, the rest carry `soon`, the date they start. */
export function journeySteps(module, rule, simRule, today) {
  const asOf = rule.effective > today ? rule.effective : today;
  const ruleDates = selectableRuleSets(module.rules, today).map((r) => r.effective);
  const shown = ({ from, until }) => (!until || until >= asOf) && !(from > asOf && ruleDates.includes(from));
  return module.journey.steps.map((step) => ({
    ...step,
    items: [...(step.exam ? EXAM_ITEMS[step.exam](rule, simRule, isMotorbike(module)) : []), ...step.items.filter(shown).map((item) => ({ ...item, soon: item.from > asOf ? item.from : null }))],
  }));
}
