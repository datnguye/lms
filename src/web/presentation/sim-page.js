import { isMotorbike } from '../business/catalog.js';
import { upcomingRuleSets } from '../business/exam.js';
import { limitText, optionOrder, rehearsalPassed } from '../business/rehearsal.js';
import { carGlyph, courseSvg, figureSvg, hazardGlyph, markRing, motorbikeSvg } from './course-map.js';
import { ICON, esc, fmtDate } from './format.js';

const CLIP_LABEL = { welcome: 'Câu chào khi vào xe', start: 'Bắt đầu', pass: 'Kết thúc: đạt', fail: 'Kết thúc: trượt' };
/** Chime, tút and siren have no file: Web Audio makes them. */
export const TONES = [
  { id: 'chime', label: 'Chuông hai nốt (tính tong)', text: 'Bánh trước qua vạch vàng vào bài; 5 m sau vạch xuất phát; biển tăng số bài 10' },
  { id: 'tut', label: 'Tiếng tút', text: 'Dừng hay ghép xe được chấp nhận; hết tình huống nguy hiểm' },
  { id: 'siren', label: 'Còi hú', text: 'Tình huống nguy hiểm' },
];
const HEARD = { chime: 'Tính tong', tut: 'Tút', siren: 'Còi hú' };
const HAZARD_VIEW = [15, 12, 30, 24];
const maps = new Map();
const LETTERS = 'ABC';

/** The row label of a voice clip: *Vào bài 5*, *Lỗi: Bánh xe đè vạch* (from the clip's own words). */
export const clipLabel = ({ id, text }) => CLIP_LABEL[id] ?? (id.startsWith('next-') ? `Vào bài ${id.slice(5)}` : `Lỗi: ${text.replace(/\.$/, '')}`);

/** *−5*, *−5 mỗi 5 giây*, *Đình chỉ*, with the exercises a general fault skips. */
export function pointsText(fault) {
  if (fault.points === null) return 'Đình chỉ';
  const every = fault.every === 'once' ? '' : ` mỗi ${limitText(Number.parseInt(fault.every, 10))}`;
  return `−${esc(fault.points)}${every}${fault.exempt.length ? ` (không tính ở bài ${esc(fault.exempt.join(', '))})` : ''}`;
}

const faultTable = (faults) => `<table class="fault-table"><tbody>${faults.map((f) => `<tr><td>${esc(f.text)}</td><td class="num${f.points === null ? ' stop' : ''}">${pointsText(f)}</td></tr>`).join('')}</tbody></table>`;
export const betaTag = (m) => (m.simulator?.beta ? '<span class="tag beta" title="Đang thử nghiệm">Beta</span>' : '');
export const meter = (value, max, label) => `<span class="meter" role="img" aria-label="${esc(label)}"><i style="width:${Math.round((value / max) * 100)}%"></i></span>`;
const emptySim = (m, text) => `<div class="empty">${text} <a class="btn" href="#/m/${m.id}/sim">${ICON.back}Về sa hình</a></div>`;

/** What the next simulator rule set changes, in words, from its own numbers. */
function upcomingNotice(m, rule, today) {
  return upcomingRuleSets(m.simulator.rules, today).filter((up) => up.effective > rule.effective).map((up) => {
    const added = up.general.length + up.extra.length - rule.general.length - rule.extra.length;
    const minutes = up.minutes === rule.minutes ? [] : [`${up.minutes} phút`];
    const tolerance = Object.entries(up.stopTolerance ?? {}).filter(([id, mm]) => mm !== (rule.stopTolerance[id] ?? rule.stopTolerance.default)).map(([id, mm]) => `${id === 'default' ? '' : `${esc(up.exercises.find((e) => e.id === id).short.toLowerCase())} `}dừng cách vạch tới ${esc(mm)} mm`);
    const amber = up.amber === rule.amber ? [] : [up.amber === 'stopUnlessPastLine' ? 'đèn vàng mà chưa tới vạch dừng thì phải dừng' : 'đèn vàng được đi'];
    const parts = [...minutes, ...(added > 0 ? [`thêm ${added} lỗi chung`] : []), ...tolerance, ...amber];
    return `<p class="notice" role="note">${ICON.clock}Từ <b>${fmtDate(up.effective)}</b> sa hình đổi${parts.length ? `: ${parts.join(', ')} (${esc(up.name)})` : ` theo ${esc(up.name)}`}.</p>`;
  }).join('');
}

function baseSvg(ctx, m) {
  const label = `Sơ đồ sân sát hạch: ${m.course.name}`;
  if (!maps.has(m.id)) maps.set(m.id, isMotorbike(m) ? motorbikeSvg(m.course, label) : courseSvg(m.course, ctx.sim.roads(m), label));
  return maps.get(m.id);
}

/** The course cropped to `view` with the car at path position `at`, the step's mark and light. */
function figure(ctx, m, view, { at, mark, light, label }) {
  if (isMotorbike(m)) return figureSvg(baseSvg(ctx, m), view, { label, overlay: mark ? markRing(mark) : '' });
  const pose = ctx.sim.pose(m, ctx.sim.at(m, at));
  return figureSvg(baseSvg(ctx, m), view, { label, light, overlay: `${mark ? markRing(mark) : ''}${carGlyph(m.course.car, pose)}` });
}

function courseMap(ctx, m, rule) {
  const [W, H] = m.course.size;
  const pins = m.course.exercises.map((e) => `<a class="ex-pin" style="left:${(e.at[0] / W) * 100}%;top:${(e.at[1] / H) * 100}%" href="#/m/${m.id}/sim/${e.no}" aria-label="Bài ${e.no}: ${esc(rule.exercises.find((x) => x.no === e.no).name)}">${e.no}</a>`).join('');
  const glyph = (inner) => `<svg class="lg" viewBox="-1.8 -1.8 3.6 3.6" aria-hidden="true">${inner}</svg>`;
  return `<div class="course-wrap">${baseSvg(ctx, m)}${pins}</div>
    <p class="muted course-note">${esc(m.course.note)} Bấm số trên sơ đồ để mở bài.${isMotorbike(m) ? '' : ` <span class="legend-inline">${glyph(hazardGlyph(0, 0))} có thể có tình huống nguy hiểm</span>`}</p>`;
}

function voiceCard(ctx, m) {
  const clips = [...ctx.sim.voice(ctx.catalog.base, m).map((c) => ({ ...c, label: clipLabel(c) })), ...TONES];
  return `<details class="panel voice-card" style="margin-top:16px"><summary>${ICON.sound}<span><b>Nghe khẩu lệnh máy chấm</b><span class="muted">${clips.length} câu và tiếng máy sẽ phát, nghe trước để không bỡ ngỡ</span></span>${ICON.down}</summary>
    <ol class="voice-list">${clips.map((c) => `<li><button class="play" data-play="${esc(c.id)}" aria-label="Nghe: ${esc(c.label)}">${ICON.play}</button><span><b>${esc(c.label)}</b><br><span class="muted">${esc(c.text)}</span></span></li>`).join('')}</ol>
    <p class="muted small" style="margin:10px 0 0">Giọng đọc tổng hợp bằng Piper (giọng vi_VN vais1000, học từ bộ dữ liệu VAIS-1000, giấy phép CC BY 4.0), không phải giọng máy chấm thật.</p></details>`;
}

/** The rule line under a sa hình title, with **Luyện theo** when there is a choice. */
function ruleLine(ctx, m, text, pick) {
  return `<div class="row rule-line"><p class="muted">${esc(ctx.progress.selectedRule(m).name)} · ${text}</p>${pick}</div>`;
}

/** Sa hình `#/m/<id>/sim`: the gearbox, the two steps (lessons, rehearsal), the eleven exercises with the map, the examiner's lines. */
export function simView(ctx, m, pick) {
  const rule = ctx.sim.rule(m);
  const gearbox = ctx.sim.gearbox(m);
  const { seen, rehearsal } = ctx.progress.sim(m);
  const total = m.course.exercises.length;
  const next = ctx.progress.unseen(m)[0] ?? 1;
  const done = seen.length;
  const moto = isMotorbike(m);
  const radio = (value, text) => `<label class="chip-radio"><input type="radio" name="gearbox" value="${value}"${gearbox === value ? ' checked' : ''}> ${text}</label>`;
  const rows = [...rule.exercises].sort((a, b) => a.no - b.no).map((e) => {
    const learnt = seen.includes(e.no);
    const sub = gearbox === 'automatic' && rule.automatic?.[e.no] ? 'Không chấm với số tự động' : e.limitSeconds ? `${ICON.clock}${limitText(e.limitSeconds)}` : moto ? '' : 'Không giới hạn giờ riêng';
    return `<li><a href="#/m/${m.id}/sim/${e.no}" id="ex-${e.no}"><span class="ex-no${learnt ? ' seen' : ''}" aria-hidden="true">${learnt ? '✓' : e.no}</span><span class="ex-name">${learnt ? '<span class="sr-only">Đã học, </span>' : ''}Bài ${e.no} · ${esc(e.name)}${sub ? `<span class="ex-sub">${sub}</span>` : ''}</span>${ICON.chev}</a></li>`;
  }).join('');
  return `<div class="page-head"><h1>Sa hình · ${esc(m.short)} ${betaTag(m)}</h1>
      ${moto ? '' : `<fieldset class="gearbox seg"><legend>Xe bạn thi</legend>${radio('manual', 'Số sàn')}${radio('automatic', 'Số tự động')}</fieldset>`}</div>
    ${ruleLine(ctx, m, `${rule.exercises.length} bài · ${rule.minutes} phút · đạt từ ${rule.passMark}/${rule.start}`, pick)}
    ${m.simulator.beta ? `<p class="notice beta-note" role="note">${ICON.info}Sa hình đang thử nghiệm: nội dung có thể còn chỗ chưa khớp với sân bạn thi. Thấy sai ở đâu, hãy báo để trang sửa.</p>` : ''}
    ${upcomingNotice(m, rule, ctx.progress.today())}
    <div class="grid-2 paths">
      <a class="panel path-card" href="#/m/${m.id}/sim/${next}"><span class="path-ico" aria-hidden="true">${ICON.cap}</span><h2>1. Học từng bài</h2>
        <p class="muted">${moto ? 'Ga, phanh, hướng nhìn theo thứ tự, mốc tham khảo, lỗi hay mắc.' : `Thao tác ${gearbox === 'manual' ? 'côn, phanh, số' : 'phanh, cần số'} theo thứ tự, mốc căn, lỗi hay mắc.`}</p>
        ${meter(done, total, `Đã học ${done}/${total} bài`)}<p class="path-state">Đã học <b>${done}/${total}</b> bài</p>
        <span class="path-go">${done ? `Học tiếp bài ${next}` : 'Bắt đầu từ bài 1'} ${ICON.chev}</span></a>
      <a class="panel path-card" href="#/m/${m.id}/sim/rehearse"><span class="path-ico" aria-hidden="true">${ICON.play}</span><h2>2. Diễn tập bài thi</h2>
        <p class="muted">${moto ? 'Đọc tình huống, chọn việc phải làm; chọn sai bị trừ điểm như máy chấm.' : 'Nghe khẩu lệnh như thi thật, chọn việc phải làm; chọn sai bị trừ điểm như máy chấm.'}</p>
        ${rehearsal ? `${meter(rehearsal.score, rule.start, `Lần gần nhất ${rehearsal.score}/${rule.start}`)}<p class="path-state">Lần gần nhất <b>${esc(rehearsal.score)}/${rule.start}</b> · ${rehearsal.pass ? '<span class="ok-t">✓ Đạt</span>' : '<span class="bad-t">✕ Không đạt</span>'}</p>` : '<p class="path-state">Chưa diễn tập lần nào</p>'}
        <span class="path-go">Diễn tập ${total} bài ${ICON.chev}</span></a>
    </div>
    <div class="sim-grid list-first" style="margin-top:16px">
      <section class="panel" aria-labelledby="h-ex" id="bai"><h2 id="h-ex">${total} bài sát hạch</h2><ol class="ex-links">${rows}</ol>
        <details class="general" id="general"><summary>Lỗi chung (mọi nơi trên sân) ${ICON.down}</summary>${faultTable([...rule.general, ...rule.extra])}</details></section>
      <section class="panel" aria-labelledby="h-course"><h2 id="h-course">Sơ đồ sân</h2>${courseMap(ctx, m, rule)}</section>
    </div>
    ${m.simulator.voice ? voiceCard(ctx, m) : ''}`;
}

const soundTag = (step) => (step.sound ? ` <span class="tag">${step.sound === 'tut' ? 'tút' : 'tính tong'}</span>` : '');

/** Thẻ bài `#/m/<id>/sim/<no>`: the step figure, the steps for the gearbox, reference points, traps and the fault table. */
export function exerciseView(ctx, m, no) {
  const rule = ctx.sim.rule(m);
  const exercise = rule.exercises.find((e) => e.no === no);
  if (!exercise) return emptySim(m, 'Không có bài này.');
  const gearbox = ctx.sim.gearbox(m);
  const card = ctx.sim.lesson(m, no);
  const { steps } = card;
  const at = Math.min(ctx.ui.card?.no === no ? ctx.ui.card.step : 0, steps.length - 1);
  const step = steps[at];
  const moto = isMotorbike(m);
  const skip = gearbox === 'automatic' && rule.automatic?.[no];
  const stops = exercise.faults.filter((f) => f.points === null).length;
  const last = m.course.exercises.length;
  const course = m.course.exercises.find((e) => e.no === no);
  const fig = figure(ctx, m, course.view, { ...step, label: `Bài ${no}, bước ${at + 1}: ${step.text}` });
  const tones = [...new Set(steps.map((s) => s.sound).filter(Boolean))];
  return `<div class="ex-head"><h1><span class="ex-no big" aria-hidden="true">${no}</span>Bài ${no} · ${esc(exercise.name)}</h1><div class="row">${no > 1 ? `<a class="btn" href="#/m/${m.id}/sim/${no - 1}" aria-label="Bài trước: bài ${no - 1}">${ICON.left}Bài ${no - 1}</a>` : ''}${no < last ? `<a class="btn" href="#/m/${m.id}/sim/${no + 1}" aria-label="Bài sau: bài ${no + 1}">Bài ${no + 1}${ICON.right}</a>` : ''}</div></div>
    <p class="lead">${esc(card.goal)}</p>
    <ul class="facts-row">${exercise.limitSeconds ? `<li>${ICON.clock}${limitText(exercise.limitSeconds)}</li>` : ''}${moto ? '' : `<li>${gearbox === 'automatic' ? 'Số tự động' : 'Số sàn'}</li>`}${stops && !skip ? `<li class="bad-t">${stops} lỗi đình chỉ</li>` : ''}${skip ? '<li><span class="tag">Không chấm với xe số tự động</span></li>' : ''}</ul>
    <div class="ex-grid">
      <section class="panel" aria-labelledby="h-watch"><h2 id="h-watch">Xem từng bước</h2>
        <div class="step-fig" id="step-fig">${fig}</div>
        <p class="step-now"><b>Bước ${at + 1}/${steps.length}</b> · ${esc(step.text)}</p>
        <div class="row step-ctl"><button id="step-prev" ${at === 0 ? 'disabled' : ''}>${ICON.left}Bước trước</button><button id="step-play" class="${at === steps.length - 1 ? '' : 'primary'}">${ctx.ui.cardPlay ? `${ICON.pause}Tạm dừng` : `${ICON.play}Tự chạy`}</button><button id="step-next" ${at === steps.length - 1 ? 'disabled' : ''}>Bước sau${ICON.right}</button></div>
        ${moto ? '' : '<p class="muted fig-key"><span class="key-car" aria-hidden="true"></span> xe thi · <svg class="lg" viewBox="-2 -2 4 4" aria-hidden="true"><circle r="1.6" fill="none" stroke="#f0c419" stroke-width=".35"/><circle r=".35" fill="#f0c419"/></svg> chỗ cần căn</p>'}
      </section>
      <section class="panel" aria-labelledby="h-steps"><h2 id="h-steps">Các bước${moto ? '' : ` (${gearbox === 'automatic' ? 'số tự động' : 'số sàn'})`}</h2>
        <ol class="step-list">${steps.map((s, i) => `<li class="${i === at ? 'now' : i < at ? 'done' : ''}"><button class="step-btn" data-step="${i}"${i === at ? ' aria-current="step"' : ''}><span class="step-no">${i + 1}</span><span>${esc(s.text)}${soundTag(s)}</span></button></li>`).join('')}</ol>
      </section>
    </div>
    <div class="ex-grid" style="margin-top:16px">
      <section class="panel" aria-labelledby="h-look"><h2 id="h-look">${moto ? 'Cách đi tham khảo' : 'Mốc căn tham khảo'}</h2><ul class="tick-list">${(skip ? [`Xe số tự động: thông tư không nói máy chấm bài này ra sao. Thường chỉ cần tăng quá ${rule.speedLimit} km/h rồi giảm dưới ${rule.speedLimit} km/h (chưa kiểm chứng); hỏi trung tâm bạn thi.`] : card.look).map((t) => `<li>${esc(t)}</li>`).join('')}</ul><p class="muted small">${moto ? 'Theo cách các trường hay dạy, trên sân mẫu.' : 'Mốc theo cách các trường hay dạy, trên sân mẫu. Mỗi xe, mỗi sân lệch một chút: hỏi thầy mốc của đúng xe bạn thi.'}</p></section>
      ${skip ? '' : `<section class="panel" aria-labelledby="h-traps"><h2 id="h-traps">Hay sai và cách tránh</h2><dl class="traps">${card.traps.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>${moto ? '<p class="muted small">Theo cách các trường hay dạy, trên sân mẫu.</p>' : ''}</section>`}
    </div>
    ${moto ? `<section class="panel" style="margin-top:16px" aria-labelledby="h-faults"><h2 id="h-faults">Lỗi bị trừ (cả lượt thi)</h2>${faultTable([...rule.general, ...rule.extra])}</section>` : `<section class="panel" style="margin-top:16px" aria-labelledby="h-faults"><h2 id="h-faults">Lỗi bị trừ ở bài ${no}</h2>${skip ? `<p class="muted">${esc(skip)}</p>` : faultTable(exercise.faults)}
      <div class="row" style="margin-top:8px">${no >= 2 ? `<button class="btn-sm" data-play="next-${no}">${ICON.sound}Nghe máy đọc tên bài</button>` : `<button class="btn-sm" data-play="start">${ICON.sound}Nghe «Bắt đầu thi»</button>`}${tones.map((t) => `<button class="btn-sm" data-play="${t}">${ICON.sound}${HEARD[t]}</button>`).join('')}</div></section>`}
    <div class="row ex-foot">${ctx.sim.rehearsal(m, no).length ? `<a class="btn primary" href="#/m/${m.id}/sim/rehearse/${no}">${ICON.play}Diễn tập bài ${no}</a>` : ''}${no < last ? `<a class="btn" href="#/m/${m.id}/sim/${no + 1}">Học bài ${no + 1}${ICON.right}</a>` : `<a class="btn" href="#/m/${m.id}/sim/rehearse">${ICON.play}Diễn tập ${last} bài</a>`}<a class="btn" href="#/m/${m.id}/sim">${ICON.back}Về sa hình</a></div>`;
}

/** What the learner hears with a question: the examiner's line, or *Tính tong*, *Tút*, *Còi hú*. */
export function heardText(ctx, m, hear) {
  return HEARD[hear] ?? ctx.sim.voice(ctx.catalog.base, m).find((c) => c.id === hear)?.text ?? '';
}

function rehearsalResult(ctx, m, state, questions, rule, title) {
  const pass = rehearsalPassed(state, rule);
  const reason = state.stopped ? `Ở bài thi thật, lần thi dừng ở lỗi đình chỉ <b>${esc(state.stopped.text)}</b>. Bạn vẫn diễn tập hết để biết cách làm đúng.` : !pass ? `Dưới ${rule.passMark} điểm là trượt.` : state.log.length ? `Đạt, nhưng còn ${state.log.length} chỗ bị trừ điểm: ôn lại bên dưới.` : 'Bạn đã chọn đúng việc phải làm ở mọi tình huống.';
  const misses = [...new Map(state.log.map((l) => [`${l.no} ${l.fault.id}`, l])).values()];
  return `<h1>${title}</h1><section class="panel result-card ${pass ? 'pass' : 'fail'}" aria-labelledby="h-rr"><h2 id="h-rr" tabindex="-1">${pass ? '✓ Đạt' : '✕ Không đạt'} · ${state.score}/${rule.start}</h2>
    <p>${reason} ${state.log.length ? `Sai ${state.log.length}/${questions.length} câu.` : 'Không sai câu nào.'}</p>
    ${state.log.length ? `<h3>Cần ôn lại</h3><ul class="miss-list">${misses.map((l) => `<li><span class="num${l.fault.points === null ? ' stop' : ''}">${pointsText(l.fault)}</span><span>${esc(l.fault.text)} · ${l.no ? `<a href="#/m/${m.id}/sim/${l.no}">Xem lại bài ${l.no}</a>` : `<a href="#/m/${m.id}/sim" data-open="general">Xem lỗi chung</a>`}</span></li>`).join('')}</ul>` : ''}
    <div class="row"><button id="reh-again" class="primary">${ICON.refresh}Diễn tập lại</button><a class="btn" href="#/m/${m.id}/sim">${ICON.back}Về sa hình</a></div></section>`;
}

/** Diễn tập `#/m/<id>/sim/rehearse[/<no>]`: one question at a time, scored by the simulator rule set; then the result. */
export function rehearsalView(ctx, m, questions, state) {
  if (!state) return emptySim(m, 'Không có câu diễn tập cho bài này.');
  const rule = ctx.sim.rule(m);
  const title = state.no ? `Diễn tập bài ${state.no}` : `Diễn tập ${m.course.exercises.length} bài`;
  if (state.done) return rehearsalResult(ctx, m, state, questions, rule, title);
  const q = questions[state.i];
  const name = q.no ? rule.exercises.find((e) => e.no === q.no).name : '';
  const view = q.no ? m.course.exercises.find((e) => e.no === q.no).view : null;
  const label = q.no ? `Bài ${q.no}: ${name}` : 'Tình huống nguy hiểm';
  const hazardView = () => {
    const pose = ctx.sim.pose(m, ctx.sim.at(m, q.at));
    return [pose.x - HAZARD_VIEW[0], pose.y - HAZARD_VIEW[1], HAZARD_VIEW[2], HAZARD_VIEW[3]];
  };
  const fig = figure(ctx, m, view ?? hazardView(), { at: q.at, light: q.light, label });
  const answered = state.picked !== null;
  const picked = answered ? q.options[state.picked] : null;
  const low = state.score < rule.passMark || state.stopped;
  const options = optionOrder(state.draws[state.i], q.options.length).map((k, pos) => {
    const o = q.options[k];
    const cls = !answered ? '' : !o.fault ? 'right' : k === state.picked ? 'wrong' : 'dim';
    const verdict = answered && !o.fault ? '<span class="verdict">✓ Đúng</span>' : answered && k === state.picked ? '<span class="verdict">✕ Bạn chọn</span>' : '';
    return `<button class="reh-opt ${cls}" data-pick="${k}"${answered ? ' disabled' : ''}><span class="opt-k">${LETTERS[pos]}</span><span>${esc(o.text)}</span>${verdict}</button>`;
  }).join('');
  const verdict = !answered ? '' : `<div class="reh-verdict ${picked.fault ? 'bad' : 'good'}">${picked.fault ? `<p><b>Máy chấm: ${pointsText(picked.fault)}</b> · ${esc(picked.fault.text)}</p>${picked.fault.points === null ? '<p>Ở bài thi thật, lỗi này dừng bài thi ngay: trượt. Ở đây bạn vẫn làm tiếp để học hết.</p>' : ''}` : '<p><b>✓ Đúng, không bị trừ điểm.</b></p>'}<p>${esc(q.why)}</p>
    <div class="row"><button id="reh-next" class="primary">${state.i + 1 < questions.length ? 'Câu tiếp' : 'Xem kết quả'}${ICON.right}</button>${q.no ? `<a class="btn" href="#/m/${m.id}/sim/${q.no}">${ICON.cap}Xem lại bài ${q.no}</a>` : ''}</div></div>`;
  return `<div class="reh-bar"><h1>${title}</h1><span class="muted">Câu ${state.i + 1}/${questions.length}</span>${state.stopped ? '<span class="tag bad">✕ Đã bị đình chỉ</span>' : ''}<b class="reh-score${low ? ' low' : ''}"><small>Điểm </small>${state.score}<small>/${rule.start}</small></b></div>
    <div class="reh-grid">
      <div class="panel reh-fig"><p class="reh-where">${q.no ? `<span class="ex-no" aria-hidden="true">${q.no}</span><span><b>Bài ${q.no}</b> · ${esc(name)}</span>` : '<b class="bad-t">⚠ Tình huống nguy hiểm</b>'}</p>${fig}</div>
      <section class="panel reh-q" aria-labelledby="reh-h">
        ${q.hear ? `<p class="heard">${ICON.sound}<span>${esc(heardText(ctx, m, q.hear))}</span><button class="btn-sm" data-play="${esc(q.hear)}" aria-label="Nghe lại">${ICON.play}Nghe lại</button></p>` : ''}
        <p class="reh-scene">${esc(q.scene)}</p>
        <h2 id="reh-h" tabindex="-1">Bạn làm gì tiếp?</h2>
        <div class="reh-opts">${options}</div>
        ${verdict}
      </section>
    </div>`;
}

/** Ngày thi `#/m/<id>/day`: the order of the day, what to bring, getting into the car, staying calm, the đình chỉ faults. */
export function dayView(ctx, m) {
  if (!m.day) return `<div class="empty">Module này chưa có trang ngày thi. <a href="#/m/${m.id}">Về ${esc(m.short)}</a></div>`;
  const { checks } = ctx.progress.sim(m);
  const check = (list) => `<ul class="check-list">${list.map((t) => `<li><label><input type="checkbox" data-check="${esc(t)}"${checks[t] ? ' checked' : ''}> ${esc(t)}</label></li>`).join('')}</ul>`;
  const rule = m.simulator ? ctx.sim.rule(m) : null;
  const groups = new Map();
  if (rule) {
    for (const e of rule.exercises) for (const f of e.faults.filter((x) => x.points === null)) groups.set(f.text, [...(groups.get(f.text) ?? []), e.no]);
    for (const f of [...rule.general, ...rule.extra].filter((x) => x.points === null)) groups.set(f.text, groups.get(f.text) ?? []);
  }
  return `<h1>Chuẩn bị ngày thi</h1><p class="lead">Biết trước cả buổi thi sẽ diễn ra thế nào, để lúc lên xe bạn chỉ còn việc lái.</p>
    <div class="ex-grid">
      <section class="panel" aria-labelledby="h-order"><h2 id="h-order">Thứ tự trong ngày</h2><ol class="timeline">${m.day.order.map(([a, b]) => `<li><b>${esc(a)}</b><span class="muted">${esc(b)}</span></li>`).join('')}</ol><p class="muted small">${esc(m.day.note)}</p></section>
      <section class="panel" aria-labelledby="h-bring"><h2 id="h-bring">Mang theo</h2>${check(m.day.bring)}</section>
    </div>
    <div class="ex-grid" style="margin-top:16px">
      <section class="panel" aria-labelledby="h-car"><h2 id="h-car">Lên xe sa hình</h2>${check(m.day.car)}${m.simulator ? `<div class="row"><button class="btn-sm" data-play="welcome">${ICON.sound}Nghe câu chào</button><button class="btn-sm" data-play="start">${ICON.sound}Nghe «Bắt đầu thi»</button></div>` : ''}</section>
      <section class="panel" aria-labelledby="h-calm"><h2 id="h-calm">Giữ bình tĩnh</h2><dl class="traps">${m.day.calm.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl></section>
    </div>
    ${rule ? `<section class="panel" style="margin-top:16px" aria-labelledby="h-stop"><h2 id="h-stop">Lỗi đình chỉ</h2><p class="muted">Mắc một lỗi đình chỉ là bài thi dừng ngay, dù còn bao nhiêu điểm. Biết trước để tránh, các lỗi khác chỉ bị trừ điểm.</p>
      <ul class="miss-list">${[...groups].map(([text, nos]) => `<li><span class="num stop">Đình chỉ</span><span>${esc(text)} · ${nos.length ? nos.map((no) => `<a href="#/m/${m.id}/sim/${no}">bài ${no}</a>`).join(', ') : 'mọi nơi trên sân'}</span></li>`).join('')}</ul></section>` : ''}
    <div class="row ex-foot">${m.simulator ? `<a class="btn primary" href="#/m/${m.id}/sim/rehearse">${ICON.play}Diễn tập sa hình</a>` : ''}<a class="btn" href="#/m/${m.id}">${ICON.back}Về ${esc(m.short)}</a></div>`;
}
