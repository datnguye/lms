/** Check one module's data against the spec; every problem is a Vietnamese sentence for the page, an empty list means well-formed. */
import { NO_CLASSES, classProblems, isText } from './classes.js';
import { isAbsolutePath, samplePath } from './course.js';
import { stepPool } from './exam.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const EVERY = ['once', '3s', '5s', '15s', '60s', '120s'];
const MARKS = ['line', 'bar', 'bump'];
const LIMIT_KEYS = ['seconds', 'mm', 'rpm', 'm', 'kmh'];
const AMBER = ['go', 'stopUnlessPastLine'];
const SIGN_KINDS = ['stop', 'pedestrian', 'slopeUp', 'slopeDown', 'straight', 'junction', 'signals', 'parking', 'railNoBarrier', 'railCross', 'gearUp', 'gearDown', 'gearEnd'];
const REQUIRED_SIGNS = { 2: ['stop', 'pedestrian'], 3: ['stop', 'slopeUp', 'slopeDown'], 5: ['straight', 'junction', 'signals'], 7: ['parking'], 8: ['parking'], 9: ['railNoBarrier', 'railCross', 'stop'], 10: ['gearUp', 'gearDown', 'gearEnd'] };
const HAZARDS_BY_TYPE = { 1: 5, 2: 3 };
const TOLERANCE = 0.05;
const upTo = (count) => Array.from({ length: count }, (_, i) => i + 1);
const NOS = upTo(11);

const isNote = (value) => value === null || isText(value);

const isGroups = (groups) => groups === undefined || (Array.isArray(groups) && groups.every((g) => [g?.id, g?.short, g?.name].every(isText)));

/** The site's own fields on an official question: its sign group and its explanation. */
function extraProblems({ id, group, explain }, groups, strict) {
  const grouped = !strict || (groups ? groups.some((g) => g.id === group) : group === undefined);
  const explained = explain === undefined || (isText(explain?.why) && isNote(explain.tip) && isNote(explain.source));
  return [...(grouped ? [] : [`câu ${id} có group ${group}, không khớp groups của chương`]), ...(explained ? [] : [`câu ${id}: explain cần why là chữ, tip và source là chữ hoặc null`])];
}

function questionProblems(module, questions, imageNames) {
  const chapters = new Map(module.chapters.map((c) => [c.id, c]));
  const images = imageNames && new Set(imageNames);
  const problems = questions.every((q, i) => q.id === i + 1) ? [] : ['id câu hỏi phải liên tục từ 1'];
  problems.push(...module.chapters.filter((c) => !isGroups(c.groups)).map((c) => `chương ${c.id}: groups cần id, short, name`));
  if (problems.length) return problems;
  for (const q of questions) {
    if (q.options.length < 2 || q.options.length > 4) problems.push(`câu ${q.id} cần 2 đến 4 đáp án`);
    if (!Number.isInteger(q.answer) || q.answer < 1 || q.answer > q.options.length) problems.push(`câu ${q.id} có answer ${q.answer} nhưng chỉ ${q.options.length} đáp án`);
    if (!chapters.has(q.chapter)) problems.push(`câu ${q.id} thuộc chương ${q.chapter}, chương này không có trong chapters`);
    problems.push(...extraProblems(q, chapters.get(q.chapter)?.groups, images));
    if (images && q.image && !images.has(q.image)) problems.push(`câu ${q.id} thiếu images/${q.image}`);
  }
  return problems;
}

function drawProblems(rule, questions) {
  const total = rule.draw.reduce((sum, step) => sum + step.count, 0);
  const problems = total === rule.questions ? [] : [`bộ luật ${rule.id}: draw cộng lại ${total}, không phải ${rule.questions}`];
  for (const step of rule.draw) {
    const critical = step.from === 'critical';
    const pool = stepPool(rule, step, questions).length;
    if (pool < step.count) problems.push(`bộ luật ${rule.id}: rút ${step.count} câu từ ${critical ? 'câu điểm liệt' : `chương ${[step.chapter].flat().join(' và ')}`}, nhưng chỉ có ${pool}`);
    if (critical && !rule.criticalFails) problems.push(`bộ luật ${rule.id}: có lượt rút điểm liệt thì criticalFails phải là true`);
  }
  return problems;
}

function ruleProblems(rules, questions) {
  if (!rules.length) return ['không có bộ luật thi nào'];
  const problems = new Set(rules.map((r) => r.id)).size === rules.length ? [] : ['id bộ luật phải duy nhất'];
  rules.forEach((rule, i) => {
    if (!DATE.test(rule.effective)) problems.push(`bộ luật ${rule.id}: effective phải là YYYY-MM-DD`);
    else if (i && rule.effective <= rules[i - 1].effective) problems.push(`bộ luật ${rule.id}: effective phải tăng dần`);
    if (!(rule.passMark >= 1 && rule.passMark <= rule.questions)) problems.push(`bộ luật ${rule.id}: passMark phải từ 1 đến ${rule.questions}`);
    if (!(rule.minutes > 0)) problems.push(`bộ luật ${rule.id}: minutes phải lớn hơn 0`);
    if (rule.draw) problems.push(...drawProblems(rule, questions));
  });
  return problems;
}

const near = (actual, expected) => Math.abs(actual - expected) <= expected * TOLERANCE;
const metres = (value) => value.toFixed(2).replace('.', ',');
const sides = ([x1, y1, x2, y2]) => [Math.abs(x2 - x1), Math.abs(y2 - y1)].sort((a, b) => a - b);
const centre = ([x1, y1, x2, y2]) => [(x1 + x2) / 2, (y1 + y2) / 2];
const along = (point, [x1, y1, x2, y2]) => ((point[0] - x1) * (x2 - x1) + (point[1] - y1) * (y2 - y1)) / Math.hypot(x2 - x1, y2 - y1);
const offset = (point, [x1, y1, x2, y2]) => Math.abs((point[0] - x1) * (y2 - y1) - (point[1] - y1) * (x2 - x1)) / Math.hypot(x2 - x1, y2 - y1);

function faultProblems(where, faults, nos = NOS) {
  const problems = new Set(faults.map((f) => f.id)).size === faults.length ? [] : [`${where}: id lỗi phải duy nhất`];
  for (const fault of faults) {
    if (!fault.text) problems.push(`${where}: lỗi ${fault.id} thiếu text`);
    if (!EVERY.includes(fault.every)) problems.push(`${where}: lỗi ${fault.id} có every ${fault.every} không hợp lệ`);
    if (!(fault.points === null || fault.points > 0)) problems.push(`${where}: lỗi ${fault.id} có points phải lớn hơn 0 hoặc null`);
    if (fault.limit && !LIMIT_KEYS.some((key) => typeof fault.limit[key] === 'number')) problems.push(`${where}: lỗi ${fault.id} có limit không hợp lệ`);
    if (!Array.isArray(fault.exempt) || !fault.exempt.every((no) => nos.includes(no))) problems.push(`${where}: lỗi ${fault.id} có exempt phải là danh sách số bài 1–${nos.length}`);
  }
  return problems;
}

/** Rule sets of a course with `nos` exercises; the speed, stop tolerance and amber light of the car course are checked by `carRuleProblems`. */
function simRuleProblems(rules, theoryRules, nos = NOS) {
  if (!rules.length) return ['sa hình: không có bộ luật sa hình nào'];
  return rules.flatMap((rule, i) => {
    const where = `bộ luật sa hình ${rule.id}`;
    const problems = theoryRules.some((r) => r.id === rule.id && r.effective === rule.effective) ? [] : [`${where}: phải cùng id và effective với một bộ luật thi`];
    if (i && rule.effective <= rules[i - 1].effective) problems.push(`${where}: effective phải tăng dần`);
    if (!(rule.minutes > 0)) problems.push(`${where}: minutes phải lớn hơn 0`);
    if (!(rule.passMark >= 1 && rule.passMark <= rule.start)) problems.push(`${where}: passMark phải từ 1 đến ${rule.start}`);
    if (rule.exercises.map((e) => e.no).join() !== nos.join()) problems.push(`${where}: cần ${nos.length} bài, no từ 1 tới ${nos.length}`);
    problems.push(...faultProblems(`${where}, lỗi chung`, [...rule.general, ...rule.extra], nos));
    rule.exercises.forEach((e) => problems.push(...faultProblems(`${where}, bài ${e.no}`, e.faults, nos)));
    return problems;
  });
}

function carRuleProblems(where, rule) {
  const problems = rule.speedLimit > 0 && rule.stopTolerance.default > 0 ? [] : [`${where}: speedLimit và stopTolerance.default phải lớn hơn 0`];
  const unknown = Object.keys(rule.stopTolerance).filter((id) => id !== 'default' && !rule.exercises.some((e) => e.id === id));
  if (unknown.length) problems.push(`${where}: stopTolerance có khóa ${unknown.join(', ')}, phải là default hoặc id một bài`);
  if (!AMBER.includes(rule.amber)) problems.push(`${where}: amber phải là go hoặc stopUnlessPastLine`);
  return problems;
}

function voiceProblems({ voice, rules }) {
  const problems = NOS.slice(1).filter((no) => !voice.names[no]).map((no) => `sa hình: voice.names thiếu bài ${no}`);
  const ids = new Set(rules.flatMap((r) => [...r.general, ...r.extra, ...r.exercises.flatMap((e) => e.faults)]).map((f) => f.id));
  for (const [id, clip] of Object.entries(voice.faults)) {
    if (!ids.has(id)) problems.push(`sa hình: voice.faults có lỗi ${id}, lỗi này không có trong bộ luật`);
    if (!voice.clips[clip]) problems.push(`sa hình: voice.faults ghép lỗi ${id} với khóa câu ${clip}, khóa này không có trong voice.clips`);
  }
  if (!voice.welcome.includes('{number}')) problems.push('sa hình: voice.welcome phải có {number}');
  return problems;
}

/** The voice catalogue: one file `voice/<id>.mp3` per line the examiner reads, derived from the keys of `simulator.voice`. */
export function voiceCatalogue({ voice }, car) {
  return [
    { id: 'welcome', text: voice.welcome.replace('{number}', car.number) },
    { id: 'start', text: voice.start },
    ...Object.entries(voice.names).map(([no, name]) => ({ id: `next-${no}`, text: voice.next.replace('{name}', name) })),
    ...Object.entries(voice.clips).map(([key, text]) => ({ id: `fault-${key}`, text })),
    { id: 'pass', text: voice.pass },
    { id: 'fail', text: voice.fail },
  ];
}

function sizeProblems(e, { car, lanes }) {
  const where = `sân, bài ${e.no}`;
  const problems = [];
  const expect = (label, actual, expected) => {
    if (!near(actual, expected)) problems.push(`${where}: ${label} ${metres(actual)} m, QCVN 15:2026 cần ${metres(expected)} m`);
  };
  for (const line of e.lines.track ?? []) expect('vệt bánh xe dài', sides(line)[1], car.length);
  if (e.lines.track) expect('vệt bánh xe rộng (giữa hai vạch)', offset(centre(e.lines.track[1]), e.lines.track[0]) - lanes.line, car.tyre + 0.2);
  if (e.corners) {
    expect('đường vòng vuông góc dài', Math.hypot(e.corners[1][0] - e.corners[0][0], e.corners[1][1] - e.corners[0][1]), 2 * car.length);
    expect('đường vòng vuông góc rộng', lanes.width - lanes.line, 2.2 * car.width);
  }
  for (const bay of e.backup ? e.bays : []) {
    expect('chuồng ghép dọc rộng', sides(bay)[0], car.width + 0.6);
    expect('chuồng ghép dọc dài', sides(bay)[1], car.length + 1);
  }
  if (e.backup && sides(e.backup)[0] < 1.2 * car.length * (1 - TOLERANCE)) problems.push(`${where}: khoảng lùi sâu ${metres(sides(e.backup)[0])} m, cần từ ${metres(1.2 * car.length)} m`);
  for (const bay of e.pockets ? e.bays : []) {
    expect('chuồng ghép ngang sâu', sides(bay)[0], 1.25 * car.width);
    expect('chuồng ghép ngang dài', sides(bay)[1], 1.5 * car.length);
  }
  if (e.bays && !e.bays[e.examBay]) problems.push(`${where}: examBay ${e.examBay} không có trong bays`);
  return problems;
}

function placeProblems(e, course) {
  const where = `sân, bài ${e.no}`;
  const problems = [];
  if (e.slope) {
    const { foot, dir, up, grade } = e.slope;
    const stop = centre(e.lines.stop[0]);
    if (!near(up, 15) || !near(grade, 0.1)) problems.push(`${where}: dốc phải dài 15 m, độ dốc 10%`);
    if ((stop[0] - foot[0]) * dir[0] + (stop[1] - foot[1]) * dir[1] < 6) problems.push(`${where}: vạch dừng phải cách chân dốc từ 6 m`);
  }
  if (e.rails && Math.min(...e.rails.map((rail) => offset(centre(e.lines.stop[0]), rail))) < 5) problems.push(`${where}: vạch dừng phải cách ray ngoài từ 5 m`);
  if (e.straight) {
    const [x1, y1, x2, y2] = e.straight;
    const at = (kind) => {
      const sign = course.signs.find((s) => s.no === e.no && s.kind === kind) ?? {};
      return along([sign.x, sign.y], e.straight);
    };
    if (Math.hypot(x2 - x1, y2 - y1) < 100) problems.push(`${where}: đoạn thay đổi số phải thẳng từ 100 m`);
    if (at('gearUp') < 20 * (1 - TOLERANCE) || !near(at('gearDown') - at('gearUp'), 25) || !near(at('gearEnd') - at('gearDown'), 25)) problems.push(`${where}: ba biển đổi số phải cách đầu đoạn 20 m, rồi 25 m, rồi 25 m`);
  }
  return problems;
}

/** Check a course.json against the spec and QCVN 15:2026 (5% tolerance) for the course's own car. */
export function courseProblems(course) {
  const problems = [];
  const nos = course.exercises.map((e) => e.no);
  if (nos.join() !== NOS.join()) problems.push('sân: cần 11 bài, no từ 1 tới 11');
  if ([...course.order].sort((a, b) => a - b).join() !== NOS.join() || course.order[0] !== 1 || course.order.at(-1) !== 11) problems.push('sân: order phải là hoán vị của 1–11, bắt đầu bằng 1, kết thúc bằng 11');
  const route = samplePath(course.route, 1);
  if (Math.hypot(route[0][0] - route.at(-1)[0], route[0][1] - route.at(-1)[1]) > 0.01) problems.push('sân: tuyến phải liền một vòng');
  if (course.lanes.width - course.lanes.line < 3.5) problems.push('sân: làn phải rộng từ 3,5 m');
  if (course.hazards.length !== HAZARDS_BY_TYPE[course.type]) problems.push(`sân loại ${course.type} cần ${HAZARDS_BY_TYPE[course.type]} vị trí tình huống nguy hiểm, có ${course.hazards.length}`);
  for (const sign of course.signs) {
    if (!NOS.includes(sign.no) || !SIGN_KINDS.includes(sign.kind)) problems.push(`sân: biển ${sign.kind} của bài ${sign.no} không hợp lệ`);
  }
  for (const [no, kinds] of Object.entries(REQUIRED_SIGNS)) {
    for (const kind of kinds.filter((k) => !course.signs.some((s) => s.no === Number(no) && s.kind === k))) problems.push(`sân: bài ${no} thiếu biển ${kind}`);
  }
  for (const e of course.exercises) problems.push(...sizeProblems(e, course), ...placeProblems(e, course));
  return problems;
}

export const isTable = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

const SOUNDS = ['chime', 'tut'];
const HEARS = ['chime', 'tut', 'siren'];
const LIGHTS = ['red', 'green'];
const isRect = (value) => Array.isArray(value) && value.length === 4 && value.every((v) => typeof v === 'number');
const isTexts = (value) => Array.isArray(value) && value.every(isText);
const isPairs = (value) => Array.isArray(value) && value.every((p) => isTexts(p) && p.length === 2);
const isPoint = (value) => Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);
const optionalText = (value) => value === undefined || isText(value);

/** A position on the sample path: a point, a fraction of a segment less some poses, or its end. */
function isPosition(at, { segments }) {
  if (at === 'end' || isPoint(at)) return true;
  const { segment, frac = 0, back = 0 } = at ?? {};
  return Boolean(segments[segment]) && frac >= 0 && frac <= 1 && Number.isInteger(back) && back >= 0;
}

function lessonProblems(e, clips, path) {
  const where = `sân, bài ${e.no}`;
  const problems = isRect(e.view) ? [] : [`${where}: view phải là [x, y, rộng, cao]`];
  const { goal, steps, look, traps } = e.lesson ?? {};
  if (!isText(goal) || !Array.isArray(steps) || !steps.length || !isTexts(look) || !isPairs(traps)) return [...problems, `${where}: lesson cần goal, steps (ít nhất một bước), look là danh sách chữ và traps là danh sách cặp chữ`];
  if (steps.every((step) => step.manual)) problems.push(`${where}: không có bước nào với số tự động`);
  steps.forEach((step, i) => {
    const at = `${where}, bước ${i + 1}`;
    if (!isText(step.text) || !isPosition(step.at, path)) problems.push(`${at}: cần text và at (một vị trí trên đường đi mẫu)`);
    if (!optionalText(step.auto)) problems.push(`${at}: auto phải là chữ`);
    if (step.mark !== undefined && !isPoint(step.mark)) problems.push(`${at}: mark phải là một điểm`);
    if (step.sound !== undefined && !SOUNDS.includes(step.sound)) problems.push(`${at}: sound phải là chime hoặc tut`);
    if (step.say !== undefined && !clips.includes(step.say)) problems.push(`${at}: say ${step.say} không phải một câu của voice`);
    if (step.light !== undefined && !LIGHTS.includes(step.light)) problems.push(`${at}: light phải là red hoặc green`);
    if (step.rule !== undefined) problems.push(`${at}: sân ô tô không có bước theo bộ luật (rule)`);
  });
  return problems;
}

function rehearsalProblems(q, i, rules, clips, path) {
  const where = `câu diễn tập ${i + 1}`;
  const problems = Number.isInteger(q.no) && q.no >= 0 && q.no <= 11 && isText(q.scene) && isText(q.why) ? [] : [`${where}: cần no từ 0 tới 11, scene và why`];
  if (!isPosition(q.at, path)) problems.push(`${where}: at không phải một vị trí trên đường đi mẫu`);
  if (q.rule !== undefined) problems.push(`${where}: sân ô tô không có câu diễn tập theo bộ luật (rule)`);
  if (!optionalText(q.whyAuto)) problems.push(`${where}: whyAuto phải là chữ`);
  if (q.hear !== null && !HEARS.includes(q.hear) && !clips.includes(q.hear)) problems.push(`${where}: hear ${q.hear} không phải một câu của voice hay chime, tut, siren`);
  if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 3) return [...problems, `${where}: cần 2 hoặc 3 lựa chọn`];
  if (q.options.filter((o) => o.fault === null).length !== 1) problems.push(`${where}: cần đúng một lựa chọn fault null`);
  for (const option of q.options) {
    if (!isText(option.text) || !optionalText(option.auto)) problems.push(`${where}: lựa chọn thiếu text, hay auto không phải là chữ`);
    const missing = option.fault ? rules.filter((rule) => ![...(rule.exercises.find((e) => e.no === q.no)?.faults ?? []), ...rule.general].some((f) => f.id === option.fault)) : [];
    if (missing.length) problems.push(`${where}: lỗi ${option.fault} không có ở bài ${q.no} hay lỗi chung của ${missing.map((r) => r.id).join(', ')}`);
  }
  return problems;
}

/** What the page reads only on the lesson and rehearsal pages, so the other checks never touch it: checked here so a broken course is refused on loading. */
function shapeProblems(simulator, course) {
  const problems = [];
  if (!Array.isArray(course.path?.segments) || !isTable(course.path.trajectories)) problems.push('sân: path cần segments là danh sách, trajectories là bảng');
  if (!Array.isArray(course.rehearsal)) problems.push('sân: rehearsal phải là danh sách');
  for (const rule of simulator.rules) {
    if (!isTable(rule.automatic)) problems.push(`bộ luật sa hình ${rule.id}: automatic phải là bảng`);
  }
  return problems;
}

/** Lessons and rehearsal questions, checked once the rule sets are sound, since a question's fault must be in every one of them. */
function lessonsProblems(simulator, course) {
  const clips = voiceCatalogue(simulator, course.car).map((c) => c.id);
  return [
    ...course.exercises.flatMap((e) => lessonProblems(e, clips, course.path)),
    ...course.rehearsal.flatMap((q, i) => rehearsalProblems(q, i, simulator.rules, clips, course.path)),
    ...NOS.filter((n) => !course.rehearsal.some((q) => q.no === n)).map((no) => `sân: bài ${no} chưa có câu diễn tập nào`),
  ];
}

function dayProblems(day) {
  if (day === undefined || day === null) return [];
  return isText(day.note) && isPairs(day.order) && isTexts(day.bring) && isTexts(day.car) && isPairs(day.calm) ? [] : ['ngày thi: day cần note là chữ, order và calm là các cặp chữ, bring và car là danh sách chữ'];
}

const isItem = (item) => isText(item?.label) && isText(item.text) && [item.from, item.until].every((day) => day === undefined || DATE.test(day));
const isStep = (step) => [step?.title, step?.summary, step?.source].every(isText) && [undefined, 'theory', 'sim'].includes(step.exam) && Array.isArray(step.items) && step.items.every(isItem);

function journeyProblems({ journey, simulator }) {
  if (journey === undefined || journey === null) return [];
  if (!DATE.test(journey.checked) || !Array.isArray(journey.steps) || !journey.steps.length || !journey.steps.every(isStep)) return ['lộ trình: cần checked là ngày, mỗi bước có title, summary, source và items gồm label, text'];
  const timeline = journey.timeline === undefined || (Array.isArray(journey.timeline) && journey.timeline.length > 1 && journey.timeline.every((t) => isText(t?.label) && isText(t.text) && (t.span === undefined || isText(t.span))));
  return [...(timeline ? [] : ['lộ trình: timeline cần ít nhất hai mốc, mỗi mốc có label, text và span (không bắt buộc) là chữ']), ...(!simulator && journey.steps.some((step) => step.exam === 'sim') ? ['lộ trình: bước exam sim cần simulator'] : [])];
}

/** A module whose sa hình is the motorbike course (A1, A): drawn from its marks, a sample path of SVG pieces, no voice, no gearbox. */
export const isMotorbike = (module) => module.course?.kind === 'motorbike';

const PATH_STEP = 0.2;
const isMotorbikePath = (path) => Array.isArray(path?.segments) && path.segments.every((s) => [1, -1].includes(s?.dir) && Array.isArray(s.pieces) && s.pieces.length && s.pieces.every((p) => isText(p?.d)));
const isMotorbikeStep = (ruleIds, path) => (step) => isText(step?.text) && isPosition(step.at, path) && isPoint(step.mark) && (step.rule === undefined || ruleIds.includes(step.rule)) && [step.say, step.sound].every((v) => v === undefined);
const isMotorbikeLesson = ({ at, view, lesson }, ruleIds, path) => isPoint(at) && isRect(view) && isText(lesson?.goal) && Array.isArray(lesson.steps) && ruleIds.every((id) => lesson.steps.some((step) => !step.rule || step.rule === id)) && lesson.steps.every(isMotorbikeStep(ruleIds, path)) && isTexts(lesson.look) && isPairs(lesson.traps);
const isLabel = (label) => isText(label?.text) && isPoint(label.at) && label.size > 0;

function motorbikeQuestionProblems(q, i, rules, nos, path) {
  const where = `câu diễn tập ${i + 1}`;
  const problems = nos.includes(q.no) && isText(q.scene) && isText(q.why) ? [] : [`${where}: cần no từ 1 tới ${nos.length}, scene và why`];
  if (!isPosition(q.at, path)) problems.push(`${where}: at không phải một vị trí trên đường đi mẫu`);
  if (q.hear !== undefined) problems.push(`${where}: sân xe mô tô không có khẩu lệnh, bỏ hear`);
  if (q.rule !== undefined && !rules.some((rule) => rule.id === q.rule)) return [...problems, `${where}: rule ${q.rule} không phải id một bộ luật sa hình`];
  if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 3) return [...problems, `${where}: cần 2 hoặc 3 lựa chọn`];
  const asked = q.rule === undefined ? rules : rules.filter((rule) => rule.id === q.rule);
  if (q.options.filter((o) => o.fault === null).length !== 1) problems.push(`${where}: cần đúng một lựa chọn fault null`);
  for (const { text, fault } of q.options) {
    const missing = fault ? asked.filter((rule) => ![...rule.general, ...rule.extra].some((f) => f.id === fault)) : [];
    if (!isText(text) || missing.length) problems.push(`${where}: lựa chọn cần text${missing.length ? `; lỗi ${fault} không có trong lỗi chung của ${missing.map((r) => r.id).join(', ')}` : ''}`);
  }
  return problems;
}

/** The motorbike course: its rule sets for as many exercises as it draws, its marks and lessons, then (once those are sound) its rehearsal questions. */
function motorbikeProblems(simulator, theoryRules, course) {
  if (![course.marks, course.texts, course.exercises, course.rehearsal].every(Array.isArray)) return ['sa hình: sân xe mô tô cần marks, texts, exercises và rehearsal là danh sách'];
  const nos = upTo(course.exercises.length);
  const problems = simulator.voice === null ? [] : ['sa hình: sân xe mô tô không có khẩu lệnh, voice phải là null'];
  problems.push(...simRuleProblems(simulator.rules, theoryRules, nos));
  if (!(isPoint(course.size) && course.size.every((v) => v > 0))) problems.push('sân: size phải là [rộng, cao] lớn hơn 0');
  problems.push(...course.texts.filter((label) => !isLabel(label)).map((label) => `sân: chữ ${label?.text} cần text, at và size lớn hơn 0`));
  if (course.exercises.map((e) => e.no).join() !== nos.join()) problems.push(`sân: cần ${nos.length} bài, no từ 1 tới ${nos.length}`);
  problems.push(...course.marks.filter((m) => !MARKS.includes(m?.kind) || !isText(m.d)).map((m) => `sân: nét ${m?.kind} cần kind là line, bar hoặc bump và d là chữ`));
  const path = isMotorbikePath(course.path) ? course.path : { segments: [] };
  if (!path.segments.length) problems.push('sân: path cần segments là danh sách, mỗi đoạn có dir 1 hoặc -1 và ít nhất một mảnh, mỗi mảnh có d là chữ');
  problems.push(...path.segments.flatMap((s, n) => s.pieces.flatMap((p, i) => (isAbsolutePath(p.d, PATH_STEP) ? [] : [`sân: path, mảnh ${i + 1} của đoạn ${n + 1}: d phải là path SVG tuyệt đối (M, L, H, V, A, C, S, Q)`]))));
  const ruleIds = simulator.rules.map((rule) => rule.id);
  problems.push(...course.exercises.filter((e) => !isMotorbikeLesson(e, ruleIds, path)).map((e) => `sân, bài ${e.no}: cần at, view, lesson với goal, steps (mỗi bước có text, at là một vị trí trên đường đi mẫu, mark là một điểm, rule là id một bộ luật; mỗi bộ luật ít nhất một bước), look và traps`));
  if (problems.length) return problems;
  return [
    ...course.rehearsal.flatMap((q, i) => motorbikeQuestionProblems(q, i, simulator.rules, nos, path)),
    ...course.rehearsal.filter((q, i) => i && q.no < course.rehearsal[i - 1].no).map((q) => `sân: câu diễn tập phải theo thứ tự thi, câu bài ${q.no} đứng sau câu bài lớn hơn`),
    ...nos.filter((no) => !course.rehearsal.some((q) => q.no === no)).map((no) => `sân: bài ${no} chưa có câu diễn tập nào`),
  ];
}

function simulatorProblems(module, course) {
  if (!module.simulator) return [];
  if (isMotorbike({ course })) return motorbikeProblems(module.simulator, module.rules, course);
  const shape = shapeProblems(module.simulator, course);
  if (shape.length) return shape;
  const rules = [...simRuleProblems(module.simulator.rules, module.rules), ...module.simulator.rules.flatMap((rule) => carRuleProblems(`bộ luật sa hình ${rule.id}`, rule))];
  return [...rules, ...voiceProblems(module.simulator), ...courseProblems(course), ...(rules.length ? [] : lessonsProblems(module.simulator, course))];
}

/** A module's own questions out of the bank it reads: only those in `pool` when given, critical exactly when in `critical` when given. */
export function ownQuestions({ pool, critical }, bank) {
  const kept = pool ? bank.filter((q) => pool.includes(q.id)) : bank;
  return critical ? kept.map((q) => ({ ...q, critical: critical.includes(q.id) })) : kept;
}

const isIds = (value) => value === undefined || (Array.isArray(value) && value.length > 0 && value.every(Number.isInteger));

function poolProblems({ bank, pool, critical }, questions) {
  if (!(bank === undefined || (isText(bank) && /^[a-z0-9]+$/.test(bank))) || !isIds(pool) || !isIds(critical)) return ['bank phải là id một module; pool và critical là danh sách số câu không rỗng'];
  const ids = new Set(questions.map((q) => q.id));
  const own = new Set(pool ?? ids);
  return [...(pool ?? []).filter((id) => !ids.has(id)).map((id) => `pool có câu ${id}, bộ câu không có`), ...(critical ?? []).filter((id) => !own.has(id)).map((id) => `critical có câu ${id}, không có trong câu của module`)];
}

/** `questions` is the bank the module reads (its own, or `bank`'s); `imageNames` is null in the browser, which cannot list a folder and may hold files of different ages; the tests pass the real list, which also makes sign groups strict. `course` is the module's course.json when it has a simulator. */
export function moduleProblems(module, questions, imageNames, course = null) {
  const pool = poolProblems(module, questions);
  if (pool.length) return pool;
  return [...questionProblems(module, questions, imageNames), ...ruleProblems(module.rules, ownQuestions(module, questions)), ...dayProblems(module.day), ...journeyProblems(module), ...simulatorProblems(module, course)];
}

/** A module whose data has the wrong shape somewhere the checks read is refused, not the whole catalog. */
function checked({ module, questions, course }) {
  try {
    return moduleProblems(module, questions, null, course);
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    return [`dữ liệu sai cấu trúc: ${error.message}`];
  }
}

/** The chapters without any groups its questions do not all match: a browser may briefly hold a new module.json with an old questions.json, or the reverse. */
function matchedChapters({ chapters }, questions) {
  return chapters.map((chapter) => {
    const { groups, ...plain } = chapter;
    return questions.every((q) => q.chapter !== chapter.id || groups?.some((g) => g.id === q.group)) ? chapter : plain;
  });
}

/** Split a fetched dataset into usable modules (by `order`), the licence classes, and what was refused with the reasons. */
export function buildCatalog(dataset) {
  const modules = [];
  const refused = [];
  for (const entry of dataset.entries) {
    const problems = entry.error ? [entry.error] : checked(entry);
    if (problems.length) refused.push({ id: entry.id, problems });
    else modules.push({ ...entry.module, chapters: matchedChapters(entry.module, entry.questions), id: entry.id, questions: ownQuestions(entry.module, entry.questions), course: entry.course ?? null });
  }
  const problems = classProblems(dataset.classes);
  if (problems.length) refused.push({ id: 'classes.json', problems });
  return { modules: modules.sort((a, b) => a.order - b.order), classes: problems.length ? NO_CLASSES : dataset.classes, refused };
}
