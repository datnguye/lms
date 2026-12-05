import { classGroups } from '../business/classes.js';
import { ICON, esc } from './format.js';
import { installGuide } from './views.js';
import { betaTag } from './sim-page.js';

const SEARCH_KEY = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K';

/** The catalogue's groups of class cards as the learner sees them now. */
export const catalogGroups = ({ catalog, progress }) => classGroups(catalog.classes, catalog.modules, progress.pins(), progress.learning(catalog.modules));

function classCard({ id, title, group, covers, age, old, module }, pinned) {
  const about = [covers, ...(age ? [`từ ${age} tuổi`] : [])].map(esc).join(' · ');
  const tracks = module && `<ul class="card-tracks"><li>${ICON.book}<span><b>${module.questions.length}</b> câu lý thuyết</span></li><li class="${module.simulator ? '' : 'muted'}">${ICON.wheel}<span>Sa hình ${module.simulator ? betaTag(module) : 'sắp có'}</span></li></ul>`;
  const action = pinned ? 'Bỏ ghim' : 'Ghim';
  return `<li class="panel class-card ${module ? '' : 'off'}" data-class="${esc(id)}">
    <span class="class-badge" aria-hidden="true">${ICON[group] ?? ICON.wheel}</span>
    <div><h3>${module ? `<a class="card-link" href="#/m/${esc(id)}">${esc(title)}</a>` : `${esc(title)} <span class="tag">Sắp có</span>`}</h3>
      <p class="muted">${about}${old.length ? `<br>Trước 2025 là hạng ${esc(old.join(', '))}` : ''}</p>${tracks ?? ''}</div>
    <button class="icon-btn pin" data-pin="${esc(id)}" aria-pressed="${pinned}" aria-label="${action} ${esc(title)}" title="${action}">${ICON.pin}</button></li>`;
}

/** Danh mục `#/`: every licence class by vehicle, with search and pins; refused data says why. */
export function catalogView(ctx) {
  const refused = ctx.catalog.refused.map((m) => `<div class="empty" role="alert">Dữ liệu bị từ chối: ${m.problems.slice(0, 3).map((p) => `<span class="mono">lms-data/${esc(m.id)}</span>: ${esc(p)}`).join('<br>')}</div>`).join('');
  const none = ctx.catalog.modules.length ? '' : '<div class="empty">Chưa có module nào. Thêm module vào <span class="mono">lms-data</span>.</div>';
  const groups = catalogGroups(ctx);
  if (!groups.length) return `<h1>Danh mục</h1>${refused}${none}`;
  const pins = ctx.progress.pins();
  return `<h1>Danh mục</h1><p class="muted">Chọn hạng bằng bạn cần. Ghim hạng bạn cần để luôn thấy ở đầu trang.</p>
    <div class="class-search"><label class="sr-only" for="class-q">Tìm hạng bằng</label>${ICON.search}<input id="class-q" type="search" placeholder="Tìm: B, xe tải, 16 chỗ…" value="${esc(ctx.ui.query)}" autocomplete="off" aria-describedby="class-keys" aria-keyshortcuts="Control+K Meta+K"><kbd aria-hidden="true">${SEARCH_KEY}</kbd>
      <span class="sr-only" id="class-keys">Mũi tên lên xuống để đi giữa các hạng, Enter để mở hạng vừa tìm, Escape để xóa.</span></div>
    ${groups.map((g) => `<section class="class-group" aria-labelledby="g-${esc(g.id)}"><h2 class="section-h" id="g-${esc(g.id)}">${esc(g.name)}</h2><ul class="class-list">${g.cards.map((c) => classCard(c, pins.includes(c.id))).join('')}</ul></section>`).join('')}
    <div class="empty" id="class-none" hidden>Không có hạng nào khớp. <button id="class-clear">${ICON.close}Xóa tìm kiếm</button></div>${refused}${none}
    ${installGuide(ctx, true)}`;
}
