import { isMotorbike } from '../business/catalog.js';
import { askGoogleUrl, feedbackUrl } from '../business/ask.js';
import { currentRuleSet, examsToCover, failReason, questionOf, resultReason, score, timeTaken, upcomingRuleSets } from '../business/exam.js';
import { isValidAttempt, ruleById } from '../business/progress.js';
import { MASTERY_STREAK, coverage } from '../business/weak.js';
import { JOURNEY, findMap, isOpen } from '../business/game-maps.js';
import { CREDIT, ICON, esc, fmtDate, fmtDateTime, mmss } from './format.js';
import { betaTag, meter } from './sim-page.js';

const critCount = (rule) => rule.draw?.find((d) => d.from === 'critical')?.count ?? 0;
const attemptHref = (m, exam) => `#/m/${m.id}/h/${exam.startedAt}`;
const HAPPY_GOAT = `<svg class="mascot-goat" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="confetti"><path d="M8 10 11 13M56 8 53 12M6 40 10 39M58 42 54 40M14 54 17 51M50 56 47 52"/></g><path d="M24 14 21 7M40 14 43 7M17 24 9 26M47 24 55 26"/><circle cx="32" cy="27" r="13" fill="var(--panel)"/><path d="M25 25Q27 22 29 25M35 25Q37 22 39 25"/><path d="M25 31Q32 38 39 31Z" fill="currentColor"/><path d="M30.5 40 32 45 33.5 40"/></svg>`;
const SAD_GOAT = `<svg class="mascot-goat" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M24 14 21 7M40 14 43 7M17 24 9 26M47 24 55 26"/><circle cx="32" cy="27" r="13" fill="var(--panel)"/><circle cx="27" cy="25" r="1.6" fill="currentColor" stroke="none"/><circle cx="37" cy="25" r="1.6" fill="currentColor" stroke="none"/><path d="M24.5 21.5 29 23M39.5 21.5 35 23"/><path d="M27 35Q32 30.5 37 35"/><path class="tear" d="M23.5 29Q21.5 32 23.5 33.5Q25.5 32 23.5 29Z" fill="currentColor" stroke-width="1"/><path d="M30.5 40 32 45 33.5 40"/></svg>`;
const CHEERS = [
  'Dê vỗ móng tán thưởng! Đường phố vừa an toàn hơn một chút.',
  'Đạt rồi! Giờ chỉ còn mỗi việc khó nhất: tìm chỗ đậu xe.',
  'Ngon lành! Biển báo nào thấy bạn cũng phải nể ba phần.',
  'Be-e-e-e! Đây là tiếng dê ăn mừng, không phải tiếng còi xe đâu.',
  'Xuất sắc! Câu điểm liệt thấy bạn là tự động né đường.',
  'Đạt! Giữ phong độ này tới ngày thi thật nhé, dê tin bạn.',
];
const COMFORTS = [
  'Không sao, dê cũng từng húc nhầm cột đèn. Thi lại nào!',
  'Rớt thi thử còn hơn rớt thi thật. Coi như được tập dượt miễn phí.',
  'Biển báo hôm nay hơi khó tính. Ôn thêm chút là thuần phục ngay.',
  'Dê ôm bạn một cái. Giờ quay lại ôn tập thôi.',
  'Đường còn dài, xăng còn đầy. Thi đề mới nào!',
];
const CRITICAL_COMFORTS = [
  'Câu điểm liệt là ổ gà to nhất trên đường. Lần sau mình né nhé!',
  'Ui, dính ổ gà điểm liệt rồi. Ôn mục Câu điểm liệt là hết xóc.',
  'Câu điểm liệt khó tính lắm, sai một câu là dỗi cả bài. Ôn lại nó trước nha.',
];
const pickFor = (list, seed) => list[Math.abs(Number(seed) || 0) % list.length];

/** The result-page goat as a standalone SVG with fixed colours, for drawing on the share picture. */
export const goatSvg = (passed) => (passed ? HAPPY_GOAT : SAD_GOAT).replace('<svg class="mascot-goat"', '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"').replaceAll('currentColor', '#e08a7a').replaceAll('var(--panel)', '#1d1917');

/** The goat's line for an attempt: the same one every time that attempt is opened. */
export const goatLine = (result, startedAt) => pickFor(result.passed ? CHEERS : failReason(result) === 'critical' ? CRITICAL_COMFORTS : COMFORTS, startedAt);

export const HISTORY_PAGE = 3;
export const HISTORY_MORE = 10;
const MORE_BELOW = '<button class="more-below" id="more-below" hidden></button>';
export const FAIL_TEXT = { critical: () => 'Sai câu điểm liệt', score: (h) => `Dưới ${h.passMark} câu đúng` };

const PAGE_NAMES = { exam: 'Thi thử', h: 'Kết quả', study: 'Ôn tập', weak: 'Câu hay sai', learn: 'Học từ đầu', stats: 'Phân tích' };
const GAME_NAMES = { game: 'Chạy Bằng Lái', daily: 'Thử thách hằng ngày', signs: 'Ghép biển báo', ride: 'Sa hình mini', garage: 'Gara' };

/** Danh mục › {module} › {Lý thuyết | Học từ đầu | Sa hình | Ngày thi | Lộ trình} › {page}: every item but the page being read is a link. */
function crumbs(ctx, m, [top0, , page, arg, sub]) {
  const here = (text) => `<span aria-current="page">${text}</span>`;
  const top = '<a href="#/">Danh mục</a> › ';
  if (!m) return { privacy: `${top}${here('Quyền riêng tư')}`, news: here('Tin tức'), me: here('Cá nhân') }[top0] ?? here('Danh mục');
  if (!page) return `${top}${here(esc(m.short))}`;
  const hub = `${top}<a href="#/m/${m.id}">${esc(m.short)}</a> › `;
  if (page === 'day') return `${hub}${here('Ngày thi')}`;
  if (page === 'journey') return `${hub}${here('Lộ trình lấy bằng')}`;
  if (page === 'play') return `${hub}${here('Trò chơi')}`;
  if (GAME_NAMES[page]) {
    const map = page === 'game' && arg && arg !== JOURNEY && findMap(m, arg);
    const open = map && isOpen(map, ctx.progress.game(m).maps);
    return `${hub}<a href="#/m/${m.id}/play">Trò chơi</a> › ${here(open ? esc(map.name) : GAME_NAMES[page])}`;
  }
  if (page === 'learn' && arg) return `${hub}<a href="#/m/${m.id}/learn">Học từ đầu</a> › ${here(`Chặng ${esc(arg)}`)}`;
  const sim = page === 'sim';
  const name = sim ? 'Sa hình' : 'Lý thuyết';
  const leaf = sim ? (arg === 'rehearse' ? 'Diễn tập' : arg ? `Bài ${esc(arg)}` : '') : page === 'h' && sub === 'review' ? 'Xem lại bài' : PAGE_NAMES[page] ?? '';
  return `${hub}${leaf ? `<a href="#/m/${m.id}/${sim ? 'sim' : 'theory'}">${name}</a> › ${here(leaf)}` : here(name)}`;
}

/** Menu: Danh mục (the catalogue and every module) and Tin tức; none when the site has no news server. */
function menu(ctx, top) {
  if (!ctx.catalog.news) return '';
  const item = (href, icon, label, here, page) => `<a href="${href}" class="${here ? 'here' : ''}" ${here ? `aria-current="${page ? 'page' : 'true'}"` : ''}>${icon}${label}</a>`;
  return `<nav class="menu" aria-label="Menu">${item('#/', ICON.grid, 'Danh mục', ['', 'm'].includes(top), top === '')}${item('#/news', ICON.news, 'Tin tức', top === 'news', true)}</nav>`;
}

export function header(ctx, m, parts) {
  return `<header class="top">
    <a class="brand" href="#/">${ctx.template('logo')}Ôn thi bằng lái</a>
    ${menu(ctx, parts[0])}
    <nav class="crumbs" aria-label="Vị trí">${crumbs(ctx, m, parts)}</nav>
    <div class="top-tools"><a class="btn icon-btn" id="me-link" href="#/me" aria-label="Cá nhân" title="Cá nhân" ${parts[0] === 'me' ? 'aria-current="page"' : ''}>${ICON.user}</a><button id="theme" class="icon-btn" aria-label="Đổi giao diện sáng/tối" title="Đổi giao diện sáng/tối">${ctx.ui.theme === 'dark' ? ICON.sun : ICON.moon}</button></div>
  </header>`;
}

const upcomingAdvice = (rule, chosen) => (!rule.draw ? '; chưa công bố cấu trúc đề' : rule === chosen ? '. Bạn đang học theo luật này' : '. Thi từ ngày đó thì chọn <b>Luật mới</b> để học ngay từ bây giờ');

/** The coming rule sets; `short` (Lý thuyết) gives one line without the law's name or the advice, since **Luyện theo** sits right below. */
export function upcomingNotice(ctx, m, short = false) {
  const chosen = ctx.progress.selectedRule(m);
  return upcomingRuleSets(m.rules, ctx.progress.today()).map((r) => `<p class="notice" role="note">◷ Từ <b>${fmtDate(r.effective)}</b> đề thi đổi: ${r.questions} câu trong ${r.minutes} phút, đạt từ ${r.passMark}${r.criticalFails ? '' : ', bỏ câu điểm liệt'}${short ? '' : ` (${esc(r.name)})${upcomingAdvice(r, chosen)}`}.</p>`).join('');
}

function ruleStatus(ctx, m, rule) {
  const today = ctx.progress.today();
  const current = rule === currentRuleSet(m.rules, today);
  if (current && rule.effective > today) return '<span class="tag">◷ Chưa có hiệu lực</span>';
  if (rule.effective > today) return `<span class="tag">◷ Sắp áp dụng từ ${fmtDate(rule.effective)}</span>`;
  return current ? '<span class="tag ok">✓ Đang áp dụng</span>' : '<span class="tag">Hết hiệu lực</span>';
}

function historyHtml(ctx, m, report) {
  const history = ctx.progress.history(m);
  if (!history.length) return `<div class="empty">Chưa có bài thi nào. Làm đề đầu tiên để xem kết quả ở đây.</div>${report.seen.size ? `<div class="row" style="margin-top:12px"><button id="clear-history">${ICON.trash}Xóa tiến độ học</button></div>` : ''}`;
  return `<div class="table-wrap"><table><thead><tr><th>Thời gian</th><th class="hide-sm">Bộ luật</th><th class="num">Đúng</th><th class="num hide-sm">Làm trong</th><th>Kết quả</th></tr></thead><tbody>${history.slice(0, ctx.ui.historyShown).map((h) => {
    const at = esc(fmtDateTime(h.at));
    const rule = ruleById(m, h.rule);
    return `<tr><td class="nowrap">${isValidAttempt(m, h.exam) ? `<a href="${attemptHref(m, h.exam)}" aria-label="Xem chi tiết bài thi ${at}">${at}</a>` : at}</td><td class="hide-sm">${esc(rule?.name ?? h.rule)}</td><td class="num">${esc(h.correct)}/${esc(h.total)}</td><td class="num hide-sm">${rule ? mmss(timeTaken(rule, h.startedAt, h.at)) : '—'}</td><td>${h.passed ? '<span class="tag ok">✓ Đạt</span>' : `<span class="tag bad">✕ Không đạt</span> <span class="muted">${esc(FAIL_TEXT[h.failReason]?.(h) ?? '')}${h.exam?.timedOut ? ' · hết giờ' : ''}</span>`}</td></tr>`;
  }).join('')}</tbody></table></div>
      <div class="row" style="margin-top:12px">${history.length > ctx.ui.historyShown ? `<button id="history-more">${ICON.down}Xem thêm ${Math.min(HISTORY_MORE, history.length - ctx.ui.historyShown)} lần</button>` : ''}<button id="clear-history">${ICON.trash}Xóa lịch sử</button></div>`;
}

/** How many questions of chapter `c` an exam of `rule` takes; a step shared by several chapters says so. */
const inDraw = (rule, c) => {
  if (!rule.draw) return '—';
  const step = rule.draw.find((d) => [d.chapter].flat().includes(c.id));
  return Array.isArray(step?.chapter) ? `${step.count} (chung chương ${step.chapter.join(', ')})` : step?.count ?? 0;
};

/** A short guide to the theory exam, written from the module's own rule so it stays true when the rule changes. */
function guideHtml(m, rule) {
  const critical = m.questions.filter((q) => q.critical).length;
  const parts = rule.draw ? rule.draw.map((d) => (d.from === 'critical' ? `${d.count} câu điểm liệt` : `${d.count} câu ${esc(m.chapters.filter((c) => [d.chapter].flat().includes(c.id)).map((c) => c.short).join(' hoặc '))}`)) : [];
  return `<div class="guide">
    <p>Đề gồm <b>${rule.questions} câu</b> rút ngẫu nhiên từ bộ ${m.questions.length} câu hỏi chính thức${parts.length ? ` (${parts.join(', ')}${rule.provisional ? '; số câu mỗi phần là tạm tính' : ''})` : ''}, làm trong <b>${rule.minutes} phút</b> trên máy tính ở trung tâm sát hạch. Đúng từ <b>${rule.passMark} câu</b> trở lên là đạt${rule.criticalFails ? `; sai bất kỳ câu điểm liệt nào là trượt, dù đủ điểm` : ''}.</p>
    <ul>
      <li><b>Học từ đầu theo từng chặng, rồi thi thử.</b> Xong các chặng đầu thì làm một đề để biết mình còn yếu chỗ nào.</li>
      ${critical && rule.criticalFails ? `<li><b>Học thuộc ${critical} câu điểm liệt.</b> Phần lớn là các hành vi bị nghiêm cấm (đua xe trái phép, lái xe khi có nồng độ cồn, giao xe cho người không đủ điều kiện…); một câu sai là hỏng cả bài.</li>` : ''}
      <li><b>Xem lại câu sai sau mỗi đề.</b> Mở bài trong <b>Lịch sử thi</b>, lọc <b>Chỉ câu sai</b>, đọc lại đáp án đúng; câu sai nhiều lần là câu cần ôn kỹ nhất.</li>
      <li><b>Canh giờ.</b> Trung bình khoảng ${Math.round((rule.minutes * 60) / rule.questions)} giây mỗi câu; câu chưa chắc thì đánh dấu ⚑, làm hết đề rồi quay lại.</li>
    </ul></div>`;
}

/** The sa hình guide for the motorbike course (A1, A): no road test, no voice, from the simulator rule set in use. */
function motorbikeGuide(rule) {
  return `<div class="guide">
    <p>Bạn đi <b>${rule.exercises.length} bài liên hoàn</b> trên sân xe mô tô trong <b>${rule.minutes} phút</b>. Sát hạch viên chấm cùng thiết bị: bắt đầu <b>${rule.start} điểm</b>, mỗi lỗi bị trừ, còn từ <b>${rule.passMark} điểm</b> là đạt. Mắc một lỗi <b>đình chỉ</b> là trượt ngay. Phải đạt lý thuyết mới được thi sa hình; hạng này không thi đường trường.</p>
    <ul>
      <li><b>Học từng bài trước.</b> Mỗi bài có các bước theo thứ tự, mốc tham khảo và lỗi hay mắc.</li>
      <li><b>Diễn tập tới khi đạt đều.</b> Đọc tình huống, chọn việc phải làm; chọn sai bị trừ điểm như máy chấm.</li>
      <li><b>Tập trên sân thật.</b> Trang này không thay giờ tập lái.</li>
    </ul></div>`;
}

/** A short guide to the sa hình exam, from the simulator rule set in use. */
function simGuide(rule) {
  return `<div class="guide">
    <p>Bạn lái <b>${rule.exercises.length} bài liên hoàn</b> trên sân, theo thứ tự trung tâm bố trí, trong <b>${rule.minutes} phút</b>. Xe gắn thiết bị chấm: bắt đầu <b>${rule.start} điểm</b>, mỗi lỗi bị trừ, còn từ <b>${rule.passMark} điểm</b> là đạt. Mắc một lỗi <b>đình chỉ</b> là trượt ngay. Phải đạt lý thuyết mới được thi sa hình, đạt sa hình mới được thi đường trường.</p>
    <ul>
      <li><b>Học từng bài trước.</b> Mỗi bài có các bước theo thứ tự, mốc căn và lỗi hay mắc.</li>
      <li><b>Diễn tập tới khi đạt đều.</b> Nghe khẩu lệnh như thi thật, chọn việc phải làm; chọn sai bị trừ điểm như máy chấm.</li>
      <li><b>Tập trên xe gắn cảm biến thật (xe chip)</b> ở sân tập, để quen tiếng tính tong, tiếng tút và cảm giác căn vạch. Trang này không thay giờ tập lái.</li>
    </ul></div>`;
}

/** **Luyện theo**: the rule sets the learner may practise, when there is a choice. */
export function rulePick(ctx, m) {
  const { progress } = ctx;
  const rule = progress.selectedRule(m);
  const choices = progress.choices(m);
  const label = (r) => (r.effective > progress.today() ? `Luật mới (thi từ ${fmtDate(r.effective)})` : `Luật hiện tại (thi trước ${fmtDate(m.rules[m.rules.indexOf(r) + 1].effective)})`);
  return choices.length > 1 ? `<label class="row rule-pick">Luyện theo <select id="rule-pick">${choices.map((r) => `<option value="${esc(r.id)}" ${r === rule ? 'selected' : ''}>${label(r)}</option>`).join('')}</select></label>` : '';
}

/** The rule set being practised, in numbers, with **Luyện theo**. */
function ruleLine(ctx, m) {
  const rule = ctx.progress.selectedRule(m);
  return `<div class="row rule-line"><p class="muted">${esc(rule.name)} · ${rule.questions} câu · ${rule.minutes} phút · đạt từ ${rule.passMark}/${rule.questions}</p>${rulePick(ctx, m)}</div>`;
}

export const stageTitle = (stage) => `${stage.name}${stage.parts > 1 ? ` (${stage.part}/${stage.parts})` : ''}`;
export const criticalNote = (rule) => (rule.criticalFails ? 'Câu điểm liệt: sai một câu là trượt cả bài thi, dù đủ điểm.' : 'Luật mới bỏ câu điểm liệt, nhưng các câu này vẫn có thể có trong đề.');

/** Why the right answer is right: shown only once the learner has answered or asked to see it. */
const INSTALL_STEPS = {
  ios: ['Mở trang này bằng <b>Safari</b>.', 'Bấm nút <b>Chia sẻ</b> (ô vuông có mũi tên lên).', 'Chọn <b>Thêm vào MH chính</b>, rồi bấm <b>Thêm</b>.'],
  android: ['Mở trang này bằng <b>Chrome</b>.', 'Bấm <b>⋮</b> ở góc trên bên phải.', 'Chọn <b>Cài đặt ứng dụng</b> (có máy ghi <b>Thêm vào màn hình chính</b>).'],
  desktop: ['Mở trang này bằng <b>Chrome</b> hoặc <b>Edge</b>.', 'Bấm biểu tượng cài đặt ở cuối thanh địa chỉ.', 'Chọn <b>Cài đặt</b>.'],
};

/** Cài lên điện thoại: Cài ngay when the browser offers it, else the steps for this device; nothing once it runs as an app. */
export function installGuide({ ui }, wide = false) {
  if (ui.installed) return '';
  const title = `<span class="path-ico" aria-hidden="true">${ICON.phone}</span><span><b>Cài lên điện thoại</b><span class="muted">Dùng như app, ôn cả khi mất sóng</span></span>`;
  if (ui.install) return `<div class="panel guide-card install-now${wide ? ' wide' : ''}">${title}<button class="primary" id="install-app">${ICON.download}Cài ngay</button></div>`;
  const note = `Mở trang một lần khi có mạng, lần sau mất sóng vẫn ôn được.${ui.platform === 'ios' ? ' App trên màn hình chính có tiến độ riêng, không chung với Safari.' : ''}${ui.platform === 'desktop' ? ' Muốn cài lên điện thoại thì mở trang này trên điện thoại.' : ''}`;
  return `<details class="panel guide-card install-card${wide ? ' wide' : ''}"><summary>${title}${ICON.down}</summary>
    <div class="guide"><ol class="install-steps">${INSTALL_STEPS[ui.platform].map((step) => `<li>${step}</li>`).join('')}</ol><p class="muted">${note}</p></div></details>`;
}

export function explainHtml({ explain }) {
  if (!explain) return '';
  const tip = explain.tip ? `<p><b>Mẹo nhớ:</b> ${esc(explain.tip)}</p>` : '';
  return `<div class="explain"><p><b>Vì sao:</b> ${esc(explain.why)}</p>${tip}${explain.source ? `<p class="muted small">Căn cứ: ${esc(explain.source)}</p>` : ''}</div>`;
}

/** Học từ đầu on the theory page: the main button until the first mock exam. */
function learnCard(ctx, m, stages) {
  const next = stages.find((stage) => stage.left.length);
  const total = m.questions.length;
  const learned = total - stages.reduce((sum, stage) => sum + stage.left.length, 0);
  return `<section class="panel" aria-labelledby="h-learn"><h2 id="h-learn">Học từ đầu</h2>
    <p class="muted">${stages.length} chặng ngắn đi hết ${total} câu, bấm đáp án là biết đúng sai ngay.</p>
    ${meter(learned, total, `Đã học ${learned}/${total} câu`)}<p class="path-state">Đã học <b>${learned}/${total}</b> câu</p>
    <div class="row">${next ? `<a class="btn ${ctx.progress.history(m).length ? '' : 'primary'}" href="#/m/${m.id}/learn/${next.no}">${ICON.cap}Học chặng ${next.no}</a>` : ''}<a href="#/m/${m.id}/learn">Xem các chặng</a></div></section>`;
}

/** Nên làm tiếp as words, an icon, a button label and where it goes. */
function nextStepHtml(ctx, m) {
  const step = ctx.progress.nextStep(m);
  const [icon, text, label, href] = {
    resume: [ICON.play, 'Bạn đang có một đề chưa nộp.', 'Làm tiếp đề đang thi', `#/m/${m.id}/exam`],
    stage: [ICON.cap, step.no === 1 ? 'Mới bắt đầu? Học từng chặng ngắn, bấm đáp án là biết đúng sai ngay.' : 'Học tiếp để sẵn sàng thi thử đề đầu tiên.', `Học chặng ${step.no}`, `#/m/${m.id}/learn/${step.no}`],
    theory: [ICON.play, 'Bạn đã học xong phần mở đầu. Thi thử đề đầu tiên để biết mình đang ở đâu.', 'Vào lý thuyết', `#/m/${m.id}/theory`],
    weak: [ICON.target, `Lý thuyết: bạn đạt ${step.passes}/${step.total} đề gần nhất. Luyện lại ${step.misses} câu hay sai trước khi thi tiếp.`, 'Luyện câu hay sai', `#/m/${m.id}/weak`],
    learn: [ICON.wheel, `Lý thuyết đã khá vững. Học tiếp sa hình: còn ${step.left} bài chưa xem.`, `Học bài ${step.no}`, `#/m/${m.id}/sim/${step.no}`],
    rehearse: [ICON.play, 'Bạn đã xem đủ các bài. Diễn tập trọn bài thi sa hình tới khi đạt.', 'Diễn tập sa hình', `#/m/${m.id}/sim/rehearse`],
    day: [ICON.calendar, 'Bạn đã sẵn sàng. Xem lại những việc cần làm trong ngày thi.', 'Chuẩn bị ngày thi', `#/m/${m.id}/day`],
    exam: [ICON.play, 'Bạn đang vững. Thi thêm một đề để giữ phong độ.', 'Thi đề mới', `#/m/${m.id}/theory`],
  }[step.kind];
  return `<section class="next-step" aria-labelledby="h-next"><span class="next-ico" aria-hidden="true">${ICON.spark}</span><div><h2 id="h-next">Nên làm tiếp</h2><p>${esc(text)}</p>${m.journey && ['stage', 'theory'].includes(step.kind) ? `<a href="#/m/${m.id}/journey">Chưa đăng ký học? Xem lộ trình lấy bằng</a>` : ''}</div><a class="btn primary" href="${href}">${icon}${esc(label)}</a></section>`;
}

/** Trang module `#/m/<id>`: Nên làm tiếp, the two tracks with progress, the guides, and the rule set for both parts. */
export function hubView(ctx, m) {
  const { progress } = ctx;
  const rule = progress.selectedRule(m);
  const recent = progress.recent(m);
  const sim = m.simulator ? ctx.sim.rule(m) : null;
  const state = progress.sim(m);
  const total = m.course?.exercises.length ?? 0;
  return `<h1>${esc(m.name)}</h1>
    ${upcomingNotice(ctx, m)}
    ${ruleLine(ctx, m)}
    ${nextStepHtml(ctx, m)}
    <div class="grid-2 paths">
      <a class="panel path-card" href="#/m/${m.id}/theory" aria-labelledby="h-p-theory"><span class="path-ico" aria-hidden="true">${ICON.book}</span><h2 id="h-p-theory">Lý thuyết</h2>
        <p class="muted">Đề ${rule.questions} câu · ${rule.minutes} phút · đạt từ ${rule.passMark}/${rule.questions}</p>
        ${recent.total ? `${meter(recent.passes, recent.total, `Đạt ${recent.passes}/${recent.total} đề gần nhất`)}<p class="path-state">Đạt <b>${recent.passes}/${recent.total}</b> đề gần nhất · ${progress.weak(m).questions.length} câu hay sai</p>` : '<p class="path-state">Chưa thi lần nào</p>'}
        <span class="path-go">Học từ đầu, thi thử, câu hay sai ${ICON.chev}</span></a>
      ${sim ? `<a class="panel path-card" href="#/m/${m.id}/sim" aria-labelledby="h-p-sim"><span class="path-ico" aria-hidden="true">${ICON.wheel}</span><h2 id="h-p-sim">Sa hình ${betaTag(m)}</h2>
        <p class="muted">${sim.exercises.length} bài liên hoàn · ${sim.minutes} phút · đạt từ ${sim.passMark}/${sim.start}</p>
        ${meter(state.seen.length, total, `Đã học ${state.seen.length}/${total} bài`)}<p class="path-state">Đã học <b>${state.seen.length}/${total}</b> bài${state.rehearsal ? ` · diễn tập ${esc(state.rehearsal.score)}/${sim.start}` : ''}</p>
        <span class="path-go">Học từng bài, diễn tập bài thi ${ICON.chev}</span></a>` : `<div class="panel path-card off"><span class="path-ico" aria-hidden="true">${ICON.wheel}</span><h2>Sa hình</h2><p class="muted">Sắp có</p></div>`}
    </div>
    <p class="stats-link hub-stats"><a href="#/m/${m.id}/stats">${ICON.chart}Phân tích kết quả ôn thi lý thuyết${ICON.chev}</a><a href="#/m/${m.id}/play">${ICON.motorbike}Trò chơi${ICON.chev}</a></p>
    <h2 class="section-h">Hướng dẫn</h2>
    <div class="guide-grid">
      ${m.journey ? `<a class="panel guide-card wide" href="#/m/${m.id}/journey"><span class="path-ico" aria-hidden="true">${ICON.cap}</span><span><b>Lộ trình lấy bằng ${esc(m.short)}</b><span class="muted">Từ chọn trường, học, đăng ký thi tới từng phần thi và nhận bằng</span></span>${ICON.chev}</a>` : ''}
      <details class="panel guide-card"><summary><span class="path-ico" aria-hidden="true">${ICON.book}</span><span><b>Cách thi lý thuyết ${esc(m.short)}</b><span class="muted">${rule.questions} câu, ${rule.minutes} phút, những điều cần nhớ</span></span>${ICON.down}</summary>${guideHtml(m, rule)}</details>
      ${sim ? `<details class="panel guide-card"><summary><span class="path-ico" aria-hidden="true">${ICON.wheel}</span><span><b>Cách thi sa hình ${esc(m.short)} ${betaTag(m)}</b><span class="muted">Chấm điểm, đình chỉ, cách ôn</span></span>${ICON.down}</summary>${isMotorbike(m) ? motorbikeGuide(sim) : simGuide(sim)}</details>` : ''}
      ${installGuide(ctx)}
      ${m.day ? `<a class="panel guide-card" href="#/m/${m.id}/day"><span class="path-ico" aria-hidden="true">${ICON.calendar}</span><span><b>Chuẩn bị ngày thi</b><span class="muted">Thứ tự, mang theo gì, giữ bình tĩnh</span></span>${ICON.chev}</a>` : ''}
    </div>
    ${ctx.catalog.site ? `<div class="row share-row"><p class="muted">Có bạn cũng đang học? Gửi link cho bạn.</p><button id="share-link">${ICON.share}Rủ bạn ôn cùng</button><p id="share-status" class="muted" role="status"></p></div>` : ''}
    <details class="panel rules-card"><summary><b>Bộ luật thi</b><span class="muted">${esc(rule.name)} · ${ruleStatus(ctx, m, rule)}</span>${ICON.down}</summary>
      ${sim ? '<p class="muted small" style="margin:12px 0 0">Một văn bản quy định cả hai phần thi.</p>' : ''}
      <h3 class="facts-h">${ICON.book}Lý thuyết</h3><div class="facts">
        <div class="fact"><b>${rule.questions}</b><span>câu mỗi đề</span></div>
        <div class="fact"><b>${rule.minutes} phút</b><span>thời gian làm bài</span></div>
        <div class="fact"><b>${rule.passMark}/${rule.questions}</b><span>đúng để đạt</span></div>
        <div class="fact"><b>${rule.criticalFails ? critCount(rule) : 'Không'}</b><span>${rule.criticalFails ? 'câu điểm liệt mỗi đề, sai là trượt' : 'còn câu điểm liệt'}</span></div></div>
      ${sim ? `<h3 class="facts-h">${ICON.wheel}Sa hình</h3><div class="facts">
        <div class="fact"><b>${sim.exercises.length} bài</b><span>liên hoàn trên sân</span></div>
        <div class="fact"><b>${sim.minutes} phút</b><span>tổng thời gian</span></div>
        <div class="fact"><b>${sim.passMark}/${sim.start}</b><span>điểm để đạt</span></div>
        <div class="fact"><b>Đình chỉ</b><span>mắc lỗi đình chỉ là trượt ngay</span></div></div>` : ''}</details>`;
}

/** Lý thuyết `#/m/<id>/theory`: the mock exam, weak questions, history and the chapters, nothing else. */
export function theoryView(ctx, m) {
  const { progress } = ctx;
  const today = progress.today();
  const rule = progress.selectedRule(m);
  const report = progress.weak(m);
  const stages = progress.stages(m, report);
  const learning = !progress.history(m).length && stages.some((stage) => stage.left.length);
  const resume = progress.running(m) ? `<a class="btn primary" href="#/m/${m.id}/exam">${ICON.play}Làm tiếp đề đang thi</a> ` : '';
  const start = rule.draw
    ? `${resume}<button class="${resume || learning ? '' : 'primary'}" id="start-exam">${ICON.play}Thi đề mới${rule.effective > today ? ' theo luật mới' : ''}</button>`
    : `<button class="primary" disabled aria-describedby="no-draw">${ICON.play}Thi đề mới</button><p id="no-draw" class="muted" style="margin-top:8px">Cơ quan chưa công bố cấu trúc đề theo ${esc(rule.name)}. Ôn tập vẫn dùng được.</p>`;
  return `<h1>Lý thuyết · ${esc(m.short)}</h1>
    ${upcomingNotice(ctx, m, true)}
    ${ruleLine(ctx, m)}
    <div class="grid-2">
      <div class="stack-col">${learnCard(ctx, m, stages)}<section class="panel" aria-labelledby="h-exam"><h2 id="h-exam">Thi thử lý thuyết</h2>
        <p class="muted">Đề rút từ bộ ${m.questions.length} câu theo cấu trúc đề của ${esc(rule.name)}, ưu tiên câu bạn hay sai và câu ít làm.${rule.provisional ? ' <b>Số câu mỗi chương là tạm tính</b> theo tỉ lệ đề hiện nay, vì cơ quan chưa công bố cấu trúc đề và bộ câu hỏi mới; đề thật có thể có nội dung mới.' : ''} Trượt nếu ${rule.criticalFails ? 'sai câu điểm liệt hoặc ' : ''}đúng dưới ${rule.passMark} câu. Nộp bài xong mới biết kết quả.</p>
        <div class="row">${start}</div></section>
      <section class="panel weak-card" aria-labelledby="h-weak"><h2 id="h-weak">Câu hay sai</h2>${weakCard(m, report)}<p class="stats-link game-link"><a href="#/m/${m.id}/play">${ICON.motorbike}Trò chơi</a></p><p class="muted small">Ôn bằng trò chơi, câu hay sai ra trước.</p></section></div>
    <section class="panel" aria-labelledby="h-study"><h2 id="h-study">Ôn tập theo chương</h2>${coverSummary(m, report, rule)}
      <div class="table-wrap"><table class="cover-table"><thead><tr><th>Chương</th><th class="num hide-sm">Số câu</th><th class="num hide-sm">Trong đề${rule.provisional ? ' (tạm tính)' : ''}</th><th class="cover-col">Đã làm</th><th><span class="sr-only">Ôn tập</span></th></tr></thead><tbody>
      ${m.chapters.map((c) => chapterCoverRow(report, `<td>${esc(c.short)}</td>`, m.questions.filter((q) => q.chapter === c.id), inDraw(rule, c), c.short, `#/m/${m.id}/study/${c.id}`, `Ôn ${esc(c.name)}`)).join('')}
      ${chapterCoverRow(report, '<td><span class="tag crit">⚠ Câu điểm liệt</span></td>', m.questions.filter((q) => q.critical), critCount(rule) || '—', 'câu điểm liệt', `#/m/${m.id}/study/critical`, 'Ôn câu điểm liệt')}
      </tbody></table></div></section>
    </div>
    <section class="panel" style="margin-top:16px" aria-labelledby="h-hist"><div class="hist-head"><h2 id="h-hist" tabindex="-1">Lịch sử thi${progress.history(m).length ? ` <span class="nowrap">(${progress.history(m).length} lần)</span>` : ''}</h2><p class="stats-link"><a id="stats-link" href="#/m/${m.id}/stats">${ICON.chart}Phân tích</a></p></div>${historyHtml(ctx, m, report)}</section>`;
}

/** Đã làm for one row: a bar and n/total (✓ when every question was met), and how many were right. */
function coverCell(questions, report, name) {
  const { total, seen, right } = coverage(questions, report);
  if (!seen) return '<span class="muted">Chưa làm</span>';
  return `<span class="cover">${meter(seen, total, `${esc(name)}: đã làm ${seen}/${total} câu`)}<span class="cover-n${seen === total ? ' full' : ''}">${seen === total ? '✓ ' : ''}${seen}/${total}</span></span><span class="muted small">đã học ${right}${seen < total ? `<span class="nowrap"> · còn ${total - seen}</span>` : ''}</span>`;
}

function chapterCoverRow(report, head, questions, inExam, name, href, label) {
  return `<tr>${head}<td class="num hide-sm">${questions.length}</td><td class="num hide-sm">${inExam}</td><td class="cover-col">${coverCell(questions, report, name)}</td><td><a href="${href}" aria-label="${label}">Ôn tập</a></td></tr>`;
}

/** The coverage line, with about how many more exams under the rule set being practised until every question has come up. */
function coverSummary(m, report, rule) {
  const { total, seen, right } = coverage(m.questions, report);
  const exams = examsToCover(rule, m.questions, report.seen);
  const toGo = exams ? ` Còn khoảng <b>${exams} đề</b> nữa (ước tính) thì gặp đủ mọi câu.` : '';
  return seen ? `<p>${seen < total ? `Bạn đã làm qua <b>${seen}/${total}</b> câu, đã học ${right}; còn <b>${total - seen} câu</b> chưa gặp lần nào.${toGo}` : `✓ Bạn đã làm qua mọi ${total} câu, đã học ${right}.`} Tính từ đề thi thử, các chặng đã học và các lần luyện.</p>` : `<p class="muted">Chưa làm câu nào.${toGo} Học từ đầu hoặc thi thử để thấy mỗi chương đã làm được bao nhiêu.</p>`;
}

function weakCard(m, report) {
  if (!report.seen.size) return '<p class="muted">Phân tích câu hay sai có sau bài thi hoặc chặng đầu tiên.</p>';
  if (!report.questions.length) return '<p>✓ Bạn đã thuộc mọi câu từng sai.</p>';
  return `<p><b>${report.questions.length} câu</b> bạn hay sai · ${report.mastered} câu đã thuộc. Một câu thuộc khi ${MASTERY_STREAK} lần trả lời gần nhất đều đúng.</p><div class="row"><a class="btn primary" href="#/m/${m.id}/weak">${ICON.target}Luyện câu hay sai</a></div>`;
}

export function optionsHtml(q, chosen, mode) {
  const tag = mode === 'exam' ? 'label' : 'div';
  return `<fieldset class="options">${mode === 'exam' ? '<legend class="sr-only">Chọn đáp án</legend>' : ''}${q.options.map((text, i) => {
    const n = i + 1;
    const right = mode === 'review' && n === q.answer;
    const wrong = mode === 'review' && n === chosen && n !== q.answer;
    const cls = ['option', chosen === n ? 'chosen' : '', right ? 'right' : '', wrong ? 'wrong' : '', mode === 'exam' ? '' : 'static'].join(' ');
    const verdict = right ? '<span class="verdict">✓ Đáp án đúng</span>' : wrong ? '<span class="verdict">✕ Bạn chọn</span>' : '';
    const input = mode === 'exam' ? `<input type="radio" name="q-${q.id}" value="${n}" ${chosen === n ? 'checked' : ''} data-answer="${n}">` : '';
    return `<${tag} class="${cls}">${input}<span class="key">${n}.</span><span>${esc(text)}</span>${verdict}</${tag}>`;
  }).join('')}</fieldset>`;
}

export function questionHtml(ctx, m, q, label) {
  const url = q.image && ctx.imageUrl(ctx.catalog.base, m.bank ?? m.id, q.image);
  return `${label ? `<div class="q-num">${label}</div>` : ''}<p class="q-text" id="qt-${q.id}" tabindex="-1">${esc(q.text)}</p>${url ? `<button class="q-img-btn" data-zoom aria-label="Phóng to hình câu ${q.id}"><img class="q-img" crossorigin="anonymous" srcset="${url} 2x" src="${url}" alt="Hình minh họa cho câu ${q.id}"><span class="zoom-hint" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6"/></svg></span></button>` : ''}`;
}

/** The flag button's content; the words hide on phones, where the button is icon-only. */
export const flagLabel = (flagged) => (flagged ? '⚑<span class="lbl"> Bỏ đánh dấu</span>' : '⚐<span class="lbl"> Đánh dấu</span>');

export function navGrid(m, exam, mode) {
  return `<ol class="nav-grid">${exam.ids.map((id, i) => {
    const right = exam.answers[id] === questionOf(m, id).answer;
    const flagged = exam.flagged.includes(id);
    const state = mode === 'review' ? `${right ? 'right' : 'wrong'}${i === exam.current ? ' current' : ''}` : [exam.answers[id] ? 'answered' : '', flagged ? 'flagged' : '', i === exam.current ? 'current' : ''].join(' ');
    const word = mode === 'review' ? (right ? 'đúng' : 'sai') : `${exam.answers[id] ? 'đã trả lời' : 'chưa trả lời'}${flagged ? ', đánh dấu' : ''}`;
    return `<li><button class="${state}" data-goto="${i}" aria-label="Câu ${i + 1}, ${word}${i === exam.current ? ', đang xem' : ''}" ${i === exam.current ? 'aria-current="step"' : ''}>${i + 1}</button></li>`;
  }).join('')}</ol>`;
}

export function examView(ctx, m) {
  const exam = ctx.progress.running(m);
  if (!exam) return `<div class="empty">Không có bài thi đang làm. <a href="#/m/${m.id}/theory">Về lý thuyết</a></div>`;
  const q = questionOf(m, exam.ids[exam.current]);
  const left = ctx.progress.secondsLeft(m, exam);
  const answered = exam.ids.filter((id) => exam.answers[id]).length;
  const last = exam.current === exam.ids.length - 1;
  return `<div class="exam-bar">
      <a class="exam-back" href="#/m/${m.id}/theory">‹ ${esc(m.short)}</a>
      <h1 class="grow" style="margin:0;font-size:1.2rem">Thi thử · ${esc(m.short)}</h1>
      <span class="muted"><span class="lbl">Đã trả lời </span><b id="answered">${answered}/${exam.ids.length}</b></span>
      <span class="timer ${left <= 60 ? 'low' : ''}" role="timer" aria-label="Thời gian còn lại ${mmss(left)}">⏱ ${mmss(left)}</span>
      <button class="primary" id="submit">${ICON.check}Nộp bài</button>
    </div>
    <div class="exam">
      <section class="panel" aria-labelledby="qt-${q.id}">
        <div class="q-body">${questionHtml(ctx, m, q, `Câu ${exam.current + 1}/${exam.ids.length}`)}
        ${optionsHtml(q, exam.answers[q.id], 'exam')}
        <p class="muted hint">Phím tắt: <span class="kbd">1</span>–<span class="kbd">4</span> chọn đáp án, <span class="kbd">←</span> <span class="kbd">→</span> chuyển câu, <span class="kbd">F</span> đánh dấu.</p>${MORE_BELOW}</div>
        <div class="q-actions">
          <button id="prev" ${exam.current === 0 ? 'disabled' : ''}>←<span class="lbl"> Câu trước</span></button>
          <button id="flag" aria-pressed="${exam.flagged.includes(q.id)}">${flagLabel(exam.flagged.includes(q.id))}</button>
          <span class="grow"></span>
          <button id="next" class="${last ? '' : 'primary'}" ${last ? 'disabled' : ''}><span class="lbl">Câu sau </span>→</button>
        </div>
      </section>
      <aside class="panel" aria-labelledby="h-nav">
        <h2 id="h-nav" style="font-size:1rem">Danh sách câu</h2>
        <div class="nav-wrap">${navGrid(m, exam, 'exam')}</div>
        <div class="legend"><span>▣ đã trả lời</span><span>□ chưa trả lời</span><span>⚑ đánh dấu</span></div>
      </aside>
    </div>`;
}

export function resultView(ctx, m, key) {
  const exam = ctx.progress.attempt(m, key);
  if (!exam) return `<div class="empty">Chưa có kết quả. <a href="#/m/${m.id}/theory">Về lý thuyết</a></div>`;
  const rule = ruleById(m, exam.rule);
  const result = score(rule, m.questions, exam);
  const wrong = result.rows.filter((row) => !row.right);
  const reason = resultReason(rule, exam, result);
  return `<div class="stack">
    <section class="verdict-box ${result.passed ? 'pass' : 'fail'}" aria-labelledby="h-verdict">
      <h1 id="h-verdict" class="big" tabindex="-1">${result.passed ? '✓ ĐẠT' : '✕ KHÔNG ĐẠT'}</h1>
      <p class="score">${result.correct}/${exam.ids.length} câu đúng</p>
      <p class="muted">Làm trong <b>${mmss(timeTaken(rule, exam.startedAt, exam.at))}</b></p>
      <p>${esc(reason)}</p>
      <div class="mascot ${result.passed ? 'happy' : 'sad'}">${result.passed ? HAPPY_GOAT : SAD_GOAT}<p class="bubble">${esc(goatLine(result, exam.startedAt))}</p></div>
      <div class="row verdict-actions">${result.passed ? '' : weakLink(m, 'btn primary')}<a class="btn${result.passed ? ' primary' : ''}" href="${attemptHref(m, exam)}/review" data-review="0" data-only-wrong="${wrong.length > 0}">${ICON.eye}Xem lại bài</a>${ctx.progress.selectedRule(m).draw ? `<button id="start-exam">${ICON.play}Thi đề mới</button>` : ''}<a class="btn" href="#/m/${m.id}/theory">${ICON.back}Về lý thuyết</a><button id="share-result">${ICON.camera}Chia sẻ ảnh kết quả</button></div>
      ${result.passed && ctx.catalog.donate ? donateAsk(ctx.catalog.donate, ctx.ui.touch) : ''}
    </section>
    <section class="panel" aria-labelledby="h-wrong"><h2 id="h-wrong">Câu sai (${wrong.length})</h2>
      ${wrong.length ? `<div class="table-wrap"><table class="wrong-table"><thead><tr><th class="num">Câu</th><th>Nội dung</th><th class="num">Bạn chọn</th><th class="num">Đáp án</th></tr></thead><tbody>${wrong.map((row) => {
        const n = exam.ids.indexOf(row.question.id);
        return `<tr><td class="num"><a class="wrong-link" href="${attemptHref(m, exam)}/review" data-review="${n}" data-only-wrong="true" aria-label="Xem lại câu ${n + 1}">${n + 1}</a></td><td>${row.critical ? '<span class="tag crit">⚠ Điểm liệt</span> ' : ''}${esc(row.question.text)}</td><td class="num" data-label="Bạn chọn">${esc(row.chosen ?? '—')}</td><td class="num" data-label="Đáp án">${row.question.answer}</td></tr>`;
      }).join('')}</tbody></table></div>`
      : '<p class="muted">Không sai câu nào.</p>'}
      ${wrong.length && result.passed ? `<div class="row" style="margin-top:12px">${weakLink(m, 'btn')}</div>` : ''}
    </section></div>`;
}

function weakLink(m, kind) {
  return `<a class="${kind}" href="#/m/${m.id}/weak">${ICON.target}Ôn lại các câu sai</a>`;
}

export function askGoogleLink(ctx, m, { question, chosen }) {
  const image = question.image && new URL(ctx.imageUrl(ctx.catalog.base, m.bank ?? m.id, question.image), document.baseURI).href;
  return `<a class="btn" id="ask-google" href="${esc(askGoogleUrl(question, chosen, image))}" target="_blank" rel="noopener noreferrer" aria-label="Hỏi Google vì sao sai (mở tab mới)">${ICON.spark}Hỏi Google</a>`;
}

export function reviewIndexes(ui, result) {
  const all = result.rows.map((_, i) => i);
  const wrong = all.filter((i) => !result.rows[i].right);
  return ui.onlyWrong && wrong.length ? wrong : all;
}

export function reviewView(ctx, m, key) {
  const exam = ctx.progress.attempt(m, key);
  if (!exam) return `<div class="empty">Chưa có bài để xem lại. <a href="#/m/${m.id}/theory">Về lý thuyết</a></div>`;
  const { ui } = ctx;
  const result = score(ruleById(m, exam.rule), m.questions, exam);
  const shown = reviewIndexes(ui, result);
  const at = shown.includes(ui.reviewAt) ? ui.reviewAt : shown[0];
  const row = result.rows[at];
  const pos = shown.indexOf(at);
  return `<div class="exam-bar"><h1 class="grow" style="margin:0;font-size:1.2rem">Xem lại bài · ${result.correct}/${exam.ids.length}</h1>
      <div class="chips"><span class="tag">${result.correct}/${exam.ids.length} đúng</span><button id="only-wrong" aria-pressed="${ui.onlyWrong}" ${result.correct === result.rows.length ? 'disabled' : ''}>${ICON.close}Chỉ câu sai (${result.rows.length - result.correct})</button><a class="btn" href="${attemptHref(m, exam)}">${ICON.back}Về kết quả</a></div></div>
    <div class="exam">
      <section class="panel" aria-labelledby="qt-${row.question.id}">
        <div class="q-body" tabindex="0"><div class="row" style="margin-bottom:6px">${row.right ? '<span class="tag ok">✓ Đúng</span>' : '<span class="tag bad">✕ Sai</span>'}${row.chosen ? '' : '<span class="tag">Bỏ trống</span>'}${row.critical ? '<span class="tag crit">⚠ Điểm liệt</span>' : ''}<span class="tag">Câu ${row.question.id} trong bộ ${m.questions.length}</span>${feedbackLink(ctx, 'report-question', 'Báo lỗi câu hỏi', m.id, row.question.id)}</div>
        ${questionHtml(ctx, m, row.question, `Câu ${at + 1}/${exam.ids.length}`)}${optionsHtml(row.question, row.chosen, 'review')}${explainHtml(row.question)}${MORE_BELOW}</div>
        <div class="q-actions">
          <button id="rv-prev" ${pos <= 0 ? 'disabled' : ''}>← <span class="lbl">${ui.onlyWrong ? 'Câu sai trước' : 'Câu trước'}</span></button>
          <span class="grow"></span>
          ${row.right ? '' : `${askGoogleLink(ctx, m, row)}<span class="grow"></span>`}
          <button id="rv-next" class="primary" ${pos >= shown.length - 1 ? 'disabled' : ''}><span class="lbl">${ui.onlyWrong ? 'Câu sai sau' : 'Câu sau'}</span> →</button>
        </div>
      </section>
      <aside class="panel" aria-labelledby="h-rgrid">
        <h2 id="h-rgrid" style="font-size:1rem">Đúng sai từng câu</h2>
        <div class="nav-wrap">${navGrid(m, { ...exam, flagged: [], current: at }, 'review')}</div>
        <div class="legend"><span>✓ đúng</span><span>✕ sai</span></div>
      </aside>
    </div>`;
}

const missRate = (t) => Math.round((t.wrong / t.seen) * 100);
function chapterRow(name, tally, href, label) {
  const rate = tally.seen ? `<span class="rate"><span class="rate-bar" aria-hidden="true"><i style="width:${missRate(tally)}%"></i></span>${missRate(tally)}%</span>` : '—';
  return `<tr><td>${name}</td><td class="num hide-sm">${tally.seen || '—'}</td><td class="num hide-sm">${tally.seen ? tally.wrong : '—'}</td><td>${rate}</td><td><a href="${href}" aria-label="${label}">Ôn tập</a></td></tr>`;
}

function drillVerdict(q, done) {
  if (done.chosen !== q.answer) return `✕ Sai, đáp án đúng là ${q.answer}`;
  return done.mastered ? '✓ Đã thuộc' : '✓ Đúng';
}

export function weakView(ctx, m) {
  const title = `<h1>Câu hay sai · ${esc(m.short)}</h1>`;
  const attempts = ctx.progress.history(m).length;
  const report = ctx.progress.weak(m);
  if (!report.seen.size) return `${title}<div class="empty">Chưa có câu trả lời nào. Phân tích câu hay sai có sau bài thi hoặc chặng đầu tiên. <a href="#/m/${m.id}/theory">Về lý thuyết</a></div>`;
  const byId = new Map(report.missed.map((row) => [row.question.id, row]));
  const rows = ctx.ui.weakIds.map((id) => byId.get(id)).filter(Boolean);
  const at = Math.min(ctx.ui.weakAt, rows.length - 1);
  const drillHtml = () => {
    const { question: q, wrong, seen, lastChosen } = rows[at];
    const done = ctx.ui.drill[q.id];
    const last = at === rows.length - 1;
    const next = last ? `<p><b>✓ Xong lượt luyện</b></p><button class="primary" id="drill-again">${ICON.refresh}Làm lại từ đầu</button>` : `<button class="primary" id="weak-next">Câu tiếp theo${ICON.chev}</button>`;
    return `<p class="muted" style="margin:6px 0 12px">Từng câu một: bấm một đáp án để luyện lại; đáp án đúng hiện ngay.</p>
      <div class="weak-drill"><p class="q-num">Câu ${at + 1}/${rows.length}</p><div class="row" style="margin-bottom:6px"><span class="tag">Câu ${q.id}</span><span class="tag bad">Sai ${wrong}/${seen} lần</span>${q.critical ? '<span class="tag crit">⚠ Điểm liệt</span>' : ''}<span class="muted">${lastChosen ? `Lần trước bạn chọn ${lastChosen}` : 'Lần trước bạn bỏ trống'}</span></div>
        ${questionHtml(ctx, m, q, '')}${done ? optionsHtml(q, done.chosen, 'review') : `<fieldset class="options"><legend class="sr-only">Luyện lại câu ${q.id}</legend>${q.options.map((text, i) => `<button class="option drill" data-drill="${q.id}" data-n="${i + 1}"><span class="key">${i + 1}.</span><span>${esc(text)}</span></button>`).join('')}</fieldset>`}${done ? `<div class="reh-verdict ${done.chosen === q.answer ? '' : 'bad'}"><p><b>${drillVerdict(q, done)}</b></p>${explainHtml(q)}${next}</div>` : ''}</div>`;
  };
  return `${title}<p class="muted">Từ ${attempts} bài thi đã lưu trên trình duyệt này, các chặng đã học và các lần luyện ở đây. Một câu <b>thuộc</b> khi ${MASTERY_STREAK} lần trả lời gần nhất đều đúng.</p>
    <section class="panel" aria-labelledby="h-weaklist"><div class="row"><h2 id="h-weaklist" style="margin:0">Câu hay sai (${rows.length})</h2>${rows.length ? `<button id="drill-reset" style="margin-left:auto">${ICON.refresh}Làm lại từ đầu</button>` : ''}</div>
      ${rows.length ? drillHtml() : '<p>✓ Bạn đã thuộc mọi câu từng sai.</p>'}</section>
    <section class="panel" style="margin-top:16px" aria-labelledby="h-chap"><h2 id="h-chap">Sai theo chương</h2>
      <div class="table-wrap"><table><thead><tr><th>Chương</th><th class="num hide-sm">Làm</th><th class="num hide-sm">Sai</th><th>Tỉ lệ sai</th><th><span class="sr-only">Ôn tập</span></th></tr></thead><tbody>
      ${report.chapters.map((c) => chapterRow(esc(c.short), c, `#/m/${m.id}/study/${c.id}`, `Ôn ${esc(c.name)}`)).join('')}${chapterRow('<span class="tag crit">⚠ Câu điểm liệt</span>', report.critical, `#/m/${m.id}/study/critical`, 'Ôn câu điểm liệt')}
      </tbody></table></div></section>`;
}

/** The page a study position is kept under: the chapter (or `critical`), and its group when one is open. */
export const studyPage = (key, groupId) => (groupId ? `${key}/${groupId}` : key);

const studyGroup = (m, key, groupId) => m.chapters.find((c) => String(c.id) === key)?.groups?.find((g) => g.id === groupId);

/** The questions of a chapter, of one of its groups, or the critical ones; an unknown group means the whole chapter. */
export function studyQuestions(m, key, groupId) {
  const group = studyGroup(m, key, groupId);
  return m.questions.filter((q) => (key === 'critical' ? q.critical : String(q.chapter) === key && (!group || q.group === group.id)));
}

export function studyView(ctx, m, key, groupId) {
  const critical = key === 'critical';
  const chapter = m.chapters.find((c) => String(c.id) === key);
  if (!critical && !chapter) return `<div class="empty">Không có chương này. <a href="#/m/${m.id}/theory">Về lý thuyết</a></div>`;
  const questions = studyQuestions(m, key, groupId);
  const group = studyGroup(m, key, groupId);
  const { reveal } = ctx.ui;
  const resume = ctx.progress.studyAt(m, studyPage(key, groupId));
  const current = (here) => (here ? 'aria-current="page" style="border-color:var(--accent)"' : '');
  return `<div class="exam-bar study-head"><div class="row"><h1>Ôn tập · ${esc(critical ? 'Câu điểm liệt' : chapter.short)} <span class="muted" id="study-at" style="font-weight:600;font-size:.9rem" aria-live="off">Câu 1/${questions.length}</span></h1><button id="reveal-all">${questions.every((q) => reveal.has(q.id)) ? `${ICON.eyeOff}Ẩn mọi đáp án` : `${ICON.eye}Hiện mọi đáp án`}</button></div>
    <nav class="chips" aria-label="Chương">${m.chapters.map((c) => `<a class="btn" href="#/m/${m.id}/study/${c.id}" ${current(chapter === c)}>${esc(c.short)}</a>`).join('')}<a class="btn" href="#/m/${m.id}/study/critical" ${current(critical)}>⚠ Điểm liệt</a></nav>${chapter?.groups ? `<nav class="chips" aria-label="Nhóm"><a class="btn" href="#/m/${m.id}/study/${chapter.id}" ${current(!group)}>Mọi nhóm</a>${chapter.groups.map((g) => `<a class="btn" href="#/m/${m.id}/study/${chapter.id}/${esc(g.id)}" ${current(g === group)}>${esc(g.short)}</a>`).join('')}</nav>` : ''}</div>
    ${critical ? '' : `<p class="muted">${esc(group?.name ?? chapter.name)}</p>`}
    <ol class="study-list panel">${questions.map((q) => {
      const shown = reveal.has(q.id);
      return `<li id="sq-${q.id}" data-q="${q.id}">${q.id === resume ? `<p class="notice row" id="study-resume" role="note">Đang đọc tiếp từ câu ${resume} <button id="study-top">${ICON.up}Về đầu chương</button></p>` : ''}<div class="row" style="margin-bottom:6px"><span class="tag">Câu ${q.id}</span>${q.critical && shown && !critical ? '<span class="tag crit">⚠ Điểm liệt</span>' : ''}</div>
        ${questionHtml(ctx, m, q, '')}${optionsHtml(q, null, shown ? 'review' : 'study')}${shown ? explainHtml(q) : ''}
        <button data-reveal="${q.id}" aria-expanded="${shown}" style="margin-top:10px">${shown ? `${ICON.eyeOff}Ẩn đáp án` : `${ICON.eye}Hiện đáp án`}</button></li>`;
    }).join('')}</ol>`;
}

const dialogButtons = (cancel, confirm) => `<div class="row" style="justify-content:flex-end">${cancel}${confirm}</div>`;

export function submitDialog(ctx, m, exam) {
  const unanswered = exam.ids.filter((id) => !exam.answers[id]).length;
  return `<h2 id="dlg-title">Nộp bài?</h2>
    <p>${unanswered ? `Bạn còn <b>${unanswered} câu chưa trả lời</b>; câu bỏ trống tính là sai.` : 'Bạn đã trả lời đủ mọi câu.'} Còn ${mmss(ctx.progress.secondsLeft(m, exam))}.</p>
    <p class="muted">Nộp xong không sửa được đáp án.</p>
    ${dialogButtons(`<button id="dlg-cancel">${ICON.back}Làm tiếp</button>`, `<button class="primary" id="dlg-submit">${ICON.check}Nộp bài, xem kết quả</button>`)}`;
}

export function leaveDialog(href) {
  return `<h2 id="dlg-title">Rời bài đang thi?</h2><p>Bài vẫn tính giờ khi bạn rời đi; quay lại bằng <b>Làm tiếp đề đang thi</b> ở trang lý thuyết. Hết giờ thì bài tự nộp.</p>
    ${dialogButtons(`<button id="dlg-cancel">${ICON.back}Ở lại làm bài</button>`, `<button class="primary" id="dlg-leave" data-href="${esc(href)}">${ICON.close}Rời trang</button>`)}`;
}

export function consentBar() {
  return `<section class="consent-bar" aria-labelledby="consent-title"><p id="consent-title"><b>Trang miễn phí nhờ quảng cáo của Google.</b> Bạn chọn:</p>
    <div class="consent-actions"><button data-consent="personalized">Đồng ý quảng cáo phù hợp với tôi</button><button data-consent="standard">Chỉ quảng cáo thông thường</button><button data-consent="none">Không hiện quảng cáo</button></div>
    <p class="muted" style="margin:8px 0 0"><a href="#/privacy">Quyền riêng tư</a></p></section>`;
}

export function privacyView(ctx) {
  return `<h1>Quyền riêng tư</h1><div class="panel stack privacy">
    <p><b>Tiến độ, đáp án, lịch sử thi và điểm sa hình</b> của bạn chỉ nằm trong trình duyệt này (localStorage). Code của trang không gửi chúng đi đâu, trừ câu bạn bấm <b>Hỏi Google</b>.</p>
    <p><b>Ảnh kết quả</b> để chia sẻ được vẽ ngay trong trình duyệt; ảnh chỉ rời máy khi bạn tự chia sẻ hay tải về.</p>
    <p><b>Bản sao lưu</b> cũng vậy: tạo và đọc trong trình duyệt, chỉ rời máy khi bạn tự gửi tệp.</p>
    ${ctx.catalog.news ? '<p><b>Tin tức</b>: trang lấy tin qua máy chủ tin của trang; ảnh nhỏ tải thẳng từ báo gốc nên báo thấy địa chỉ IP của bạn, như khi bạn mở báo.</p>\n    ' : ''}<p><b>Hỏi Google</b>: khi bạn bấm nút này ở một câu sai, câu đó và đáp án bạn chọn được gửi cho Google.</p>
    ${ctx.catalog.feedback ? '<p><b>Báo lỗi câu hỏi</b>: mở Google Form của chủ trang, hạng và số câu nằm trong link nên Google thấy ngay khi mở (không có đáp án bạn chọn). <b>Góp ý</b> mở form trống. Google nhận thêm những gì bạn tự gõ.</p>' : ''}
    <p><b>Quảng cáo</b>: khi bạn đồng ý, Google và đối tác dùng cookie, mã định danh để hiện và đo quảng cáo; quảng cáo phù hợp với bạn (cá nhân hóa) chỉ khi bạn chọn như vậy. Xem và chỉnh ở <a href="https://adssettings.google.com">Cài đặt quảng cáo của Google</a>.</p>
    ${ctx.catalog.donate?.link ? '<p><b>Mời cà phê</b>: trên điện thoại, nút mở trang MoMo của chủ trang; trang không gửi gì kèm.</p>' : ''}
    ${ctx.catalog.ads ? '<p><b>Rút lại đồng ý</b> bất cứ lúc nào: <button id="ads-settings">Cài đặt quảng cáo</button></p>' : ''}
    <p><b>Dữ liệu câu hỏi và hình</b> lấy từ <a href="https://github.com/datnguye/lms-data">lms-data</a>. Liên hệ chủ trang qua <a href="https://github.com/datnguye">GitHub</a>.</p></div>`;
}

export function siteFooter(ctx) {
  const feedback = feedbackLink(ctx, 'feedback', 'Góp ý');
  return `${CREDIT} · <a href="#/privacy">Quyền riêng tư</a>${ctx.catalog.ads ? ' · <button class="linkish" id="ads-settings">Cài đặt quảng cáo</button>' : ''}${feedback && ` · ${feedback}`}`;
}

function feedbackLink(ctx, id, label, moduleId, questionId) {
  const url = feedbackUrl(ctx.catalog.feedback, moduleId, questionId);
  return url ? `<a id="${id}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label}<span class="sr-only"> (mở tab mới)</span></a>` : '';
}

function donateAsk({ qr, link }, touch) {
  const label = `${ICON.coffee}Mời mình ly cà phê`;
  const ask = link && touch
    ? `<a class="btn" id="donate-open" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${label}<span class="sr-only"> (mở tab mới)</span></a>`
    : `<details class="donate"><summary class="btn" id="donate-open">${label}</summary><div class="donate-qr"><img src="${esc(qr)}" loading="lazy" alt="Mã VietQR chuyển tiền cho chủ trang, quét bằng MoMo hoặc app ngân hàng">
      <p class="muted small">Quét mã bằng MoMo hoặc app ngân hàng. Trên điện thoại: tải ảnh mã về, rồi mở app › <b>Quét mã</b> › chọn ảnh vừa tải. Cảm ơn bạn!</p>
      <a class="btn" id="donate-download" href="${esc(qr)}" download="moi-ca-phe.png">${ICON.download}Tải ảnh mã</a></div></details>`;
  return `<div class="donate-ask"><span class="muted">Trang giúp được bạn?</span>${ask}</div>`;
}

export function zoomDialog(src, alt) {
  return `<h2 id="dlg-title" class="sr-only">${esc(alt)}</h2><img class="zoom-img" crossorigin="anonymous" src="${esc(src)}" alt="${esc(alt)}">
    ${dialogButtons('', `<button class="primary" id="dlg-close">${ICON.close}Đóng</button>`)}`;
}

export function clearDialog(count) {
  const learned = 'tiến độ <b>Học từ đầu</b> và các lần luyện câu hay sai';
  return `<h2 id="dlg-title">${count ? 'Xóa lịch sử thi?' : 'Xóa tiến độ học?'}</h2><p>Mất ${count ? `${count} bài thi đã lưu trên trình duyệt này, cùng ${learned}` : `${learned} trên trình duyệt này`}. Không hoàn tác được.</p>
    ${dialogButtons(`<button id="dlg-cancel">${ICON.back}Giữ lại</button>`, `<button class="primary" id="dlg-clear">${ICON.trash}${count ? `Xóa ${count} bài thi` : 'Xóa tiến độ học'}</button>`)}`;
}
