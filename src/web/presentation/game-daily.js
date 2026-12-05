import { cleanDaily, DAILY_QUESTIONS, dailyQuestions, dailyStatus, recordDaily, scoreDaily } from '../business/game-daily.js';
import { JOURNEY, findMap } from '../business/game-maps.js';
import { ICON, esc, fmtDate, fmtNumber } from './format.js';
import { runnerSetup } from './game-page.js';

const flame = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1.5 3.5 6 6 6 11a6 6 0 0 1-12 0c0-3 1.5-4.5 3-6 0 2.5 1 4 2.5 4.5C11 9 10.5 5.5 12 2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';

function streakLine({ streak, longest }) {
  if (!streak) return `<p class="daily-streak">${flame}<span>Chưa có chuỗi ngày nào. Chạy hôm nay để nhóm lửa.</span></p>`;
  return `<p class="daily-streak lit">${flame}<span><b>Chuỗi ${streak} ngày</b> liên tiếp${longest > streak ? ` (dài nhất từng có: ${longest} ngày)` : ''}</span></p>`;
}

/** Thử thách hằng ngày `#/m/<id>/daily`: today's 20 questions (the same for everyone on this class), whether today's scored run is done, the streak, the sound and reading switches, and the buttons. */
function dailyView(ctx, m, switches, today) {
  const status = dailyStatus(ctx.progress.game(m).daily, today);
  const done = status.played;
  const body = done
    ? `<p class="daily-score"><b>${fmtNumber(done.score)}</b> điểm · đúng ${done.right}/${done.answered} câu</p>
      ${streakLine(status)}
      <p class="muted">Hôm nay đã tính điểm rồi. Chạy lại thì cứ chạy, dê không chấm nữa; mai quay lại để giữ lửa.</p>
      ${switches}
      <div class="row">${done.answered ? `<button class="primary" id="daily-share">${ICON.share}Chia sẻ ảnh</button>` : ''}<button class="${done.answered ? '' : 'primary'}" id="daily-replay">${ICON.refresh}Chạy lại (không tính điểm)</button></div>`
    : `${streakLine(status)}
      <p class="muted">Chỉ lượt chạy đầu tiên trong ngày được tính điểm và giữ chuỗi. Chạy hết ${DAILY_QUESTIONS} câu hoặc tới khi rơi hết mũ.</p>
      ${switches}
      <div class="row"><button class="primary" id="daily-start">${ICON.play}Chạy thử thách hôm nay</button></div>`;
  return `<h1 id="game-h" tabindex="-1">Thử thách hằng ngày · ${esc(m.short)}</h1>
    <p class="muted">${fmtDate(today)} · ${DAILY_QUESTIONS} câu, ai ôn ${esc(m.short.replace(/^Hạng/, 'hạng'))} hôm nay cũng chạy đúng ${DAILY_QUESTIONS} câu này. Không ai được chép bài.</p>
    <section class="panel daily-card" aria-labelledby="h-daily"><h2 id="h-daily">${done ? 'Kết quả hôm nay' : 'Hôm nay chưa chạy'}</h2>${body}</section>`;
}

let scoredDate = null;

/** A daily run starts: the first of `date` is scored at once with 0, so leaving or reloading cannot buy a second first run; a replay scores nothing. */
function beginDaily(ctx, m, date) {
  const saved = ctx.progress.game(m).daily;
  scoredDate = dailyStatus(saved, date).played ? null : date;
  if (scoredDate) ctx.progress.game(m, { daily: recordDaily(saved, scoredDate, { score: 0, right: 0, answered: 0 }) });
}

/** A daily run ended: the scored run puts its score on the day it started; a replay only says the day's score. */
function recordDay(ctx, m, run) {
  const { progress } = ctx;
  const saved = progress.game(m).daily;
  const date = scoredDate;
  scoredDate = null;
  if (!date) return { best: null, isNew: false, share: false, notes: [`Lượt chạy lại, không tính điểm (điểm hôm nay: ${fmtNumber(cleanDaily(saved)?.score ?? 0)})`] };
  const daily = scoreDaily(saved, date, run);
  progress.game(m, { daily });
  return { best: null, isNew: false, share: run.answered > 0, notes: [`✓ Đã tính điểm hôm nay · Chuỗi ${daily.streak} ngày`] };
}

/** The runner set up for today: the day's 20 questions in their order on Phố cổ, always timed (the score is shared), this page as the start screen, no Kỷ lục, back to the challenge. */
export function dailySetup(ctx, m) {
  const today = ctx.progress.today();
  return {
    ...runnerSetup(ctx, m, findMap(m, JOURNEY)), key: `${m.id}:daily`, title: 'Thử thách hằng ngày', order: dailyQuestions(m, ctx.progress.selectedRule(m), today), readSwitch: false, started: () => beginDaily(ctx, m, today),
    start: (switches) => dailyView(ctx, m, switches, today), record: recordDay, back: { href: `#/m/${m.id}/daily`, label: 'Về thử thách', here: true }, again: 'Chạy lại (không tính điểm)',
  };
}
