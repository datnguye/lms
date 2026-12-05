import { attemptsTaken, averageScore, chapterAccuracy, READY, readiness, scoreSeries, timeSummary } from '../business/stats.js';
import { coverage } from '../business/weak.js';
import { ICON, esc, fmtDateTime, mmss } from './format.js';
import { FAIL_TEXT, rulePick } from './views.js';


const tick = (ok) => (ok ? '<span class="ok-t" aria-hidden="true">✓</span><span class="sr-only">Đạt: </span>' : '<span class="bad-t" aria-hidden="true">✕</span><span class="sr-only">Chưa đạt: </span>');
const mark = (ok) => (ok ? '<span class="tag ok">✓<span class="sr-only"> đạt mức</span></span>' : '<span class="tag bad">✕<span class="sr-only"> chưa đạt mức</span></span>');
const phrases = (...parts) => parts.map((part) => `<span class="nowrap">${part}</span>`).join(' · ');

function checkText(check) {
  if (check.id === 'passes') return check.total ? `Đạt ${check.passes}/${check.total} đề gần nhất (cần ${READY.passes}/${READY.recent})` : `Chưa thi đề nào theo luật này (cần đạt ${READY.passes}/${READY.recent} đề gần nhất)`;
  if (check.id === 'coverage') return `Đã làm qua ${check.percent}% bộ câu (cần ${READY.coverage}%)`;
  if (!check.total) return 'Chưa thi đề nào để biết có sai câu điểm liệt không';
  return check.ok ? `Không sai câu điểm liệt trong ${check.total} đề gần nhất` : `Sai câu điểm liệt ${check.misses} lần trong ${check.total} đề gần nhất`;
}

function nextAction(m, next, rule) {
  if (next === 'coverage') return `<a class="btn primary" href="#/m/${m.id}/learn">${ICON.cap}Học từ đầu</a>`;
  if (next === 'critical') return `<a class="btn primary" href="#/m/${m.id}/study/critical">${ICON.target}Ôn câu điểm liệt</a>`;
  return rule.draw ? `<button class="primary" id="start-exam">${ICON.play}Thi đề mới</button>` : '';
}

const decimal = (n) => String(n).replace('.', ',');

function tile({ label, value, sub, ok, href }) {
  const body = `<span class="tile-head"><span class="tile-label">${label}</span>${ok === undefined ? '' : mark(ok)}${href ? ICON.chev : ''}</span><span class="tile-value">${value}</span><span class="tile-sub">${sub}</span>`;
  return href ? `<a class="panel stat-tile" href="${href}">${body}</a>` : `<div class="panel stat-tile">${body}</div>`;
}

/** Ô số nổi bật: the four numbers the page is about, each with its bar when it has one. */
function tilesHtml(m, { verdict, average, cover, taken, weak, rule, time }) {
  const [passes, covered] = verdict.checks;
  const none = 'Chưa thi lần nào';
  return `<div class="stat-tiles">${[
    passes.total ? tile({ label: 'Đạt gần nhất', value: `${passes.passes}/${passes.total}`, sub: phrases('đề gần nhất', `cần ${READY.passes}/${READY.recent}`), ok: passes.ok }) : tile({ label: 'Đạt gần nhất', value: '—', sub: none }),
    average ? tile({ label: 'Điểm TB', value: `${decimal(average.average)}/${average.total}`, sub: phrases(`${average.count} đề gần nhất`, `đạt từ ${rule.passMark}`), ok: average.average >= rule.passMark }) : tile({ label: 'Điểm TB', value: '—', sub: none }),
    tile({ label: 'Đã làm qua', value: `${covered.percent}%`, sub: phrases(`${cover.seen}/${cover.total} câu`, `cần ${READY.coverage}%`), ok: covered.ok }),
    tile({ label: 'Đề đã thi', value: String(taken.total), sub: taken.total ? phrases(`${taken.passes} lần đạt`, `tỉ lệ đạt ${Math.round((taken.passes * 100) / taken.total)}%`) : none }),
    tile({ label: 'Câu hay sai', value: String(weak), sub: 'câu chưa thuộc', href: `#/m/${m.id}/weak` }),
    time ? tile({ label: 'Tốc độ làm bài', value: `${Math.round(time.average / rule.questions)}<span class="tile-unit"> giây/câu</span>`, sub: phrases(`${mmss(time.average)} mỗi đề`, `đề cho ${Math.round((rule.minutes * 60) / rule.questions)} giây/câu`) }) : tile({ label: 'Tốc độ làm bài', value: '—', sub: none }),
  ].join('')}</div>`;
}

function readinessHtml(m, verdict, rule, attempts) {
  const head = verdict.ready ? '<p class="ready-verdict ok"><b>✓ Bạn sẵn sàng đi thi lý thuyết.</b></p>'
    : verdict.enough ? '<p class="ready-verdict wait"><b>Chưa sẵn sàng</b></p>'
      : `<p class="ready-verdict"><b>Thi đủ ${READY.recent} đề để biết mức sẵn sàng (đã thi ${attempts}).</b></p>`;
  return `${head}<ul class="ready-checks">${verdict.checks.map((c) => `<li>${tick(c.ok)}<span>${checkText(c)}</span></li>`).join('')}</ul>
    ${verdict.ready ? '' : `<div class="row">${nextAction(m, verdict.next, rule)}</div>`}
    <p class="muted small ready-note">Ngưỡng ${READY.passes}/${READY.recent} và ${READY.coverage}% là lựa chọn của trang, không phải luật thi.</p>`;
}

/** Điểm các lần thi: correct answers per attempt, oldest left, each a ✓ / ✕ dot, the pass mark dashed; the y axis starts just under the lowest score or the pass mark; the lines stretch, dots and labels keep their size; a table says the same to screen readers. */
function chartHtml(series, rule) {
  const total = series[0].total;
  const floor = Math.max(0, Math.min(rule.passMark, ...series.map((s) => s.correct)) - 3);
  const x = (i) => (series.length === 1 ? 50 : (i * 100) / (series.length - 1));
  const y = (v) => (1 - (v - floor) / (total - floor)) * 100;
  const pos = (i, v) => `left:${x(i).toFixed(2)}%;top:${y(v).toFixed(2)}%`;
  const passes = series.filter((s) => s.passed).length;
  const label = esc(`Điểm ${series.length} lần thi gần nhất: từ ${series[0].correct} tới ${series.at(-1).correct}, đạt ${passes} lần`);
  const line = series.length > 1 ? `<polyline class="score-line" points="${series.map((s, i) => `${x(i)},${y(s.correct)}`).join(' ')}"/>` : '';
  const dots = series.map((s, i) => `<span class="dot ${s.passed ? 'pass' : 'fail'}" style="${pos(i, s.correct)}" title="${esc(fmtDateTime(s.at))}: ${esc(s.correct)}/${esc(s.total)}">${s.passed ? '✓' : '✕'}</span>`).join('');
  const axis = [total, rule.passMark, floor].map((v) => `<span class="axis" style="top:${y(v).toFixed(2)}%">${v}</span>`).join('');
  return `<div class="chart" role="img" aria-label="${label}"><div class="chart-area" aria-hidden="true">${axis}
      <svg class="score-chart" viewBox="0 0 100 100" preserveAspectRatio="none"><line class="pass-line" x1="0" x2="100" y1="${y(rule.passMark)}" y2="${y(rule.passMark)}"/><line class="base" x1="0" x2="100" y1="100" y2="100"/>${line}</svg>${dots}</div></div>
    <p class="muted small chart-key">Cũ bên trái, mới bên phải · <span class="dot-key pass" aria-hidden="true">✓</span> đạt · <span class="dot-key fail" aria-hidden="true">✕</span> không đạt · <span class="dash-key" aria-hidden="true"></span> điểm đạt ${rule.passMark}${rule.criticalFails ? ' (✕ từ vạch đạt trở lên: sai câu điểm liệt)' : ''}</p>
    <div class="sr-only"><table><caption>${label}</caption><thead><tr><th>Lần</th><th>Ngày</th><th>Điểm</th><th>Kết quả</th></tr></thead><tbody>${series.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(fmtDateTime(s.at))}</td><td>${esc(s.correct)}/${esc(s.total)}</td><td>${s.passed ? 'Đạt' : esc(['Không đạt', Object.hasOwn(FAIL_TEXT, s.failReason) ? FAIL_TEXT[s.failReason](rule) : ''].filter(Boolean).join(': '))}</td></tr>`).join('')}</tbody></table></div>`;
}

function chaptersHtml(m, rows) {
  return `<div class="table-wrap"><table class="accuracy"><thead><tr><th>Chương</th><th>Đúng</th><th><span class="sr-only">Ôn tập</span></th></tr></thead><tbody>${rows.map((r) => {
    const href = r.id === 'critical' ? `#/m/${m.id}/study/critical` : `#/m/${m.id}/study/${r.id}`;
    const name = r.id === 'critical' ? '⚠ Câu điểm liệt' : esc(r.short);
    const rate = r.seen ? `<span class="rate"><span class="rate-bar good" aria-hidden="true"><i style="width:${r.percent}%"></i></span>${r.percent}%</span>` : '<span class="muted">Chưa làm</span>';
    return `<tr><td>${name}${r.seen ? `<span class="muted small answered">${r.right}/${r.seen} lần trả lời</span>` : ''}</td><td>${rate}</td><td><a href="${href}" aria-label="Ôn ${esc(r.name)}">Ôn tập</a></td></tr>`;
  }).join('')}</tbody></table></div>`;
}

/** Phân tích `#/m/<id>/stats`: Mức sẵn sàng, Điểm các lần thi, Theo chương, Thời gian làm bài under the rule set being practised. */
export function statsView(ctx, m) {
  const title = `<h1>Phân tích · ${esc(m.short)}</h1>`;
  const report = ctx.progress.weak(m);
  if (!report.seen.size) return `${title}<div class="empty">Chưa có dữ liệu. Phân tích có sau bài thi hoặc chặng đầu tiên. <a class="nowrap" href="#/m/${m.id}/theory">${ICON.back}Về lý thuyết</a></div>`;
  const rule = ctx.progress.selectedRule(m);
  const history = ctx.progress.history(m);
  const series = scoreSeries(history, rule);
  const cover = coverage(m.questions, report);
  const verdict = readiness({ history, rule, cover });
  const time = timeSummary(history, rule);
  const elsewhere = history.filter((h) => h.rule !== rule.id).length;
  const moved = elsewhere && !series.length ? `<p class="notice" role="note">${ICON.info}Bạn có ${elsewhere} lần thi theo luật khác, không tính ở đây. Đổi <b>Luyện theo</b> để xem.</p>` : '';
  return `${title}<div class="row rule-line"><p class="muted">Theo ${esc(rule.name)}, từ các lần thi, chặng và lần luyện trên trình duyệt này.</p>${rulePick(ctx, m)}</div>${moved}
    ${tilesHtml(m, { verdict, average: averageScore(history, rule), cover, taken: attemptsTaken(history, rule), weak: report.questions.length, rule, time })}
    <div class="grid-2">
      <section class="panel" aria-labelledby="h-ready"><h2 id="h-ready">Mức sẵn sàng</h2>${readinessHtml(m, verdict, rule, series.length)}</section>
      <section class="panel" aria-labelledby="h-time"><h2 id="h-time">Thời gian làm bài</h2>${time ? `<p>Trung bình <b>${mmss(time.average)}</b> mỗi đề, đề cho ${rule.minutes} phút</p><p class="muted">Nhanh nhất ${mmss(time.fastest)}, chậm nhất ${mmss(time.slowest)}</p>` : `<p class="muted">Chưa có lần thi nào theo ${esc(rule.name)}.</p>`}</section>
    </div>
    <section class="panel" style="margin-top:16px" aria-labelledby="h-scores"><h2 id="h-scores">Điểm các lần thi</h2>${series.length ? chartHtml(series, rule) : `<p class="muted">Chưa có lần thi nào theo ${esc(rule.name)}.</p>`}</section>
    <section class="panel" style="margin-top:16px" aria-labelledby="h-acc"><h2 id="h-acc">Theo chương</h2><p class="muted small">Yếu nhất trước. Tính từ mọi lần thi, chặng và lần luyện.</p>${chaptersHtml(m, chapterAccuracy(report))}</section>`;
}
