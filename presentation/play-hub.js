import { dailyStatus } from '../business/game-daily.js';
import { gameStats, newlyUnlocked, selection, UNLOCKS, unlocked } from '../business/game-unlocks.js';
import { rideExercises } from '../business/ride-sim.js';
import { bestOf, levels, PAIRS, signPairs } from '../business/sign-match.js';
import { ICON, mmss, fmtNumber } from './format.js';
import { spriteHtml } from './game-sprites.js';


function card({ id, href, icon, title, text, state, art = '', go = 'Chơi' }) {
  return `<a class="panel path-card play-card" href="${href}" aria-labelledby="h-play-${id}" id="play-${id}">
    <span class="play-head"><span class="path-ico" aria-hidden="true">${icon}</span>${art}</span>
    <h2 id="h-play-${id}">${title}</h2>
    <p class="muted">${text}</p>
    <p class="path-state">${state}</p>
    <span class="path-go">${go} ${ICON.chev}</span></a>`;
}

function dailyState(saved, today) {
  const { played, streak } = dailyStatus(saved, today);
  const run = streak ? ` · chuỗi <b>${streak}</b> ngày` : '';
  return played ? `✓ Hôm nay: <b>${fmtNumber(played.score)}</b> điểm, đúng ${played.right}/${played.answered}${run}` : `Hôm nay chưa làm${run}`;
}

function signsState(saved) {
  const bests = PAIRS.map((pairs, i) => [pairs, bestOf(saved, i + 1)]).filter(([, best]) => best);
  return bests.length ? bests.map(([pairs, best]) => `${pairs} cặp: <b>${fmtNumber(best.score)}</b> điểm, ${mmss(best.seconds)}`).join(' · ') : 'Chưa chơi lần nào';
}

/** Trò chơi `#/m/<id>/play`: one card a game with its best or today's state; Ghép biển báo only with the sign pairs for level 1, Sa hình mini only with an exercise to ride. */
export function playHubView(ctx, m) {
  const game = ctx.progress.game(m);
  const stats = gameStats(game);
  const look = selection(game.unlocks, stats);
  const fresh = newlyUnlocked(stats, game.unlocks?.seen).length;
  const ride = Number.isFinite(game.ride?.best) ? game.ride.best : null;
  return `<h1>Trò chơi</h1>
    <p class="muted">Ôn lý thuyết mà không thấy như đang ôn. Câu trả lời ở Chạy Bằng Lái và Thử thách hằng ngày vẫn tính vào Câu hay sai, nên chơi cũng là học.</p>
    <div class="play-grid">
      ${card({ id: 'game', href: `#/m/${m.id}/game`, icon: ICON.motorbike, title: 'Chạy Bằng Lái', text: 'Đổi làn để chọn đáp án, câu hay sai ra trước.', state: game.best ? `Kỷ lục <b>${fmtNumber(game.best)}</b> điểm` : 'Chưa chạy lượt nào', art: spriteHtml('side', look, 'play-art') })}
      ${card({ id: 'daily', href: `#/m/${m.id}/daily`, icon: ICON.calendar, title: 'Thử thách hằng ngày', text: '20 câu, ai cũng như ai, mỗi ngày tính điểm một lần.', state: dailyState(game.daily, ctx.progress.today()) })}
      ${levels(signPairs(m.questions)).length ? card({ id: 'signs', href: `#/m/${m.id}/signs`, icon: ICON.grid, title: 'Ghép biển báo', text: 'Lật thẻ, ghép biển báo với ý nghĩa của nó.', state: signsState(game.signs) }) : ''}
      ${rideExercises(m.course).length ? card({ id: 'ride', href: `#/m/${m.id}/ride`, icon: ICON.wheel, title: 'Sa hình mini', text: 'Lái theo đường mẫu của bài sa hình; chạm vạch bị trừ điểm như thi thật.', state: ride === null ? 'Chưa chạy lần nào' : `Kỷ lục <b>${ride}</b>/100 điểm` }) : ''}
      ${card({ id: 'garage', href: `#/m/${m.id}/garage`, icon: ICON.spark, title: 'Gara', text: 'Xe, mũ và vệt đường cho dê, mở dần khi bạn chơi.', go: 'Vào gara', state: `Đã mở <b>${unlocked(stats).length}/${UNLOCKS.length}</b> món${fresh ? ` · <span class="tag new">${fresh} món mới</span>` : ''}` })}
    </div>`;
}
