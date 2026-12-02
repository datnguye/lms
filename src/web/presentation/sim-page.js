import { limitText } from '../business/autopilot.js';
import { upcomingRuleSets } from '../business/exam.js';
import { SIGN_LEGEND, courseSvg, hazardGlyph, signGlyph } from './course-map.js';
import { ICON, esc, fmtDate } from './format.js';

const CLIP_LABEL = { welcome: 'Câu chào khi vào xe', start: 'Bắt đầu', pass: 'Kết thúc: đạt', fail: 'Kết thúc: trượt' };
/** Chime, tút and siren have no file: Web Audio makes them. */
export const TONES = [
  { id: 'chime', label: 'Chuông hai nốt (tính tong)', text: 'Bánh trước qua vạch vàng vào bài; 5 m sau vạch xuất phát; biển tăng số bài 10' },
  { id: 'tut', label: 'Tiếng tút', text: 'Dừng hay ghép xe được chấp nhận; hết tình huống nguy hiểm' },
  { id: 'siren', label: 'Còi hú', text: 'Tình huống nguy hiểm' },
];
const maps = new Map();
const decimal = (v) => String(v).replace('.', ',');

export const clipLabel = (id) => CLIP_LABEL[id] ?? (id.startsWith('next-') ? `Vào bài ${id.slice(5)}` : 'Lỗi');

/** *−5*, *−5 mỗi 5 giây*, *Đình chỉ*, with the exercises a general fault skips. */
function pointsText(fault) {
  if (fault.points === null) return 'Đình chỉ';
  const every = fault.every === 'once' ? '' : ` mỗi ${limitText(Number.parseInt(fault.every, 10))}`;
  return `−${fault.points}${every}${fault.exempt.length ? ` (không tính ở bài ${fault.exempt.join(', ')})` : ''}`;
}

const faultTable = (faults) => `<table class="fault-table"><tbody>${faults.map((f) => `<tr><td>${esc(f.text)}</td><td class="num${f.points === null ? ' stop' : ''}">${pointsText(f)}</td></tr>`).join('')}</tbody></table>`;

/** What the next simulator rule set changes, in words, from its own numbers. */
function upcomingNotice(m, rule, today) {
  return upcomingRuleSets(m.simulator.rules, today).filter((up) => up.effective > rule.effective).map((up) => {
    const added = up.extra.length - rule.extra.length;
    const tolerance = Object.entries(up.stopTolerance).filter(([id, mm]) => mm !== (rule.stopTolerance[id] ?? rule.stopTolerance.default)).map(([id, mm]) => `${id === 'default' ? '' : `${up.exercises.find((e) => e.id === id).short.toLowerCase()} `}dừng cách vạch tới ${mm} mm`);
    const amber = up.amber === rule.amber ? [] : [up.amber === 'stopUnlessPastLine' ? 'đèn vàng mà chưa tới vạch dừng thì phải dừng' : 'đèn vàng được đi'];
    const parts = [...(added > 0 ? [`thêm ${added} lỗi chung`] : []), ...tolerance, ...amber];
    return `<p class="notice" role="note">${ICON.clock}Từ <b>${fmtDate(up.effective)}</b> sa hình đổi${parts.length ? `: ${parts.join(', ')} (${esc(up.name)})` : ` theo ${esc(up.name)}`}.</p>`;
  }).join('');
}

function courseMap(ctx, m, rule) {
  if (!maps.has(m.id)) maps.set(m.id, courseSvg(m.course, ctx.sim.roads(m), `Sơ đồ sân sát hạch: ${m.course.name}`));
  const [W, H] = m.course.size;
  const pins = m.course.exercises.map((e) => {
    const name = rule.exercises.find((x) => x.no === e.no).name;
    const on = ctx.ui.simFocus === e.no;
    return `<button class="ex-pin${on ? ' focus' : ''}" style="left:${(e.at[0] / W) * 100}%;top:${(e.at[1] / H) * 100}%" data-ex="${e.no}" aria-pressed="${on}" aria-label="Bài ${e.no}: ${esc(name)}">${e.no}</button>`;
  }).join('');
  const glyph = (inner) => `<svg class="lg" viewBox="-1.8 -1.8 3.6 3.6" aria-hidden="true">${inner}</svg>`;
  const { car } = m.course;
  return `<div class="course-wrap">${maps.get(m.id)}${pins}</div>
    <p class="muted course-note">${esc(m.course.note)} Xe sát hạch dài ${decimal(car.length)} m, rộng ${decimal(car.width)} m. <span class="legend-inline">${glyph(hazardGlyph(0, 0))} vị trí có thể có tình huống nguy hiểm</span> · <span class="legend-inline">biển: ${SIGN_LEGEND.map(([kind, text]) => `${glyph(signGlyph(0, 0, kind))} ${text}`).join(', ')}</span> · <span class="legend-inline"><span class="haz-key" aria-hidden="true">▭</span> chuồng thi</span></p>`;
}

function exerciseList(ctx, rule, automatic) {
  const rows = [...rule.exercises].sort((a, b) => a.no - b.no).map((e) => {
    const on = ctx.ui.simFocus === e.no;
    const skipped = automatic ? rule.automatic[e.no] : null;
    const meta = skipped ? '<span class="tag">Không chấm với xe số tự động</span>' : e.limitSeconds ? `${ICON.clock}${limitText(e.limitSeconds)}` : '';
    return `<li id="ex-${e.no}" data-no="${e.no}"${on ? ' class="focus"' : ''}><details${on ? ' open' : ''}><summary><span class="ex-no" aria-hidden="true">${e.no}</span><span class="ex-name">${esc(e.name)}</span><span class="muted ex-meta">${meta}</span></summary>
      ${skipped ? `<p class="muted">${esc(skipped)}</p>` : ''}${faultTable(e.faults)}</details></li>`;
  }).join('');
  return `<ol class="ex-list">${rows}<li><details><summary><span class="ex-no" aria-hidden="true">✱</span><span class="ex-name">Lỗi chung</span><span class="muted ex-meta">mọi nơi trên sân</span></summary>${faultTable([...rule.general, ...rule.extra])}</details></li></ol>`;
}

function voiceList(ctx, m) {
  const clips = [...ctx.sim.voice(ctx.catalog.base, m).map((c) => ({ ...c, label: clipLabel(c.id) })), ...TONES];
  return `<ol class="voice-list">${clips.map((c) => `<li><button class="play" data-play="${c.id}" aria-label="Nghe: ${esc(c.label)}">${ICON.play}</button><span><b>${esc(c.label)}</b><br><span class="muted">${esc(c.text)}</span></span></li>`).join('')}</ol>`;
}

/** Sa hình `#/m/<id>/sim`: course map, the gearbox and the auto-driven exam, exercises with their faults, the examiner's lines. */
export function simView(ctx, m) {
  const rule = ctx.sim.rule(m);
  const gearbox = ctx.sim.gearbox(m);
  const radio = (value, text) => `<label class="chip-radio"><input type="radio" name="gearbox" value="${value}"${gearbox === value ? ' checked' : ''}> ${text}</label>`;
  return `<h1>Sa hình · ${esc(m.short)}</h1>
    <p class="muted">${rule.exercises.length} bài liên hoàn · ${rule.minutes} phút · đạt từ ${rule.passMark}/${rule.start} điểm · ${esc(rule.name)}</p>
    ${upcomingNotice(m, rule, ctx.progress.today())}
    <div class="sim-grid">
      <section class="panel" aria-labelledby="h-course"><h2 id="h-course">Sơ đồ sân</h2>${courseMap(ctx, m, rule)}</section>
      <section class="panel" aria-labelledby="h-drive"><h2 id="h-drive">Xem thi tự động</h2>
        <fieldset class="gearbox"><legend>Hộp số</legend>${radio('manual', 'Số sàn')}${radio('automatic', 'Số tự động')}</fieldset>
        <div class="row" style="margin-top:14px"><a class="btn primary" id="sim-demo" href="#/m/${m.id}/sim/drive">${ICON.play}Xem thi sa hình tự động</a></div>
        <p class="muted" style="font-size:.88rem;margin:6px 0 0">Xe tự thi trọn ${rule.exercises.length} bài, chỉ rõ từng thao tác và cách làm từng bài.</p>
        <p class="notice" role="note" style="margin-top:12px">${ICON.info}Trang này giúp bạn biết trước bài thi, vạch vàng, cảm biến và cách làm từng bài, không thay giờ tập lái. Hãy tập trên xe gắn cảm biến thật (xe chip) ở sân tập để quen tiếng tính tong, tiếng tút và cảm giác căn vạch.</p>
      </section>
    </div>
    <section class="panel" style="margin-top:16px" aria-labelledby="h-ex"><h2 id="h-ex">Các bài sát hạch</h2>${exerciseList(ctx, rule, gearbox === 'automatic')}</section>
    <section class="panel" style="margin-top:16px" aria-labelledby="h-voice"><h2 id="h-voice">Khẩu lệnh máy chấm</h2><p class="muted">Nghe trước các câu và tiếng máy chấm sẽ phát, để ra sân không bỡ ngỡ. Giọng đọc tổng hợp bằng Piper (giọng vi_VN vais1000, học từ bộ dữ liệu VAIS-1000, giấy phép CC BY 4.0), không phải giọng máy chấm thật.</p>${voiceList(ctx, m)}</section>`;
}

/** The phase-3 page is not built yet: say so and lead back. */
export function driveView(m) {
  return `<div class="empty">Xem thi sa hình tự động: sắp có. <a href="#/m/${m.id}/sim">Về sa hình</a></div>`;
}
