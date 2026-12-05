import { adSlot, isNarrower, showConsentBar } from '../business/consent.js';
import { questionOf, score } from '../business/exam.js';
import { ruleById } from '../business/progress.js';
import { createServices } from '../business/services.js';
import { NO_CLASSES, findClasses } from '../business/classes.js';
import { catalogGroups, catalogView } from './catalog-page.js';
import { ICON, esc, mmss } from './format.js';
import { journeyView, learnView, stageView } from './learn-page.js';
import { mePage } from './me-page.js';
import { newsPage } from './news-page.js';
import { statsView } from './stats-page.js';
import { classLink, linkDialog, sharePicture, shareSummary } from './share.js';
import { answerRehearsal, nextQuestion, rehearsalPassed } from '../business/rehearsal.js';
import { poseTransform } from './course-map.js';
import { TONES, clipLabel, dayView, exerciseView, heardText, pointsText, rehearsalView, simView } from './sim-page.js';
import { createSound } from './sound.js';
import { cleanDaily } from '../business/game-daily.js';
import { JOURNEY, findMap, isOpen } from '../business/game-maps.js';
import { gameStats, itemOf, newlyUnlocked, pick } from '../business/game-unlocks.js';
import { dailySetup } from './game-daily.js';
import { garageView } from './game-garage.js';
import { mapMissingHtml, startMapPreviews } from './game-map-pick.js';
import { gamePage, gameRunning, mountGame, retheme, rewallGame, runnerSetup, unmountGame } from './game-page.js';
import { dailyPicture, dailySummary } from './game-share.js';
import { paintSprites } from './game-sprites.js';
import { playHubView } from './play-hub.js';
import { mountRide, rewallRide, rideRunning, rideView, unmountRide } from './ride-page.js';
import { mountSigns, signsView } from './sign-match-page.js';
import { HISTORY_MORE, HISTORY_PAGE, clearDialog, consentBar, examView, flagLabel, header, hubView, leaveDialog, navGrid, privacyView, resultView, reviewIndexes, reviewView, rulePick, siteFooter, studyPage, studyQuestions, studyView, submitDialog, theoryView, weakView, zoomDialog } from './views.js';

const services = createServices({ fetch: (url) => fetch(url), storage: localStorage, now: () => Date.now(), random: () => Math.random() });
const { progress, consent, sim } = services;
const sound = createSound();
const ui = { install: null, installed: false, platform: 'desktop', card: null, cardPlay: false, rehearsals: new Map(), followed: null, shareFile: null, adSettings: false, adKey: '', theme: 'dark', reviewAt: 0, onlyWrong: false, reveal: new Set(), warned: false, weakIds: null, weakAt: 0, drill: {}, historyShown: HISTORY_PAGE, learn: null, openSteps: null, query: '', news: undefined, newsSource: '', studyResumed: false, restored: null, garageFresh: null };
const ctx = { ui, progress, sim, backup: services.backup, imageUrl: services.imageUrl, catalog: { base: '', modules: [], classes: NO_CLASSES, refused: [] }, template: (id) => document.getElementById(id)?.innerHTML ?? null };

const $ = (id) => document.getElementById(id);
const announce = (text) => { $('live').textContent = text; };
const route = () => (location.hash || '#/').replace(/^#\/?/, '').split('/');
const mod = (id) => ctx.catalog.modules.find((m) => m.id === id);
const currentModule = () => mod(route()[1]);
const onReview = () => route()[2] === 'h' && route()[4] === 'review';
const attemptHref = (m, exam) => `#/m/${m.id}/h/${exam.startedAt}`;
const ADS_SCRIPT = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';

const STEP_EVERY = 2600;
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let playTimer = 0;
let carFrame = 0;
let unmountSigns = () => {};
const GAME_PAGES = ['play', 'game', 'daily', 'signs', 'ride', 'garage'];

/** The page kind of the current route, as the business layer names it. */
function pageOf() {
  const [top, , page, arg, sub] = route();
  if (top === 'privacy') return 'privacy';
  if (top === 'news') return 'news';
  if (top === 'me') return 'me';
  if (top !== 'm') return 'catalog';
  if (page === 'sim') return arg === 'rehearse' ? 'rehearse' : arg ? 'lesson' : 'sim';
  if (page === 'h') return sub === 'review' ? 'review' : 'result';
  return ['exam', 'study', 'weak', 'theory', 'day', 'learn', 'journey', 'stats', ...GAME_PAGES].includes(page) ? page : 'module';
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
  const focus = ['exam', 'review'].includes(kind);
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

/**
 * The rehearsal of the current route: its questions and where the learner is in it, kept while the page stays open.
 * It starts again under another rule set or gearbox; `state` is null when there is nothing to ask.
 */
function rehearsal(m) {
  const sub = route()[4];
  const no = sub ? Number(sub) || -1 : 0;
  const questions = sim.rehearsal(m, no);
  const key = `${m.id} ${no}`;
  const basis = `${sim.rule(m).id} ${sim.gearbox(m)}`;
  const keep = (state) => ui.rehearsals.set(key, { basis, state });
  if (questions.length && ui.rehearsals.get(key)?.basis !== basis) keep(sim.rehearse(m, no));
  return { no, questions, keep, state: questions.length ? ui.rehearsals.get(key).state : null };
}

const hasExercise = (m, no) => m.course.exercises.some((e) => e.no === no);

function simPage(m, arg) {
  if (!arg) return simView(ctx, m, rulePick(ctx, m));
  if (arg === 'rehearse') {
    const { state, questions } = rehearsal(m);
    return rehearsalView(ctx, m, questions, state);
  }
  const no = Number(arg);
  if (hasExercise(m, no)) progress.see(m, no);
  return exerciseView(ctx, m, no);
}

/** The Lộ trình steps open now, so a re-render keeps them; a fresh visit opens the first. */
function keepOpenSteps() {
  const steps = [...document.querySelectorAll('.journey details')];
  ui.openSteps = ui.openSteps && steps.length ? steps.flatMap((step, i) => (step.open ? [i] : [])) : [0];
}

/** Chạy Bằng Lái on map `arg` (Phố cổ when none); a map the module lacks or has locked shows Chọn bản đồ. */
function gameRoute(m, arg) {
  const map = findMap(m, arg ?? JOURNEY);
  const { maps } = progress.game(m);
  return map && isOpen(map, maps) ? gamePage(ctx, m, runnerSetup(ctx, m, map)) : mapMissingHtml(m, maps);
}

/** Opening Gara is seeing what it has newly opened: the items new on arrival, kept in `ui` so Mới stays until the learner leaves the page. */
function seeGarage(m) {
  const game = progress.game(m);
  const fresh = newlyUnlocked(gameStats(game), game.unlocks?.seen);
  if (fresh.length) progress.game(m, { unlocks: { ...game.unlocks, seen: [...(game.unlocks?.seen ?? []), ...fresh] } });
  return fresh;
}

/** Chọn: use a Gara item; focus moves to its card's name, the button being gone. */
function pickGarage(m, id) {
  const game = progress.game(m);
  progress.game(m, { unlocks: { ...game.unlocks, ...pick(game.unlocks, id, gameStats(game)) } });
  render();
  const name = [...document.querySelectorAll('.garage-item.current h3')].find((h) => h.textContent.startsWith(itemOf(id).name));
  name?.setAttribute('tabindex', '-1');
  (name ?? $('garage-now')).focus();
  announce(`Đã chọn ${itemOf(id).name}`);
}

/** Nothing renders before the data is in: events that come early (an install offer, a hash change) only update `ui`, and the first render uses it. */
let ready = false;

function render() {
  if (!ready) return;
  keepOpenSteps();
  document.documentElement.dataset.theme = ui.theme;
  const parts = route();
  const [top, id, page, arg, sub] = parts;
  const m = top === 'm' ? mod(id) : null;
  if ((page === 'ride' && rideRunning()) || (['game', 'daily'].includes(page) && gameRunning() && document.querySelector('.game-play'))) {
    document.querySelector('header.top').outerHTML = header(ctx, m, parts);
    rewallGame();
    rewallRide();
    return;
  }
  let body;
  if (top === 'privacy') body = privacyView(ctx);
  else if (top === 'me') body = mePage(ctx);
  else if (top === 'news') { if (ui.news === undefined && ctx.catalog.news) loadNews(); body = newsPage(ctx); }
  else if (top !== 'm') body = catalogView(ctx);
  else if (!m) body = '<div class="empty">Không tìm thấy module. <a href="#/">Về danh mục</a></div>';
  else if (page === 'exam') body = examView(ctx, m);
  else if (page === 'h') body = (onReview() ? reviewView : resultView)(ctx, m, arg);
  else if (page === 'study') body = studyView(ctx, m, arg, sub);
  else if (page === 'learn') body = arg ? stageView(ctx, m, Number(arg)) : learnView(ctx, m);
  else if (page === 'journey') body = journeyView(ctx, m);
  else if (page === 'sim') body = !m.simulator ? `<div class="empty">Module này chưa có sa hình. <a href="#/m/${m.id}">Về ${esc(m.short)}</a></div>` : simPage(m, arg);
  else if (page === 'stats') body = statsView(ctx, m);
  else if (page === 'weak') { ui.weakIds ??= progress.weak(m).questions.map((row) => row.question.id); body = weakView(ctx, m); }
  else if (page === 'theory') body = theoryView(ctx, m);
  else if (page === 'day') body = dayView(ctx, m);
  else if (page === 'play') body = playHubView(ctx, m);
  else if (page === 'game') body = gameRoute(m, arg);
  else if (page === 'daily') body = gamePage(ctx, m, dailySetup(ctx, m));
  else if (page === 'signs') body = signsView(ctx, m);
  else if (page === 'ride') body = rideView(ctx, m);
  else if (page === 'garage') { ui.garageFresh ??= seeGarage(m); body = garageView(ctx, m); }
  else body = hubView(ctx, m);
  const fitted = m && ((page === 'exam' && progress.running(m)) || (onReview() && progress.attempt(m, arg)));
  const empty = top === 'm' && (!m || (page === 'study' && !studyQuestions(m, arg).length) || (page === 'sim' && (!m.simulator || (arg && arg !== 'rehearse' && !hasExercise(m, Number(arg))))) || (page === 'day' && !m.day));
  const kind = empty ? 'empty' : pageOf();
  const bar = showConsentBar(kind, ctx.catalog.ads, consent.choice(), ui.adSettings) ? consentBar() : '';
  $('app').innerHTML = `${header(ctx, m, parts)}<main id="main" tabindex="-1" class="${fitted ? 'exam-page' : ''}">${bar}${body}</main>`;
  syncTail(kind);
  onRendered();
  if (m && (page === 'game' || page === 'daily')) mountGame(ctx, m, render);
  unmountSigns();
  unmountSigns = m && page === 'signs' ? mountSigns(ctx, m) : () => {};
  if (m && page === 'ride') mountRide(ctx, m);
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

/** Point at the answers below the fold, counting the space the pointer itself takes once shown. */
function markHidden(body) {
  const more = $('more-below');
  const below = (reserve) => [...body.querySelectorAll('.option')].map((option, i) => [option, i + 1]).filter(([option]) => option.getBoundingClientRect().bottom > body.getBoundingClientRect().bottom - reserve + 1).map(([, n]) => n);
  more.hidden = false;
  const hidden = below(0).length ? below(more.offsetHeight + 8) : [];
  more.hidden = !hidden.length;
  more.innerHTML = `${ICON.down}Còn đáp án ${hidden.join(', ')} bên dưới`;
}

/** Ôn tập: the question at the top of the screen, under the sticky bar. */
function studyTop() {
  const below = (document.querySelector('.study-head')?.getBoundingClientRect().bottom ?? 0) + 8;
  const items = [...document.querySelectorAll('.study-list > li')];
  return Math.max(0, items.findIndex((li) => li.getBoundingClientRect().bottom > below));
}

let studyFrame = 0;
const onStudyScroll = () => { studyFrame ||= requestAnimationFrame(trackStudy); };

/** Keep Câu i/n and the Chỗ đang đọc in step with scrolling; the first question is not kept. */
function trackStudy() {
  studyFrame = 0;
  const items = document.querySelectorAll('.study-list > li');
  if (!items.length) return;
  const m = currentModule();
  const at = studyTop();
  $('study-at').textContent = `Câu ${at + 1}/${items.length}`;
  const page = studyPage(route()[3], route()[4]);
  const id = at ? Number(items[at].dataset.q) : null;
  if (progress.studyAt(m, page) !== id) progress.studyAt(m, page, id);
}

function onRendered() {
  document.querySelectorAll('.study-head [aria-current]').forEach((chip) => chip.scrollIntoView({ block: 'nearest', inline: 'center' }));
  const resume = $('study-resume') && !ui.studyResumed && document.querySelector(`#sq-${progress.studyAt(currentModule(), studyPage(route()[3], route()[4]))}`);
  if (resume) {
    ui.studyResumed = true;
    resume.scrollIntoView({ block: 'start' });
    scrollBy(0, resume.getBoundingClientRect().top - document.querySelector('.study-head').getBoundingClientRect().bottom - 4);
  }
  if (document.querySelector('.study-list')) trackStudy();
  if ($('class-q')) filterClasses();
  paintSprites(document);
  const maps = document.querySelector('.game-maps');
  if (maps) startMapPreviews(maps, { dark: ui.theme === 'dark', reduced: reduceMotion() });
  document.querySelector('.nav-wrap [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  const body = document.querySelector('.exam-page .q-body');
  if (!body) return;
  fitQuestion();
  body.addEventListener('scroll', () => markHidden(body), { passive: true });
  body.querySelector('img')?.decode().then(fitQuestion, fitQuestion);
  document.fonts?.ready.then(fitQuestion);
}

function stopPlay() {
  ui.cardPlay = false;
  clearTimeout(playTimer);
  cancelAnimationFrame(carFrame);
}

function leavePage() {
  announce('');
  sound.stop();
  stopPlay();
  unmountGame();
  unmountRide();
  Object.assign(ui, { reveal: new Set(), adSettings: false, weakIds: null, weakAt: 0, drill: {}, card: null, historyShown: HISTORY_PAGE, learn: null, openSteps: null, query: '', news: undefined, newsSource: '', studyResumed: false, restored: null, garageFresh: null });
}

/** Drive the car along the sample path from one step's position to another's, forwards or backwards as the path goes; jump when motion is reduced. */
function moveCar(m, fromAt, toAt) {
  const car = document.querySelector('#step-fig .car');
  cancelAnimationFrame(carFrame);
  if (!car || reduceMotion()) return;
  const [from, to] = [sim.at(m, fromAt), sim.at(m, toAt)];
  if (from === to) return;
  const started = performance.now();
  const length = Math.min(2200, 300 + Math.abs(to - from) * 12);
  const frame = (now) => {
    const u = Math.min(1, (now - started) / length);
    car.setAttribute('transform', poseTransform(sim.pose(m, from + (to - from) * u)));
    if (u < 1) carFrame = requestAnimationFrame(frame);
  };
  car.setAttribute('transform', poseTransform(sim.pose(m, from)));
  carFrame = requestAnimationFrame(frame);
}

/** Show step `to` of exercise `no`: the car runs there, its sound plays, focus stays on the control used. */
function goStep(m, no, to, focus) {
  const { steps } = sim.lesson(m, no);
  const from = cardStep(no);
  const at = Math.max(0, Math.min(steps.length - 1, to));
  if (at === steps.length - 1) stopPlay();
  ui.card = { no, step: at };
  const held = document.activeElement.id;
  render();
  moveCar(m, steps[from].at, steps[at].at);
  const step = steps[at];
  const heard = [step.sound, step.say].filter(Boolean);
  heard.forEach((id) => playSound(m, id));
  announce([`Bước ${at + 1}/${steps.length}`, step.text, ...heard.map((id) => heardText(ctx, m, id))].join(' · '));
  (focus ? document.querySelector(focus) : $(held))?.focus();
}

function autoStep(m, no) {
  clearTimeout(playTimer);
  if (!ui.cardPlay) return;
  playTimer = setTimeout(() => {
    goStep(m, no, cardStep(no) + 1);
    autoStep(m, no);
  }, STEP_EVERY);
}

/** Play the sound a new question opens with, and say it with the scene. */
function playHear(m) {
  const { state, questions } = rehearsal(m);
  if (!state || state.done || state.picked !== null) return;
  const { hear, scene } = questions[state.i];
  if (hear) playSound(m, hear);
  announce([...(hear ? [heardText(ctx, m, hear)] : []), scene].join(' · '));
}

function pickOption(m, index) {
  const { state, questions, keep } = rehearsal(m);
  const question = questions[state.i];
  const { fault } = question.options[index];
  keep(answerRehearsal(state, question, index));
  render();
  const clip = fault && m.simulator.voice?.faults[fault.id];
  if (clip) playSound(m, `fault-${clip}`);
  $('reh-next').focus();
  announce(fault ? `Sai. Máy chấm ${pointsText(fault)}: ${fault.text}` : 'Đúng');
}

function nextRehearsal(m) {
  const { no, state, questions, keep } = rehearsal(m);
  const next = nextQuestion(state, questions.length);
  keep(next);
  if (next.done) {
    const pass = rehearsalPassed(next, sim.rule(m));
    if (!no) progress.rehearsed(m, next.score, pass);
    if (m.simulator.voice) playClip(m, pass ? 'pass' : 'fail');
  } else playHear(m);
  render();
  $(next.done ? 'h-rr' : 'reh-h').focus();
}

/** Play a tone or a recorded line, cutting what is playing; returns its name and words. */
function playSound(m, id) {
  sound.stop();
  const tone = TONES.find((t) => t.id === id);
  if (tone) {
    sound.play(id);
    return tone.label;
  }
  const clip = sim.voice(ctx.catalog.base, m).find((c) => c.id === id);
  sound.say(clip);
  return `${clipLabel(clip)}: ${clip.text}`;
}

const playClip = (m, id) => announce(playSound(m, id));

function showMoreHistory(m) {
  const from = ui.historyShown;
  ui.historyShown += HISTORY_MORE;
  render();
  (document.querySelectorAll('[aria-labelledby="h-hist"] .table-wrap tbody tr')[from]?.querySelector('a') ?? $('clear-history')).focus();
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
  go(exam ? attemptHref(m, exam) : `#/m/${m.id}/theory`, 'h-verdict');
}

/** True while the exam may still change; submits and shows the result when time ran out. */
function stillRunning(m) {
  const status = progress.guard(m);
  if (status === 'running') return true;
  if (status === 'expired') {
    go(attemptHref(m, progress.exam(m)), 'h-verdict');
    announce('Hết giờ, bài đã được nộp');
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
  ($('weak-next') ?? $('drill-again') ?? document.querySelector(`#qt-${id}`))?.focus();
  announce(outcome.right ? `Đúng${mastered ? ', đã thuộc' : ''}` : `Sai, đáp án đúng là ${questionOf(m, id).answer}`);
}

/** Fetch Tin tức once per visit; a late answer after the learner left is dropped. */
function loadNews() {
  ui.news = 'loading';
  services.loadNews(ctx.catalog.news).then((news) => {
    if (route()[0] !== 'news' || ui.news !== 'loading') return;
    ui.news = news;
    const focused = document.activeElement?.id;
    render();
    ($(focused) ?? $('main')).focus({ preventScroll: true });
    announce(news ? 'Đã tải tin' : 'Chưa tải được tin');
  });
}

/** Answer a Học từ đầu question: it locks, says whether it was right, and the way on gets the focus. */
function learn(m, id, choice) {
  const outcome = progress.practise(m, id, choice);
  if (!outcome) return;
  ui.learn = { id, chosen: choice };
  render();
  $('learn-next').focus();
  announce(outcome.right ? 'Đúng' : `Sai, đáp án đúng là ${questionOf(m, id).answer}`);
}

function learnNext() {
  ui.learn = null;
  render();
  (document.querySelector('.q-text') ?? $('h-done')).focus();
}

const searchClasses = () => findClasses(catalogGroups(ctx).flatMap((group) => group.cards), ui.query);

/** Hide the class cards the search leaves out, and the groups left empty; returns how many stay. */
function filterClasses() {
  const { ids } = searchClasses();
  document.querySelectorAll('.class-card').forEach((card) => { card.hidden = !ids.includes(card.dataset.class); });
  document.querySelectorAll('.class-group').forEach((group) => { group.hidden = !group.querySelector('.class-card:not([hidden])'); });
  $('class-none').hidden = ids.length > 0;
  return ids.length;
}

function clearSearch() {
  ui.query = '';
  $('class-q').value = '';
  filterClasses();
  $('class-q').focus();
}

function togglePin(id) {
  progress.togglePin(id);
  render();
  document.querySelector(`[data-pin="${CSS.escape(id)}"]`).focus();
  announce(progress.pins().includes(id) ? 'Đã ghim' : 'Đã bỏ ghim');
}

/** Safari sends the Enter that ends a Vietnamese composition after it, marked only by this key code. */
const SAFARI_COMPOSING = 229;
const cardStop = (card) => card.querySelector('.card-link') ?? card.querySelector('.pin');

/** The catalogue by keyboard: Ctrl/⌘ K to search, arrows between the box and the cards, Enter opens the class found, Escape clears. */
function onCatalogKey(event) {
  const box = $('class-q');
  if (!box || event.isComposing || event.keyCode === SAFARI_COMPOSING || $('dlg').open) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); box.focus(); box.select(); return; }
  const card = event.target.closest('.class-card');
  if (event.target !== box && !card) return;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const cards = [...document.querySelectorAll('.class-group:not([hidden]) .class-card:not([hidden])')];
    const at = cards.indexOf(card) + (event.key === 'ArrowDown' ? 1 : -1);
    if (at === -1) box.focus();
    else if (cards[at]) cardStop(cards[at]).focus();
  } else if (event.key === 'Escape') { event.preventDefault(); clearSearch(); } else if (event.key === 'Enter' && event.target === box) {
    event.preventDefault();
    const { open } = searchClasses();
    const stop = open && cardStop(document.querySelector(`[data-class="${CSS.escape(open)}"]`));
    if (stop?.matches('a')) stop.click();
    else stop?.focus();
  }
}

function toggleReveal(button) {
  const id = Number(button.dataset.reveal);
  if (ui.reveal.has(id)) ui.reveal.delete(id);
  else ui.reveal.add(id);
  render();
  document.querySelector(`[data-reveal="${id}"]`).focus();
}

function revealAll(m) {
  const ids = studyQuestions(m, route()[3], route()[4]).map((q) => q.id);
  ui.reveal = ids.every((id) => ui.reveal.has(id)) ? new Set() : new Set(ids);
  render();
  $('reveal-all').focus();
}

function runningHere() {
  const m = currentModule();
  return m && route()[2] === 'exam' && progress.running(m) ? m : null;
}

/** Cài ngay: the browser's own install prompt, offered once. */
async function installApp() {
  const offer = ui.install;
  ui.install = null;
  await offer.prompt();
  render();
}

/** Rủ bạn ôn cùng: the phone's share sheet (Zalo is on it), else copy the link, else show it to copy by hand. */
async function shareLink(m) {
  const link = classLink(m, ctx.catalog.site);
  const say = (text) => { $('share-status').textContent = text; };
  if (navigator.share) {
    try {
      await navigator.share(link);
      return;
    } catch (error) {
      if (['AbortError', 'InvalidStateError'].includes(error.name)) return;
      if (!['NotAllowedError', 'DataError', 'TypeError'].includes(error.name)) throw error;
    }
  }
  try {
    await navigator.clipboard.writeText(link.url);
    say('Đã chép link, dán vào Zalo hay nhóm lớp để gửi.');
  } catch (error) {
    if (!(error instanceof TypeError) && error.name !== 'NotAllowedError') throw error;
    openDialog(linkDialog(link.url), 'share-url', 'share-link');
    $('share-url').select();
  }
}

function shareFailed(error) {
  if (error.name === 'AbortError') return;
  if (!['NotAllowedError', 'DataError', 'TypeError'].includes(error.name)) throw error;
  announce('Không mở được bảng chia sẻ; tải ảnh về để chia sẻ.');
  $('share-download')?.focus();
}

/** The step being shown on thẻ bài `no`: a step remembered for another exercise counts as the first. */
const cardStep = (no) => (ui.card?.no === no ? ui.card.step : 0);

function onClick(event) {
  const zoom = event.target.closest('[data-zoom]');
  if (zoom) { const image = zoom.querySelector('img'); openDialog(zoomDialog(image.currentSrc || image.src, image.alt), 'dlg-close', 'zoom'); return; }
  const t = event.target.closest('button, a');
  if (!t) return;
  if (t.tagName === 'A') ui.followed = t.getAttribute('href')?.startsWith('#') ? t.dataset.open ?? '' : null;
  if (t.tagName === 'A' && runningHere() && t.getAttribute('href')?.startsWith('#') && !t.closest('dialog')) {
    event.preventDefault();
    openDialog(leaveDialog(t.getAttribute('href')));
    return;
  }
  const m = currentModule();
  if (t.id === 'more-below') { document.querySelector('.q-body .option:last-child')?.scrollIntoView({ block: 'end', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; }
  if (t.dataset.consent) { chooseAds(t.dataset.consent); return; }
  if (t.id === 'ads-settings') { ui.adSettings = true; render(); document.querySelector('[data-consent]')?.focus(); return; }
  if (t.dataset.play) { playClip(m, t.dataset.play); return; }
  if (t.dataset.pin) { togglePin(t.dataset.pin); return; }
  if (t.dataset.source !== undefined) { ui.newsSource = t.dataset.source; render(); document.querySelector(`[data-source="${CSS.escape(ui.newsSource)}"]`).focus(); return; }
  if (t.id === 'news-retry') { loadNews(); render(); $('main').focus({ preventScroll: true }); return; }
  if (t.id === 'class-clear') { clearSearch(); return; }
  if (t.dataset.pick) { pickOption(m, Number(t.dataset.pick)); return; }
  if (t.id === 'reh-next') { nextRehearsal(m); return; }
  if (t.id === 'reh-again') { const { keep, no, state } = rehearsal(m); keep(sim.rehearse(m, no, state)); render(); playHear(m); $('reh-h').focus(); return; }
  if (t.id === 'step-next' || t.id === 'step-prev' || t.dataset.step) {
    const no = Number(route()[3]);
    const to = t.dataset.step ? Number(t.dataset.step) : cardStep(no) + (t.id === 'step-next' ? 1 : -1);
    const other = t.id === 'step-next' ? 'step-prev' : 'step-next';
    goStep(m, no, to, t.dataset.step ? `[data-step="${t.dataset.step}"]` : `#${t.id}:not([disabled])`);
    if (!t.dataset.step && document.activeElement === document.body) $(other)?.focus();
    if (t.dataset.step && matchMedia('(max-width: 900px)').matches) $('step-fig')?.scrollIntoView({ block: 'nearest' });
    return;
  }
  if (t.id === 'step-play') {
    const no = Number(route()[3]);
    ui.cardPlay = !ui.cardPlay;
    if (ui.cardPlay && cardStep(no) >= sim.lesson(m, no).steps.length - 1) ui.card = { no, step: 0 };
    render();
    $('step-play').focus();
    autoStep(m, no);
    return;
  }
  if (t.dataset.review) Object.assign(ui, { reviewAt: Number(t.dataset.review), onlyWrong: t.dataset.onlyWrong === 'true' });
  if (t.id === 'dlg-leave') { $('dlg').close(); ui.followed = ''; location.hash = t.dataset.href; }
  else if (t.id === 'dlg-cancel' || t.id === 'dlg-close') $('dlg').close();
  else if (t.id === 'theme') { ui.theme = progress.theme(ui.theme === 'dark' ? 'light' : 'dark'); render(); retheme(); $('theme').focus(); }
  else if (t.id === 'start-exam') startExam(m);
  else if (t.id === 'prev' || t.id === 'next') { const exam = progress.running(m); if (exam) move(m, exam.current + (t.id === 'next' ? 1 : -1), `#${t.id}`); else render(); }
  else if (t.id === 'flag') { if (stillRunning(m)) patchExam(m, progress.toggleFlag(m)); }
  else if (t.dataset.goto) { if (route()[2] === 'h') { ui.reviewAt = Number(t.dataset.goto); render(); document.querySelector(`[data-goto="${t.dataset.goto}"]`)?.focus(); } else move(m, Number(t.dataset.goto), `[data-goto="${t.dataset.goto}"]`); }
  else if (t.id === 'submit') { if (stillRunning(m)) openDialog(submitDialog(ctx, m, progress.running(m))); }
  else if (t.id === 'dlg-submit') { $('dlg').close(); submitExam(m); }
  else if (t.id === 'only-wrong') { ui.onlyWrong = !ui.onlyWrong; render(); $('only-wrong').focus(); }
  else if (t.id === 'rv-prev' || t.id === 'rv-next') reviewMove(m, t.id === 'rv-next' ? 1 : -1);
  else if (t.dataset.drill) drill(m, Number(t.dataset.drill), Number(t.dataset.n));
  else if (t.dataset.learn) learn(m, Number(t.dataset.learn), Number(t.dataset.n));
  else if (t.id === 'learn-next') learnNext();
  else if (t.id === 'drill-reset' || t.id === 'drill-again') { Object.assign(ui, { drill: {}, weakAt: 0 }); render(); $('drill-reset').focus(); }
  else if (t.id === 'weak-next') { ui.weakAt += 1; render(); document.querySelector('.weak-drill .q-text')?.focus(); }
  else if (t.id === 'study-top') { progress.studyAt(m, studyPage(route()[3], route()[4]), null); $('study-resume')?.remove(); scrollTo({ top: 0 }); $('main').focus({ preventScroll: true }); }
  else if (t.dataset.reveal) toggleReveal(t);
  else if (t.id === 'reveal-all') revealAll(m);
  else if (t.id === 'share-result') { const exam = progress.attempt(m, route()[3]); if (exam) sharePicture(shareSummary(m, exam, ctx.catalog.site)).then(({ file, html, focusId }) => { if ($('dlg').open || route()[2] !== 'h') return; ui.shareFile = file; openDialog(html, focusId, 'share'); }); }
  else if (t.id === 'share-link') shareLink(m);
  else if (t.dataset.garage) pickGarage(m, t.dataset.garage);
  else if (t.id === 'daily-share') { const daily = cleanDaily(progress.game(m).daily); if (daily) dailyPicture(dailySummary(m, daily, daily.streak, ctx.catalog.site)).then(({ file, html, focusId }) => { if ($('dlg').open || route()[2] !== 'daily') return; ui.shareFile = file; openDialog(html, focusId, 'share'); }); }
  else if (t.id === 'backup-download') downloadBackup();
  else if (t.id === 'install-app') installApp();
  else if (t.id === 'share-native' && ui.shareFile) navigator.share({ files: [ui.shareFile] }).catch(shareFailed);
  else if (t.id === 'history-more') showMoreHistory(m);
  else if (t.id === 'clear-history') openDialog(clearDialog(progress.history(m).length));
  else if (t.id === 'dlg-clear') { const exams = progress.history(m).length; progress.clearHistory(m); $('dlg').close(); render(); $('h-hist').focus(); announce(exams ? 'Đã xóa lịch sử thi' : 'Đã xóa tiến độ học'); }
}

/** Sao lưu: the backup as a JSON file named after today. */
function downloadBackup() {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(services.backup())], { type: 'application/json' }));
  link.download = `on-thi-bang-lai-${progress.today()}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href));
}

/** Khôi phục: merge the chosen file and say what it added, or that it was not a backup. */
async function restoreBackup(file) {
  const text = await file.text();
  ui.restored = services.restore(text) ?? 'bad';
  render();
  $('restore-result').focus();
  announce($('restore-result').textContent);
}

function onChange(event) {
  if (event.target.id === 'restore-file' && event.target.files[0]) { restoreBackup(event.target.files[0]); return; }
  const m = currentModule();
  if (event.target.id === 'rule-pick') {
    progress.pick(m, event.target.value);
    render();
    $('rule-pick').focus();
    announce(`Luyện theo ${progress.selectedRule(m).name}`);
  } else if (event.target.dataset.check) {
    progress.check(m, event.target.dataset.check, event.target.checked);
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
  if (onReview() && ['ArrowLeft', 'ArrowRight'].includes(event.key)) { event.preventDefault(); reviewMove(m, event.key === 'ArrowLeft' ? -1 : 1); return; }
  if (route()[2] === 'learn') { document.querySelector(`[data-learn][data-n="${CSS.escape(event.key)}"]`)?.click(); return; }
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
ui.touch = matchMedia('(pointer: coarse)').matches;
ui.installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
ui.platform = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(navigator.userAgent) ? 'android' : 'desktop';
addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); ui.install = event; render(); });
addEventListener('appinstalled', () => { ui.installed = true; ui.install = null; render(); });
if (location.protocol === 'https:' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((error) => {
    if (error.name !== 'SecurityError' && !(error instanceof TypeError)) throw error;
  });
}
document.addEventListener('click', onClick);
document.addEventListener('change', onChange);
document.addEventListener('keydown', onKey);
document.addEventListener('keydown', onCatalogKey);
document.addEventListener('input', (event) => { if (event.target.id === 'class-q') { ui.query = event.target.value; announce(`${filterClasses()} hạng`); } });
window.addEventListener('hashchange', () => {
  const { followed } = ui;
  ui.followed = null;
  leavePage();
  render();
  if (followed !== null && !ui.studyResumed) scrollTo(0, 0);
  const details = followed && $(followed);
  if (details) {
    details.open = true;
    details.querySelector('summary').focus();
  } else $('main').focus({ preventScroll: true });
  if (pageOf() === 'rehearse') playHear(currentModule());
});
window.addEventListener('resize', fitQuestion);
window.addEventListener('scroll', onStudyScroll, { passive: true });
window.addEventListener('beforeunload', (event) => { if (runningHere()) event.preventDefault(); });
ctx.catalog = await services.loadCatalog();
ctx.catalog.refused.forEach((m) => console.warn(`lms-data/${m.id} refused:`, m.problems));
for (const { module, exam } of progress.submitExpired(ctx.catalog.modules)) {
  if (route()[1] === module.id && route()[2] === 'exam') history.replaceState(null, '', attemptHref(module, exam));
}
ready = true;
render();
setInterval(tick, 1000);
