import { ICON, esc } from './format.js';

const thumb = (image) => (image ? `<img class="news-thumb" src="${esc(image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="news-thumb" aria-hidden="true">${ICON.news}</span>`);

function card(item) {
  return `<li class="panel news-card">${thumb(item.image)}<div><h3><a href="${esc(item.link)}" target="_blank" rel="noopener noreferrer">${esc(item.title)}<span class="sr-only"> (mở tab mới)</span></a></h3>${item.summary ? `<p class="news-text">${esc(item.summary)}</p>` : ''}<p class="muted small">${esc(item.name)} · ${esc(item.time)}</p></div></li>`;
}

/** Tin tức `#/news`: today's and yesterday's news on learning and taking the licence, or the newest three; each title opens the source in a new tab. */
export function newsPage(ctx) {
  const head = '<h1>Tin tức</h1><p class="muted">Tin về học và thi bằng lái hôm nay và hôm qua, từ Cục CSGT và các báo. Bấm để đọc bài ở trang gốc.</p>';
  if (!ctx.catalog.news) return `${head}<div class="empty">Trang chưa bật tin tức. <a href="#/">Về danh mục</a></div>`;
  const { news, newsSource } = ctx.ui;
  if (news === 'loading') return `${head}<div class="empty" role="status">Đang tải tin…</div>`;
  if (!news) return `${head}<div class="empty" role="alert">Chưa tải được tin lúc này. <button id="news-retry">${ICON.refresh}Thử lại</button></div>`;
  if (!news.groups.length) return `${head}<div class="empty">Chưa có tin nào về học và thi bằng lái.</div>`;
  const chips = `<div class="chips" role="group" aria-label="Nguồn tin" style="margin:12px 0">${['', ...news.names].map((name) => `<button class="btn" data-source="${esc(name)}" aria-pressed="${newsSource === name}">${esc(name || 'Mọi nguồn')}</button>`).join('')}</div>`;
  const groups = news.groups.map((group, i) => {
    const items = group.items.filter((item) => !newsSource || item.name === newsSource);
    return items.length ? `<section aria-labelledby="h-news-${i}"><h2 class="section-h" id="h-news-${i}">${group.title}</h2>${group.latest ? '<p class="muted">Hôm nay và hôm qua chưa có tin mới. Đây là 3 tin gần nhất.</p>' : ''}<ul class="news-list">${items.map(card).join('')}</ul></section>` : '';
  }).join('');
  return `${head}${chips}${groups}<p class="muted small news-note">Trang chỉ hiện tiêu đề, ảnh nhỏ và đoạn mô tả mà nguồn tự đăng; bài viết thuộc về trang gốc.</p>`;
}
