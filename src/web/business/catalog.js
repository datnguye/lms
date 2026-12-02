/** Check one module's data against the spec; every problem is a Vietnamese sentence for the page, an empty list means well-formed. */
import { samplePath } from './course.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const EVERY = ['once', '3s', '5s', '120s'];
const LIMIT_KEYS = ['seconds', 'mm', 'rpm', 'm', 'kmh'];
const AMBER = ['go', 'stopUnlessPastLine'];
const SIGN_KINDS = ['stop', 'pedestrian', 'slopeUp', 'slopeDown', 'straight', 'junction', 'signals', 'parking', 'railNoBarrier', 'railCross', 'gearUp', 'gearDown', 'gearEnd'];
const REQUIRED_SIGNS = { 2: ['stop', 'pedestrian'], 3: ['stop', 'slopeUp', 'slopeDown'], 5: ['straight', 'junction', 'signals'], 7: ['parking'], 8: ['parking'], 9: ['railNoBarrier', 'railCross', 'stop'], 10: ['gearUp', 'gearDown', 'gearEnd'] };
const HAZARDS_BY_TYPE = { 1: 5, 2: 3 };
const TOLERANCE = 0.05;
const NOS = Array.from({ length: 11 }, (_, i) => i + 1);

function questionProblems(module, questions, imageNames) {
  const chapters = new Set(module.chapters.map((c) => c.id));
  const images = imageNames && new Set(imageNames);
  const problems = questions.every((q, i) => q.id === i + 1) ? [] : ['id câu hỏi phải liên tục từ 1'];
  for (const q of questions) {
    if (q.options.length < 2 || q.options.length > 4) problems.push(`câu ${q.id} cần 2 đến 4 đáp án`);
    if (!Number.isInteger(q.answer) || q.answer < 1 || q.answer > q.options.length) problems.push(`câu ${q.id} có answer ${q.answer} nhưng chỉ ${q.options.length} đáp án`);
    if (!chapters.has(q.chapter)) problems.push(`câu ${q.id} thuộc chương ${q.chapter}, chương này không có trong chapters`);
    if (images && q.image && !images.has(q.image)) problems.push(`câu ${q.id} thiếu images/${q.image}`);
  }
  return problems;
}

function drawProblems(rule, questions) {
  const total = rule.draw.reduce((sum, step) => sum + step.count, 0);
  const problems = total === rule.questions ? [] : [`bộ luật ${rule.id}: draw cộng lại ${total}, không phải ${rule.questions}`];
  for (const step of rule.draw) {
    const critical = step.from === 'critical';
    const pool = questions.filter((q) => (critical ? q.critical : q.chapter === step.chapter && !q.critical)).length;
    if (pool < step.count) problems.push(`bộ luật ${rule.id}: rút ${step.count} câu từ ${critical ? 'câu điểm liệt' : `chương ${step.chapter}`}, nhưng chỉ có ${pool}`);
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

function faultProblems(where, faults) {
  const problems = new Set(faults.map((f) => f.id)).size === faults.length ? [] : [`${where}: id lỗi phải duy nhất`];
  for (const fault of faults) {
    if (!fault.text) problems.push(`${where}: lỗi ${fault.id} thiếu text`);
    if (!EVERY.includes(fault.every)) problems.push(`${where}: lỗi ${fault.id} có every ${fault.every} không hợp lệ`);
    if (!(fault.points === null || fault.points > 0)) problems.push(`${where}: lỗi ${fault.id} có points phải lớn hơn 0 hoặc null`);
    if (fault.limit && !LIMIT_KEYS.some((key) => typeof fault.limit[key] === 'number')) problems.push(`${where}: lỗi ${fault.id} có limit không hợp lệ`);
    if (!Array.isArray(fault.exempt) || !fault.exempt.every((no) => NOS.includes(no))) problems.push(`${where}: lỗi ${fault.id} có exempt phải là danh sách số bài 1–11`);
  }
  return problems;
}

function simRuleProblems(rules, theoryRules) {
  if (!rules.length) return ['sa hình: không có bộ luật sa hình nào'];
  return rules.flatMap((rule, i) => {
    const where = `bộ luật sa hình ${rule.id}`;
    const problems = theoryRules.some((r) => r.id === rule.id && r.effective === rule.effective) ? [] : [`${where}: phải cùng id và effective với một bộ luật thi`];
    if (i && rule.effective <= rules[i - 1].effective) problems.push(`${where}: effective phải tăng dần`);
    if (!(rule.minutes > 0)) problems.push(`${where}: minutes phải lớn hơn 0`);
    if (!(rule.passMark >= 1 && rule.passMark <= rule.start)) problems.push(`${where}: passMark phải từ 1 đến ${rule.start}`);
    if (!(rule.speedLimit > 0 && rule.stopTolerance.default > 0)) problems.push(`${where}: speedLimit và stopTolerance.default phải lớn hơn 0`);
    const unknown = Object.keys(rule.stopTolerance).filter((id) => id !== 'default' && !rule.exercises.some((e) => e.id === id));
    if (unknown.length) problems.push(`${where}: stopTolerance có khóa ${unknown.join(', ')}, phải là default hoặc id một bài`);
    if (!AMBER.includes(rule.amber)) problems.push(`${where}: amber phải là go hoặc stopUnlessPastLine`);
    if (rule.exercises.map((e) => e.no).join() !== NOS.join()) problems.push(`${where}: cần 11 bài, no từ 1 tới 11`);
    problems.push(...faultProblems(`${where}, lỗi chung`, [...rule.general, ...rule.extra]));
    rule.exercises.forEach((e) => problems.push(...faultProblems(`${where}, bài ${e.no}`, e.faults)));
    return problems;
  });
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

const isTable = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/** What the page reads only while driving, so the other checks never touch it: checked here so a broken course is refused on loading. */
function shapeProblems(simulator, course) {
  const { autopilot, car, exercises } = course;
  const problems = [];
  if (!Array.isArray(autopilot?.steps) || !Array.isArray(autopilot.segments) || !isTable(autopilot.trajectories)) problems.push('sân: autopilot cần steps và segments là danh sách, trajectories là bảng');
  else autopilot.steps.forEach((step, i) => {
    const ok = step.to === undefined ? step.green === true || typeof step.wait === 'number' : step.speed > 0;
    if (!ok) problems.push(`sân: bước ${i + 1} của autopilot cần speed lớn hơn 0 (bước có to) hoặc wait là số hay green (bước đứng)`);
  });
  if (!isTable(car.ratios)) problems.push('sân: car.ratios phải là bảng hệ số theo số');
  if (!exercises.some((e) => Array.isArray(e.cycle))) problems.push('sân: cần một bài có cycle (pha đèn)');
  for (const rule of simulator.rules) {
    if (!isTable(rule.automatic)) problems.push(`bộ luật sa hình ${rule.id}: automatic phải là bảng`);
  }
  return problems;
}

function simulatorProblems(module, course) {
  if (!module.simulator) return [];
  const shape = shapeProblems(module.simulator, course);
  if (shape.length) return shape;
  return [...simRuleProblems(module.simulator.rules, module.rules), ...voiceProblems(module.simulator), ...courseProblems(course)];
}

/** `imageNames` is null in the browser, which cannot list a folder; the tests pass the real list. `course` is the module's course.json when it has a simulator. */
export function moduleProblems(module, questions, imageNames, course = null) {
  return [...questionProblems(module, questions, imageNames), ...ruleProblems(module.rules, questions), ...simulatorProblems(module, course)];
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

/** Split a fetched dataset into usable modules (by `order`) and refused ones with their reasons. */
export function buildCatalog(dataset) {
  const modules = [];
  const refused = [];
  for (const entry of dataset.entries) {
    const problems = entry.error ? [entry.error] : checked(entry);
    if (problems.length) refused.push({ id: entry.id, problems });
    else modules.push({ ...entry.module, id: entry.id, questions: entry.questions, course: entry.course ?? null });
  }
  return { modules: modules.sort((a, b) => a.order - b.order), refused };
}
