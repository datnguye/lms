import { backupSummary } from '../business/backup.js';
import { readiness } from '../business/stats.js';
import { coverage } from '../business/weak.js';
import { ICON, esc } from './format.js';

const RESULT = {
  full: '<p class="restore-msg bad" id="restore-result" tabindex="-1">✕ Bộ nhớ của trình duyệt đã đầy nên chưa khôi phục hết. Xóa bớt dữ liệu trang web khác rồi thử lại.</p>',
  bad: '<p class="restore-msg bad" id="restore-result" tabindex="-1">✕ Tệp này không phải bản sao lưu của Ôn thi bằng lái. Tiến độ không đổi.</p>',
  done: ({ attempts, drills }) => `<p class="restore-msg ok" id="restore-result" tabindex="-1">✓ Đã khôi phục: thêm ${attempts} lần thi và ${drills} lần luyện. Tiến độ đang có được giữ nguyên.</p>`,
};

const VERDICT = (v) => (v.ready ? '<span class="ok-t">✓ Sẵn sàng</span>' : v.enough ? 'Chưa sẵn sàng' : 'Chưa đủ 5 đề');

/** Phân tích kết quả: one card per class being learnt, with its readiness and last score. */
function statsList({ catalog, progress }) {
  const modules = catalog.modules.filter((m) => progress.learning(catalog.modules).includes(m.id));
  if (!modules.length) return '<div class="empty">Chưa có hạng nào có tiến độ. Chọn một hạng ở <a href="#/">Danh mục</a> để bắt đầu.</div>';
  return `<ul class="me-classes">${modules.map((m) => {
    const history = progress.history(m);
    const verdict = readiness({ history, rule: progress.selectedRule(m), cover: coverage(m.questions, progress.weak(m)) });
    const last = history[0] ? `Lần gần nhất ${esc(history[0].correct)}/${esc(history[0].total)}` : 'Chưa thi lần nào';
    return `<li><a class="panel guide-card" href="#/m/${m.id}/stats"><span class="path-ico" aria-hidden="true">${ICON.chart}</span><span><b>${esc(m.short)}</b><span class="muted">${VERDICT(verdict)} · ${last}</span></span>${ICON.chev}</a></li>`;
  }).join('')}</ul>`;
}

/** Cá nhân `#/me`: the classes being learnt with their Phân tích, then Sao lưu: download the progress as a file, restore one by merging it in. */
export function mePage(ctx) {
  const { attempts, drills, classes } = backupSummary(ctx.backup().data);
  const any = attempts + drills > 0;
  const result = RESULT[ctx.ui.restored] ?? (ctx.ui.restored ? RESULT.done(ctx.ui.restored) : '');
  return `<h1>Cá nhân</h1>
    <section class="me-sec" aria-labelledby="h-me-stats"><h2 id="h-me-stats">Phân tích kết quả</h2>${statsList(ctx)}</section>
    <section class="me-sec" aria-labelledby="h-me-backup"><h2 id="h-me-backup">Sao lưu tiến độ</h2>
    <p class="muted">Tiến độ chỉ nằm trong trình duyệt này. Muốn ôn tiếp trên máy hay trình duyệt khác: tải bản sao lưu, gửi tệp sang máy kia (Zalo, email, Drive), rồi khôi phục ở đó.</p>
    <div class="grid-2 backup">
      <section class="panel" aria-labelledby="h-save"><h3 id="h-save">Tải bản sao lưu</h3>
        ${any ? `<p><b>${attempts} lần thi, ${drills} lần luyện ở ${classes} hạng</b></p>` : '<p class="muted">Chưa có tiến độ nào để sao lưu.</p>'}
        <button class="primary" id="backup-download" ${any ? '' : 'disabled'}>${ICON.download}Tải bản sao lưu</button></section>
      <section class="panel" aria-labelledby="h-restore"><h3 id="h-restore">Khôi phục</h3>
        <p class="muted">Chọn tệp sao lưu từ máy kia. Trang gộp vào tiến độ đang có, không xóa gì.</p>
        <label class="btn" for="restore-file">${ICON.upload}Chọn tệp sao lưu</label><input class="sr-only" type="file" id="restore-file" accept=".json,application/json">
        ${result}</section>
    </div>
    <p class="muted small me-note">Tệp chỉ tạo và đọc trong trình duyệt, không gửi đi đâu.</p></section>`;
}
