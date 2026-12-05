import { questionOf } from '../business/exam.js';
import { journeySteps } from '../business/journey.js';
import { ICON, esc, fmtDate } from './format.js';
import { meter } from './sim-page.js';
import { askGoogleLink, criticalNote, explainHtml, optionsHtml, questionHtml, rulePick, stageTitle, upcomingNotice } from './views.js';

const toStage = (m, stage) => (stage
  ? `<a class="btn primary" href="#/m/${m.id}/learn/${stage.no}">${ICON.cap}Học chặng ${stage.no}</a>`
  : `<a class="btn primary" href="#/m/${m.id}/theory">${ICON.play}Vào thi thử</a>`);
const unfinished = (stages) => stages.find((stage) => stage.left.length);

/** Học từ đầu `#/m/<id>/learn`: how far the learner is, and every stage. */
export function learnView(ctx, m) {
  const stages = ctx.progress.stages(m);
  const total = m.questions.length;
  const learned = total - stages.reduce((sum, stage) => sum + stage.left.length, 0);
  return `<h1>Học từ đầu · ${esc(m.short)}</h1>
    <p class="lead">Mỗi chặng khoảng 20 câu, không tính giờ. Trả lời đúng là câu đó đã học; câu sai quay lại ở cuối chặng. ${criticalNote(ctx.progress.selectedRule(m))}</p>
    <section class="panel learn-top" aria-label="Tiến độ">${meter(learned, total, `Đã học ${learned}/${total} câu`)}<div class="row"><p class="path-state">Đã học <b>${learned}/${total}</b> câu</p>${toStage(m, unfinished(stages))}</div></section>
    <ol class="stage-list panel">${stages.map((stage) => {
      const done = stage.ids.length - stage.left.length;
      return `<li><a href="#/m/${m.id}/learn/${stage.no}"><span class="stage-no">${stage.no}</span><span class="stage-name">${esc(stageTitle(stage))}</span><span class="${stage.left.length ? 'muted' : 'tag ok'}">${stage.left.length ? `${done}/${stage.ids.length} câu` : '✓ Xong'}</span>${ICON.chev}</a></li>`;
    }).join('')}</ol>`;
}

function answeredHtml(ctx, m, question, chosen, left) {
  const right = chosen === question.answer;
  const ask = right || question.explain ? '' : `<p>${askGoogleLink(ctx, m, { question, chosen })}</p>`;
  return `${optionsHtml(question, chosen, 'review')}
    <div class="reh-verdict ${right ? '' : 'bad'}"><p><b>${right ? '✓ Đúng' : `✕ Sai, đáp án đúng là ${question.answer}`}</b>${right ? '' : ' · câu này quay lại ở cuối chặng'}</p>${explainHtml(question)}${ask}
      <button class="primary" id="learn-next">${left ? 'Câu tiếp theo' : 'Xong chặng'}${ICON.chev}</button></div>`;
}

/** One stage `#/m/<id>/learn/<no>`: one question at a time until each was answered right. */
export function stageView(ctx, m, no) {
  const stages = ctx.progress.stages(m);
  const stage = stages[no - 1];
  if (!stage) return `<div class="empty">Không có chặng này. <a href="#/m/${m.id}/learn">Xem các chặng</a></div>`;
  const rule = ctx.progress.selectedRule(m);
  const now = stage.ids.includes(ctx.ui.learn?.id) ? ctx.ui.learn : null;
  const done = stage.ids.length - stage.left.length;
  const bar = `<div class="learn-bar"><h1>Chặng ${no} · ${esc(stageTitle(stage))}</h1><span class="muted">Đã học <b>${done}/${stage.ids.length}</b> câu</span></div>${meter(done, stage.ids.length, `Đã học ${done}/${stage.ids.length} câu của chặng`)}${stage.critical ? `<p class="muted" style="margin:8px 0 0">${criticalNote(rule)}</p>` : ''}`;
  if (!stage.left.length && !now) {
    return `${bar}<section class="panel" style="margin-top:16px" aria-labelledby="h-done"><h2 id="h-done" tabindex="-1">✓ Xong chặng ${no}</h2><p>Bạn đã trả lời đúng cả ${stage.ids.length} câu. Câu từng sai sẽ được ưu tiên trong đề thi thử.</p>
      <div class="row">${toStage(m, unfinished(stages.slice(no)) ?? unfinished(stages))}<a class="btn" href="#/m/${m.id}/learn">${ICON.back}Xem các chặng</a></div></section>`;
  }
  const question = questionOf(m, now?.id ?? stage.left[0]);
  return `${bar}<section class="panel" style="margin-top:16px" aria-labelledby="qt-${question.id}">
      <div class="row" style="margin-bottom:6px"><span class="tag">Câu ${question.id}</span>${question.critical && rule.criticalFails ? '<span class="tag crit">⚠ Điểm liệt</span>' : ''}</div>
      ${questionHtml(ctx, m, question, '')}${now ? answeredHtml(ctx, m, question, now.chosen, stage.left.length) : `<fieldset class="options"><legend class="sr-only">Chọn đáp án câu ${question.id}</legend>${question.options.map((text, i) => `<button class="option drill" data-learn="${question.id}" data-n="${i + 1}"><span class="key">${i + 1}.</span><span>${esc(text)}</span></button>`).join('')}</fieldset>`}</section>`;
}

const PRACTICE = { theory: [ICON.book, 'Luyện thi lý thuyết'], sim: [ICON.wheel, 'Học và diễn tập sa hình'] };

function stepHtml(m, step, i, open, exercises) {
  const items = step.items.map((item) => `<dt>${esc(item.label)}${item.soon ? `<span class="tag">◷ Từ ${fmtDate(item.soon)}</span>` : ''}</dt><dd>${esc(item.text)}</dd>`).join('');
  const list = step.exam === 'sim' ? `<dt>Từng bài thi</dt><dd><ol class="exam-list">${exercises.map((e) => `<li><a href="#/m/${m.id}/sim/${e.no}">${esc(e.name)}</a></li>`).join('')}</ol></dd>` : '';
  const practice = step.exam ? `<div class="row"><a class="btn" href="#/m/${m.id}/${step.exam}">${PRACTICE[step.exam].join('')}</a></div>` : '';
  return `<li><details class="panel guide-card" ${open ? 'open' : ''}><summary><span class="stage-no">${i + 1}</span><span><b>${esc(step.title)}</b><span class="muted">${esc(step.summary)}</span></span>${ICON.down}</summary>
    <dl>${items}${list}</dl><div class="step-foot">${practice}<p class="muted small">Căn cứ: ${esc(step.source)}</p></div></details></li>`;
}

/** Lộ trình lấy bằng `#/m/<id>/journey`: from choosing a school to holding the licence, under the chosen rule set. */
/** Từ lúc học tới ngày thi: the journey's milestones on one line, each with the time the rules allow. */
export function timelineHtml({ timeline }) {
  if (!timeline) return '';
  return `<section aria-labelledby="h-timeline"><h2 id="h-timeline" class="section-h">Từ lúc học tới ngày thi</h2>
    <ol class="timeline">${timeline.map((t) => `<li><b>${esc(t.label)}</b>${t.span ? ` <span class="tag span">${esc(t.span)}</span>` : ''}<p class="muted">${esc(t.text)}</p></li>`).join('')}</ol></section>`;
}

export function journeyView(ctx, m) {
  if (!m.journey) return `<div class="empty">Module này chưa có lộ trình. <a href="#/m/${m.id}">Về ${esc(m.short)}</a></div>`;
  const simRule = m.simulator && ctx.sim.rule(m);
  const steps = journeySteps(m, ctx.progress.selectedRule(m), simRule, ctx.progress.today());
  return `<h1>Lộ trình lấy bằng ${esc(m.short)}</h1>
    <p class="lead">${steps.length} bước, từ lúc chưa đăng ký học tới khi cầm bằng. Bấm từng bước để xem chi tiết.</p>
    ${upcomingNotice(ctx, m)}${rulePick(ctx, m)}
    ${timelineHtml(m.journey)}
    <ol class="journey">${steps.map((step, i) => stepHtml(m, step, i, ctx.ui.openSteps.includes(i), simRule?.exercises)).join('')}</ol>
    <p class="muted">Kiểm chứng ngày ${fmtDate(m.journey.checked)}. Lệ phí và thủ tục có thể đổi: hỏi lại trường trước khi đóng tiền.</p>
    <div class="row">${m.day ? `<a class="btn" href="#/m/${m.id}/day">${ICON.calendar}Chuẩn bị ngày thi</a>` : ''}<a class="btn" href="#/m/${m.id}">${ICON.back}Về ${esc(m.short)}</a></div>`;
}
