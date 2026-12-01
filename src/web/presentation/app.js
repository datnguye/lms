import { score } from '../business/exam.js';
import { ruleById } from '../business/progress.js';
import { createServices } from '../business/services.js';
import { mmss } from './format.js';
import { catalogView, clearDialog, examView, header, leaveDialog, moduleView, resultView, reviewIndexes, reviewView, studyQuestions, studyView, submitDialog, zoomDialog } from './views.js';

const services = createServices({ fetch: (url) => fetch(url), storage: localStorage, now: () => Date.now(), random: () => Math.random() });
const { progress } = services;
const ui = { theme: 'dark', reviewAt: 0, onlyWrong: false, reveal: new Set(), warned: false };
const ctx = { ui, progress, imageUrl: services.imageUrl, catalog: { base: '', modules: [], refused: [] }, template: (id) => document.getElementById(id)?.innerHTML ?? null };

const $ = (id) => document.getElementById(id);
const announce = (text) => { $('live').textContent = text; };
const route = () => (location.hash || '#/').replace(/^#\/?/, '').split('/');
const mod = (id) => ctx.catalog.modules.find((m) => m.id === id);
const currentModule = () => mod(route()[1]);
const onReview = () => route()[2] === 'h' && route()[4] === 'review';
const attemptHref = (m, exam) => `#/m/${m.id}/h/${exam.startedAt}`;

function render() {
  document.documentElement.dataset.theme = ui.theme;
  const [top, id, page, arg] = route();
  const m = top === 'm' ? mod(id) : null;
  let body;
  if (top !== 'm') body = catalogView(ctx);
  else if (!m) body = '<div class="empty">Không tìm thấy module. <a href="#/">Về danh mục</a></div>';
  else if (page === 'exam') body = examView(ctx, m);
  else if (page === 'h') body = (onReview() ? reviewView : resultView)(ctx, m, arg);
  else if (page === 'study') body = studyView(ctx, m, arg);
  else body = moduleView(ctx, m);
  const fitted = m && ((page === 'exam' && progress.running(m)) || (onReview() && progress.attempt(m, arg)));
  $('app').innerHTML = `${header(ctx, m)}<main id="main" tabindex="-1" class="${fitted ? 'exam-page' : ''}">${body}</main>`;
  onRendered();
}

const MIN_FIT = 0.78;

/** Shrink the question until every answer shows, then point at any answer still below the fold. */
function fitQuestion() {
  const body = document.querySelector('.exam-page .q-body');
  if (!body) return;
  let fit = 1;
  body.style.setProperty('--fit', fit);
  while (body.scrollHeight > body.clientHeight + 1 && fit > MIN_FIT) {
    fit = Math.max(MIN_FIT, fit - 0.04);
    body.style.setProperty('--fit', fit);
  }
  markHidden(body);
}

function markHidden(body) {
  const more = $('more-below');
  const bottom = body.getBoundingClientRect().bottom - (more.hidden ? 0 : more.offsetHeight + 8);
  const hidden = [...body.querySelectorAll('.option')].map((option, i) => [option, i + 1]).filter(([option]) => option.getBoundingClientRect().bottom > bottom + 1).map(([, n]) => n);
  more.hidden = !hidden.length;
  more.textContent = `↓ Còn đáp án ${hidden.join(', ')} bên dưới`;
}

function onRendered() {
  const body = document.querySelector('.exam-page .q-body');
  if (!body) return;
  fitQuestion();
  body.addEventListener('scroll', () => markHidden(body), { passive: true });
  body.querySelector('img')?.decode().then(fitQuestion, fitQuestion);
  document.fonts?.ready.then(fitQuestion);
}

function go(hash, focusId = 'main') {
  if (location.hash !== hash) history.pushState(null, '', hash);
  ui.reveal = new Set();
  render();
  $(focusId)?.focus();
}

function openDialog(html, focusId = 'dlg-cancel', kind = '') {
  $('dlg').className = kind;
  $('dlg').innerHTML = html;
  $('dlg').showModal();
  $(focusId)?.focus();
}

function startExam(m) {
  progress.start(m);
  Object.assign(ui, { onlyWrong: false, reviewAt: 0, warned: false });
  go(`#/m/${m.id}/exam`);
}

function submitExam(m) {
  const exam = progress.submit(m) ?? progress.exam(m);
  go(exam ? attemptHref(m, exam) : `#/m/${m.id}`, 'h-verdict');
}

/** True while the exam may still change; submits and shows the result when time ran out. */
function stillRunning(m) {
  const status = progress.guard(m);
  if (status === 'running') return true;
  if (status === 'expired') {
    announce('Hết giờ, bài đã được nộp');
    go(attemptHref(m, progress.exam(m)), 'h-verdict');
  } else render();
  return false;
}

function answer(m, choice) {
  if (!stillRunning(m)) return;
  const exam = progress.answer(m, choice);
  if (!exam) return;
  render();
  announce(`Đã chọn đáp án ${choice} cho câu ${exam.current + 1}`);
  document.querySelector(`input[data-answer="${choice}"]`)?.focus();
}

function move(m, index, focusSelector) {
  if (!stillRunning(m)) return;
  const exam = progress.moveTo(m, index);
  if (!exam) return;
  render();
  announce(`Câu ${index + 1}/${exam.ids.length}`);
  (document.querySelector(focusSelector) ?? document.querySelector('.q-text'))?.focus();
}

function reviewMove(m, step) {
  const exam = progress.attempt(m, route()[3]);
  if (!exam) return;
  const shown = reviewIndexes(ui, score(ruleById(m, exam.rule), m.questions, exam));
  const pos = Math.max(0, shown.indexOf(ui.reviewAt));
  ui.reviewAt = shown[Math.min(shown.length - 1, Math.max(0, pos + step))];
  render();
  $(step < 0 ? 'rv-prev' : 'rv-next')?.focus();
  announce(`Câu ${ui.reviewAt + 1}/${exam.ids.length}`);
}

function toggleReveal(button) {
  const id = Number(button.dataset.reveal);
  if (ui.reveal.has(id)) ui.reveal.delete(id);
  else ui.reveal.add(id);
  render();
  document.querySelector(`[data-reveal="${id}"]`).focus();
}

function revealAll(m) {
  const ids = studyQuestions(m, route()[3]).map((q) => q.id);
  ui.reveal = ids.every((id) => ui.reveal.has(id)) ? new Set() : new Set(ids);
  render();
  $('reveal-all').focus();
}

function runningHere() {
  const m = currentModule();
  return m && route()[2] === 'exam' && progress.running(m) ? m : null;
}

function onClick(event) {
  const zoom = event.target.closest('[data-zoom]');
  if (zoom) { const image = zoom.querySelector('img'); openDialog(zoomDialog(image.currentSrc || image.src, image.alt), 'dlg-close', 'zoom'); return; }
  const t = event.target.closest('button, a');
  if (!t) return;
  if (t.tagName === 'A' && runningHere() && t.getAttribute('href')?.startsWith('#') && !t.closest('dialog')) {
    event.preventDefault();
    openDialog(leaveDialog(t.getAttribute('href')));
    return;
  }
  const m = currentModule();
  if (t.id === 'more-below') { document.querySelector('.q-body .option:last-child')?.scrollIntoView({ block: 'end', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; }
  if (t.dataset.review) ui.reviewAt = Number(t.dataset.review);
  if (t.id === 'dlg-leave') { $('dlg').close(); location.hash = t.dataset.href; }
  else if (t.id === 'dlg-cancel' || t.id === 'dlg-close') $('dlg').close();
  else if (t.id === 'theme') { ui.theme = progress.theme(ui.theme === 'dark' ? 'light' : 'dark'); render(); $('theme').focus(); }
  else if (t.id === 'start-exam') startExam(m);
  else if (t.id === 'prev' || t.id === 'next') { const exam = progress.running(m); if (exam) move(m, exam.current + (t.id === 'next' ? 1 : -1), `#${t.id}`); else render(); }
  else if (t.id === 'flag') { if (stillRunning(m)) { progress.toggleFlag(m); render(); $('flag').focus(); } }
  else if (t.dataset.goto) { if (route()[2] === 'h') { ui.reviewAt = Number(t.dataset.goto); render(); document.querySelector(`[data-goto="${t.dataset.goto}"]`)?.focus(); } else move(m, Number(t.dataset.goto), `[data-goto="${t.dataset.goto}"]`); }
  else if (t.id === 'submit') { if (stillRunning(m)) openDialog(submitDialog(ctx, m, progress.running(m))); }
  else if (t.id === 'dlg-submit') { $('dlg').close(); submitExam(m); }
  else if (t.id === 'only-wrong') { ui.onlyWrong = !ui.onlyWrong; render(); $('only-wrong').focus(); }
  else if (t.id === 'rv-prev' || t.id === 'rv-next') reviewMove(m, t.id === 'rv-next' ? 1 : -1);
  else if (t.dataset.reveal) toggleReveal(t);
  else if (t.id === 'reveal-all') revealAll(m);
  else if (t.id === 'clear-history') openDialog(clearDialog(progress.history(m).length));
  else if (t.id === 'dlg-clear') { progress.clearHistory(m); $('dlg').close(); render(); announce('Đã xóa lịch sử thi'); }
}

function onChange(event) {
  const m = currentModule();
  if (event.target.id === 'rule-pick') {
    progress.pick(m, event.target.value);
    render();
    $('rule-pick').focus();
    announce(`Luyện theo ${progress.selectedRule(m).name}`);
  } else if (event.target.dataset.answer && route()[2] === 'exam') answer(m, Number(event.target.dataset.answer));
}

function onKey(event) {
  const m = currentModule();
  if (!m || $('dlg').open || event.metaKey || event.ctrlKey || event.altKey || event.target.tagName === 'SELECT') return;
  if (onReview() && ['ArrowLeft', 'ArrowRight'].includes(event.key)) { event.preventDefault(); reviewMove(m, event.key === 'ArrowLeft' ? -1 : 1); return; }
  const exam = route()[2] === 'exam' && progress.running(m);
  if (!exam) return;
  if (/^[1-9]$/.test(event.key)) { event.preventDefault(); answer(m, Number(event.key)); }
  else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); move(m, exam.current + (event.key === 'ArrowRight' ? 1 : -1), event.key === 'ArrowRight' ? '#next' : '#prev'); }
  else if (event.key.toLowerCase() === 'f') $('flag').click();
}

function tick() {
  const m = runningHere();
  if (!m) return;
  const left = progress.secondsLeft(m, progress.running(m));
  if (left <= 0) {
    if ($('dlg').open) $('dlg').close();
    stillRunning(m);
    return;
  }
  const timer = document.querySelector('.timer');
  timer.textContent = `⏱ ${mmss(left)}`;
  timer.classList.toggle('low', left <= 60);
  timer.setAttribute('aria-label', `Thời gian còn lại ${mmss(left)}`);
  if (left <= 60 && !ui.warned) { ui.warned = true; announce('Còn 1 phút'); }
}

ui.theme = progress.theme() ?? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
document.addEventListener('click', onClick);
document.addEventListener('change', onChange);
document.addEventListener('keydown', onKey);
window.addEventListener('hashchange', () => { ui.reveal = new Set(); render(); });
window.addEventListener('resize', fitQuestion);
window.addEventListener('beforeunload', (event) => { if (runningHere()) event.preventDefault(); });
ctx.catalog = await services.loadCatalog();
ctx.catalog.refused.forEach((m) => console.warn(`lms-data/${m.id} refused:`, m.problems));
for (const { module, exam } of progress.submitExpired(ctx.catalog.modules)) {
  if (route()[1] === module.id && route()[2] === 'exam') history.replaceState(null, '', attemptHref(module, exam));
}
render();
setInterval(tick, 1000);
