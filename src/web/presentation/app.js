import { adSlot, isNarrower, showConsentBar } from '../business/consent.js';
import { score } from '../business/exam.js';
import { ruleById } from '../business/progress.js';
import { createServices } from '../business/services.js';
import { mmss } from './format.js';
import { sharePicture, shareSummary } from './share.js';
import { driveClick, driveKey, driveView, leaveDrive, mountDrive, sound } from './drive-page.js';
import { TONES, clipLabel, simView } from './sim-page.js';
import { HISTORY_PAGE, catalogView, clearDialog, consentBar, examView, flagLabel, header, leaveDialog, moduleView, navGrid, privacyView, resultView, reviewIndexes, reviewView, siteFooter, studyQuestions, studyView, submitDialog, weakView, zoomDialog } from './views.js';

const services = createServices({ fetch: (url) => fetch(url), storage: localStorage, now: () => Date.now(), random: () => Math.random() });
const { progress, consent, sim } = services;
const ui = { simFocus: null, shareFile: null, adSettings: false, adKey: '', theme: 'dark', reviewAt: 0, onlyWrong: false, reveal: new Set(), warned: false, weakIds: null, drill: {}, historyShown: HISTORY_PAGE };
const ctx = { ui, progress, sim, imageUrl: services.imageUrl, catalog: { base: '', modules: [], refused: [] }, template: (id) => document.getElementById(id)?.innerHTML ?? null };

const $ = (id) => document.getElementById(id);
const announce = (text) => { $('live').textContent = text; };
const route = () => (location.hash || '#/').replace(/^#\/?/, '').split('/');
const mod = (id) => ctx.catalog.modules.find((m) => m.id === id);
const currentModule = () => mod(route()[1]);
const onReview = () => route()[2] === 'h' && route()[4] === 'review';
const attemptHref = (m, exam) => `#/m/${m.id}/h/${exam.startedAt}`;
const ADS_SCRIPT = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';

/** The page kind of the current route, as the business layer names it. */
function pageOf() {
  const [top, , page, arg, sub] = route();
  if (top === 'privacy') return 'privacy';
  if (top !== 'm') return 'catalog';
  if (page === 'sim') return arg === 'drive' ? 'drive' : 'sim';
  if (page === 'h') return sub === 'review' ? 'review' : 'result';
  return ['exam', 'study', 'weak'].includes(page) ? page : 'module';
}

function loadAdsScript(choice) {
  window.adsbygoogle = window.adsbygoogle || [];
  window.adsbygoogle.requestNonPersonalizedAds = choice === 'standard' ? 1 : 0;
  if (document.querySelector(`script[src^="${ADS_SCRIPT}"]`)) return;
  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = `${ADS_SCRIPT}?client=${encodeURIComponent(ctx.catalog.ads.client)}`;
  document.head.append(script);
}

function adNode(slot) {
  const aside = document.createElement('aside');
  aside.className = 'ad-slot';
  aside.setAttribute('aria-label', 'Quảng cáo');
  const label = document.createElement('span');
  label.className = 'ad-label';
  label.textContent = 'Quảng cáo';
  const ins = document.createElement('ins');
  ins.className = 'adsbygoogle ad-box';
  ins.style.display = 'block';
  Object.assign(ins.dataset, { adClient: ctx.catalog.ads.client, adSlot: slot, adFormat: 'auto', fullWidthResponsive: 'true' });
  aside.append(label, ins);
  return aside;
}

/** The ad and footer live outside #app, so re-rendering a page never touches the ad: one request per visit to a page. */
function syncTail(kind) {
  const focus = ['exam', 'review', 'drive'].includes(kind);
  $('tail').hidden = focus;
  $('tail-foot').innerHTML = focus ? '' : siteFooter(ctx);
  const choice = consent.choice();
  const slot = focus ? null : adSlot(kind, ctx.catalog.ads, choice);
  const key = slot ? `${location.hash}|${slot}|${choice}` : '';
  if (key === ui.adKey) return;
  ui.adKey = key;
  if (!slot) { $('tail-ad').replaceChildren(); return; }
  loadAdsScript(choice);
  $('tail-ad').replaceChildren(adNode(slot));
  window.adsbygoogle.push({});
}

function chooseAds(choice) {
  const before = consent.choice();
  consent.choose(choice);
  ui.adSettings = false;
  if (isNarrower(before, choice)) { location.reload(); return; }
  render();
  announce(choice === 'none' ? 'Đã tắt quảng cáo' : 'Đã lưu lựa chọn quảng cáo');
}

function render() {
  document.documentElement.dataset.theme = ui.theme;
  const [top, id, page, arg] = route();
  const m = top === 'm' ? mod(id) : null;
  let body;
  if (top === 'privacy') body = privacyView(ctx);
  else if (top !== 'm') body = catalogView(ctx);
  else if (!m) body = '<div class="empty">Không tìm thấy module. <a href="#/">Về danh mục</a></div>';
  else if (page === 'exam') body = examView(ctx, m);
  else if (page === 'h') body = (onReview() ? reviewView : resultView)(ctx, m, arg);
  else if (page === 'study') body = studyView(ctx, m, arg);
  else if (page === 'sim') body = !m.simulator ? `<div class="empty">Module này chưa có sa hình. <a href="#/m/${m.id}">Về module</a></div>` : arg === 'drive' ? driveView(ctx, m) : simView(ctx, m);
  else if (page === 'weak') { ui.weakIds ??= progress.weak(m).questions.map((row) => row.question.id); body = weakView(ctx, m); }
  else body = moduleView(ctx, m);
  const fitted = m && ((page === 'exam' && progress.running(m)) || (onReview() && progress.attempt(m, arg)));
  const empty = top === 'm' && (!m || (page === 'study' && !studyQuestions(m, arg).length) || (page === 'sim' && !m.simulator));
  const kind = empty ? 'empty' : pageOf();
  const bar = showConsentBar(kind, ctx.catalog.ads, consent.choice(), ui.adSettings) ? consentBar() : '';
  $('app').innerHTML = `${header(ctx, m, page)}<main id="main" tabindex="-1" class="${fitted ? 'exam-page' : kind === 'drive' ? 'drive-page' : ''}">${bar}${body}</main>`;
  syncTail(kind);
  if (kind === 'drive') mountDrive();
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
  document.querySelector('.nav-wrap [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  const body = document.querySelector('.exam-page .q-body');
  if (!body) return;
  fitQuestion();
  body.addEventListener('scroll', () => markHidden(body), { passive: true });
  body.querySelector('img')?.decode().then(fitQuestion, fitQuestion);
  document.fonts?.ready.then(fitQuestion);
}

function leavePage() {
  sound.stop();
  leaveDrive();
  Object.assign(ui, { reveal: new Set(), adSettings: false, weakIds: null, drill: {}, simFocus: null, historyShown: HISTORY_PAGE });
}

/** Mark exercise `no` on the map and in the list, without re-rendering, so open fault tables stay open. */
function highlight(no) {
  ui.simFocus = no;
  document.querySelectorAll('.ex-pin').forEach((pin) => {
    const on = Number(pin.dataset.ex) === no;
    pin.classList.toggle('focus', on);
    pin.setAttribute('aria-pressed', String(on));
  });
  document.querySelectorAll('.ex-list > li[data-no]').forEach((row) => row.classList.toggle('focus', Number(row.dataset.no) === no));
}

function pinExercise(no) {
  highlight(no);
  const row = $(`ex-${no}`);
  row.querySelector('details').open = true;
  row.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  announce(`Bài ${no}: ${row.querySelector('.ex-name').textContent}`);
}

function playClip(m, id) {
  const tone = TONES.find((t) => t.id === id);
  sound.stop();
  if (tone) { sound.play(id); announce(tone.label); return; }
  const clip = sim.voice(ctx.catalog.base, m).find((c) => c.id === id);
  sound.say(clip);
  announce(`${clipLabel(clip)}: ${clip.text}`);
}

function showMoreHistory(m) {
  const from = ui.historyShown;
  ui.historyShown += HISTORY_PAGE;
  render();
  (document.querySelectorAll('#h-hist ~ .table-wrap tbody tr')[from]?.querySelector('a') ?? $('clear-history')).focus();
  const total = progress.history(m).length;
  announce(`Đang hiện ${Math.min(ui.historyShown, total)}/${total} lần thi`);
}

function go(hash, focusId = 'main') {
  if (location.hash !== hash) history.pushState(null, '', hash);
  leavePage();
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

/** Refresh only what an answer or a flag changes: the options, the counter and the current cell; no re-render, no refit. */
function patchExam(m, exam) {
  const id = exam.ids[exam.current];
  document.querySelectorAll('.q-body .option').forEach((option, i) => {
    const chosen = exam.answers[id] === i + 1;
    option.classList.toggle('chosen', chosen);
    option.querySelector('input').checked = chosen;
  });
  $('answered').textContent = `${exam.ids.filter((x) => exam.answers[x]).length}/${exam.ids.length}`;
  const focused = document.activeElement?.dataset?.goto;
  const grid = document.createElement('div');
  grid.innerHTML = navGrid(m, exam, 'exam');
  document.querySelector('.nav-grid').replaceWith(grid.firstElementChild);
  if (focused) document.querySelector(`[data-goto="${focused}"]`)?.focus();
  const flagged = exam.flagged.includes(id);
  $('flag').setAttribute('aria-pressed', String(flagged));
  $('flag').innerHTML = flagLabel(flagged);
}

function answer(m, choice) {
  if (!stillRunning(m)) return;
  const exam = progress.answer(m, choice);
  if (!exam) return;
  patchExam(m, exam);
  announce(`Đã chọn đáp án ${choice} cho câu ${exam.current + 1}`);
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

function drill(m, id, choice) {
  const outcome = progress.practise(m, id, choice);
  if (!outcome) return;
  const mastered = progress.weak(m).missed.find((row) => row.question.id === id)?.mastered ?? false;
  ui.drill[id] = { chosen: choice, mastered };
  render();
  document.querySelector(`#qt-${id}`)?.focus();
  announce(outcome.right ? `Đúng${mastered ? ', đã thuộc' : ''}` : `Sai, đáp án đúng là ${m.questions[id - 1].answer}`);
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

function shareFailed(error) {
  if (error.name === 'AbortError') return;
  if (!['NotAllowedError', 'DataError', 'TypeError'].includes(error.name)) throw error;
  announce('Không mở được bảng chia sẻ; tải ảnh về để chia sẻ.');
  $('share-download')?.focus();
}

function onClick(event) {
  const zoom = event.target.closest('[data-zoom]');
  if (zoom) { const image = zoom.querySelector('img'); openDialog(zoomDialog(image.currentSrc || image.src, image.alt), 'dlg-close', 'zoom'); return; }
  const row = event.target.closest('.ex-list summary')?.closest('li[data-no]');
  if (row) { highlight(Number(row.dataset.no)); return; }
  const t = event.target.closest('button, a');
  if (!t) return;
  if (t.id === 'sim-demo') sound.unlock();
  if (pageOf() === 'drive' && driveClick(t)) return;
  if (t.tagName === 'A' && runningHere() && t.getAttribute('href')?.startsWith('#') && !t.closest('dialog')) {
    event.preventDefault();
    openDialog(leaveDialog(t.getAttribute('href')));
    return;
  }
  const m = currentModule();
  if (t.id === 'more-below') { document.querySelector('.q-body .option:last-child')?.scrollIntoView({ block: 'end', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; }
  if (t.dataset.consent) { chooseAds(t.dataset.consent); return; }
  if (t.id === 'ads-settings') { ui.adSettings = true; render(); document.querySelector('[data-consent]')?.focus(); return; }
  if (t.dataset.ex) { pinExercise(Number(t.dataset.ex)); return; }
  if (t.dataset.play) { playClip(m, t.dataset.play); return; }
  if (t.dataset.review) ui.reviewAt = Number(t.dataset.review);
  if (t.id === 'dlg-leave') { $('dlg').close(); location.hash = t.dataset.href; }
  else if (t.id === 'dlg-cancel' || t.id === 'dlg-close') $('dlg').close();
  else if (t.id === 'theme') { ui.theme = progress.theme(ui.theme === 'dark' ? 'light' : 'dark'); render(); $('theme').focus(); }
  else if (t.id === 'start-exam') startExam(m);
  else if (t.id === 'prev' || t.id === 'next') { const exam = progress.running(m); if (exam) move(m, exam.current + (t.id === 'next' ? 1 : -1), `#${t.id}`); else render(); }
  else if (t.id === 'flag') { if (stillRunning(m)) patchExam(m, progress.toggleFlag(m)); }
  else if (t.dataset.goto) { if (route()[2] === 'h') { ui.reviewAt = Number(t.dataset.goto); render(); document.querySelector(`[data-goto="${t.dataset.goto}"]`)?.focus(); } else move(m, Number(t.dataset.goto), `[data-goto="${t.dataset.goto}"]`); }
  else if (t.id === 'submit') { if (stillRunning(m)) openDialog(submitDialog(ctx, m, progress.running(m))); }
  else if (t.id === 'dlg-submit') { $('dlg').close(); submitExam(m); }
  else if (t.id === 'only-wrong') { ui.onlyWrong = !ui.onlyWrong; render(); $('only-wrong').focus(); }
  else if (t.id === 'rv-prev' || t.id === 'rv-next') reviewMove(m, t.id === 'rv-next' ? 1 : -1);
  else if (t.dataset.drill) drill(m, Number(t.dataset.drill), Number(t.dataset.n));
  else if (t.id === 'drill-reset') { ui.drill = {}; render(); $('drill-reset').focus(); }
  else if (t.dataset.reveal) toggleReveal(t);
  else if (t.id === 'reveal-all') revealAll(m);
  else if (t.id === 'share-result') { const exam = progress.attempt(m, route()[3]); if (exam) sharePicture(shareSummary(m, exam, ctx.catalog.site)).then(({ file, html, focusId }) => { if ($('dlg').open || route()[2] !== 'h') return; ui.shareFile = file; openDialog(html, focusId, 'share'); }); }
  else if (t.id === 'share-native' && ui.shareFile) navigator.share({ files: [ui.shareFile] }).catch(shareFailed);
  else if (t.id === 'history-more') showMoreHistory(m);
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
  } else if (event.target.name === 'gearbox') {
    sim.gearbox(m, event.target.value);
    render();
    document.querySelector(`input[name="gearbox"][value="${event.target.value}"]`).focus();
    announce(`Hộp số: ${event.target.value === 'automatic' ? 'Số tự động' : 'Số sàn'}`);
  } else if (event.target.dataset.answer && route()[2] === 'exam') answer(m, Number(event.target.dataset.answer));
}

function onKey(event) {
  const m = currentModule();
  if (!m || $('dlg').open || event.metaKey || event.ctrlKey || event.altKey || event.target.tagName === 'SELECT') return;
  if (pageOf() === 'drive') { driveKey(event); return; }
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
window.addEventListener('hashchange', () => {
  leavePage();
  render();
  if (pageOf() === 'drive') $('drive-pause')?.focus();
});
window.addEventListener('resize', fitQuestion);
window.addEventListener('beforeunload', (event) => { if (runningHere()) event.preventDefault(); });
ctx.catalog = await services.loadCatalog();
ctx.catalog.refused.forEach((m) => console.warn(`lms-data/${m.id} refused:`, m.problems));
for (const { module, exam } of progress.submitExpired(ctx.catalog.modules)) {
  if (route()[1] === module.id && route()[2] === 'exam') history.replaceState(null, '', attemptHref(module, exam));
}
render();
setInterval(tick, 1000);
