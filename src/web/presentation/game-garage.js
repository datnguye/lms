import { gameStats, itemOf, KINDS, remaining, ruleText, selection, UNLOCKS, unlocked } from '../business/game-unlocks.js';
import { ICON, esc, fmtNumber } from './format.js';
import { spriteHtml } from './game-sprites.js';

const KIND_NAME = { bike: 'Xe', outfit: 'Trang phục', trail: 'Vệt đường' };

const lookWith = (look, item) => ({ ...look, [item.kind]: item.id });

/** How far a locked item is: `{have}/{need}` beside a small bar. */
function progressHtml(item, stats) {
  const need = item.rule.at;
  const have = need - remaining(item, stats);
  return `<p class="garage-progress"><progress value="${have}" max="${need}" aria-hidden="true"></progress><span>${fmtNumber(have)}/${fmtNumber(need)}</span></p>`;
}

function itemCard(item, { look, stats, fresh }) {
  const inUse = look[item.kind] === item.id;
  const locked = remaining(item, stats) > 0;
  const view = item.kind === 'trail' ? 'top' : 'side';
  const name = esc(item.name);
  const state = inUse ? '<p class="garage-state ok">✓ Đang dùng</p>'
    : locked ? `<p class="garage-state">${ICON.lock}<span><b>Chưa mở.</b> ${esc(ruleText(item))}</span></p>${progressHtml(item, stats)}`
      : `<button class="garage-pick" data-garage="${item.id}">Chọn<span class="sr-only"> ${name}</span></button>`;
  return `<li class="panel garage-item${locked ? ' locked' : ''}${inUse ? ' current' : ''}">
    <div class="garage-shot garage-shot-${view}">${spriteHtml(view, lookWith(look, item))}</div>
    <h3>${name}${fresh.has(item.id) ? ' <span class="tag new">Mới</span>' : ''}</h3>
    ${state}</li>`;
}

/** Gara `#/m/<id>/garage`: what the goat rides now (Mới on `ctx.ui.garageFresh`, the items new on arrival), the numbers that open more, then every bike, outfit and trail, locked ones greyed with how to open them. */
export function garageView(ctx, m) {
  const game = ctx.progress.game(m);
  const stats = gameStats(game);
  const look = selection(game.unlocks, stats);
  const fresh = new Set(ctx.ui.garageFresh);
  const facts = [
    [fmtNumber(stats.totalRight), 'câu đúng trong trò chơi'],
    [fmtNumber(stats.bestScore), 'kỷ lục Chạy Bằng Lái'],
    [stats.dailyStreak, 'ngày liền dài nhất ở Thử thách hằng ngày'],
    [stats.mapsCleared, 'bản đồ đã về đích'],
  ];
  return `<p class="back-row"><a href="#/m/${m.id}/play">${ICON.back}Về trò chơi</a></p>
    <h1>Gara</h1>
    <p class="muted">Chọn xe, mũ và vệt đường cho dê. Ôn càng nhiều, gara càng rộng; dê không đòi tiền xăng, chỉ đòi bạn trả lời đúng.</p>
    <section class="panel garage-hero" aria-labelledby="garage-now">
      <div class="garage-stage">${spriteHtml('side', look, 'sprite-big')}${spriteHtml('top', look)}</div>
      <div class="garage-now">
        <h2 id="garage-now">Đang dùng</h2>
        <ul class="garage-look">${KINDS.map((kind) => `<li><span class="muted">${KIND_NAME[kind]}</span> <b>${esc(itemOf(look[kind]).name)}</b></li>`).join('')}</ul>
        <p class="muted small">Đã mở <b>${unlocked(stats).length}/${UNLOCKS.length}</b> món${fresh.size ? ` · ${fresh.size} món mới` : ''}</p>
        <div class="facts garage-facts">${facts.map(([value, label]) => `<div class="fact"><b>${value}</b><span>${label}</span></div>`).join('')}</div>
      </div>
    </section>
    ${KINDS.map((kind) => `<h2 class="section-h" id="garage-${kind}">${KIND_NAME[kind]}</h2>
      <ul class="garage-grid" aria-labelledby="garage-${kind}">${UNLOCKS.filter((item) => item.kind === kind).map((item) => itemCard(item, { look, stats, fresh })).join('')}</ul>`).join('')}`;
}
