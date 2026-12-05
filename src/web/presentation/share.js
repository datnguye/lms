import { resultReason, score, timeTaken } from '../business/exam.js';
import { ruleById } from '../business/progress.js';
import { ICON, esc, fmtDateTime, mmss } from './format.js';
import { goatLine, goatSvg } from './views.js';

const FILE = 'ket-qua-on-thi-bang-lai.png';
const LOGO = 'assets/brand/goat-licence.svg';

/** What Rủ bạn ôn cùng sends: the class page for Google, which has a link preview, not the app's # route. */
export const classLink = (m, site) => ({ title: 'Ôn thi bằng lái', text: `Ôn thi lý thuyết bằng lái ${m.short.replace(/^Hạng/, 'hạng')} miễn phí: đề thi thử đúng cấu trúc, bộ câu chính thức.`, url: `https://${site}/hang/${m.id}/` });

/** The dialog when the link can be neither shared nor copied: the link to copy by hand (the page selects it). */
export const linkDialog = (url) => `<h2 id="dlg-title">Gửi link cho bạn</h2><p>Chép link này rồi dán vào Zalo hay nhóm lớp:</p><input id="share-url" class="share-url" type="text" readonly value="${esc(url)}" aria-labelledby="dlg-title"><div class="row"><button id="dlg-cancel">${ICON.close}Đóng</button></div>`;

/** What the share picture says about one attempt. */
export function shareSummary(m, exam, site) {
  const rule = ruleById(m, exam.rule);
  const result = score(rule, m.questions, exam);
  return { title: `Lý thuyết · ${m.short}`, passed: result.passed, score: `${result.correct}/${exam.ids.length} câu đúng`, rule: rule.name, reason: resultReason(rule, exam, result), goat: goatLine(result, exam.startedAt), site, when: `${fmtDateTime(exam.startedAt)} · Làm trong ${mmss(timeTaken(rule, exam.startedAt, exam.at))}` };
}

function wrapLines(g, text, width) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (lines.at(-1) && g.measureText(next).width > width) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines;
}

function fitFont(g, text, weight, size, width) {
  let px = size;
  g.font = `${weight} ${px}px Montserrat, sans-serif`;
  while (px > 18 && g.measureText(text).width > width) { px -= 2; g.font = `${weight} ${px}px Montserrat, sans-serif`; }
  return g.font;
}

/** A 1080x1080 picture of the result, with the configured site address printed on it; no questions. */
export function shareCard(summary, art = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const g = canvas.getContext('2d');
  const tone = summary.passed ? '#8fc79a' : '#ff9a6e';
  const write = (text, y, font, color, x = 540) => { g.font = font; g.fillStyle = color; g.fillText(text, x, y); };
  g.fillStyle = '#141110';
  g.fillRect(0, 0, 1080, 1080);
  g.fillStyle = '#1d1917';
  g.fillRect(60, 60, 960, 960);
  g.fillStyle = '#a5342b';
  g.fillRect(60, 60, 960, 14);
  g.textAlign = 'center';
  write(summary.title, 150, fitFont(g, summary.title, 700, 44, 860), '#b9aa9a');
  write(summary.when, 200, '600 28px Montserrat, sans-serif', '#b9aa9a');
  g.strokeStyle = tone;
  g.lineWidth = 14;
  g.beginPath();
  g.arc(540, 320, 80, 0, Math.PI * 2);
  g.stroke();
  write(summary.passed ? '✓' : '✕', 362, '800 110px Montserrat, sans-serif', tone);
  write(summary.passed ? 'ĐẠT' : 'KHÔNG ĐẠT', 490, '800 84px Montserrat, sans-serif', tone);
  write(summary.score, 555, '800 52px Montserrat, sans-serif', '#f1e8dc');
  write(summary.rule, 605, fitFont(g, summary.rule, 600, 32, 860), '#b9aa9a');
  const block = (text, top, width, maxLines, size) => { let px = size; g.font = `600 ${px}px Montserrat, sans-serif`; while (px > 20 && wrapLines(g, text, width).length > maxLines) { px -= 2; g.font = `600 ${px}px Montserrat, sans-serif`; } wrapLines(g, text, width).forEach((line, i) => g.fillText(line, 540, top + i * (px + 10))); };
  g.fillStyle = '#b9aa9a';
  block(summary.reason, 655, 860, 3, 30);
  if (art.goat) g.drawImage(art.goat, 110, 760, 140, 140);
  g.fillStyle = '#28211e';
  g.strokeStyle = '#74665d';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(290, 775);
  g.arcTo(960, 775, 960, 895, 24);
  g.arcTo(960, 895, 270, 895, 24);
  g.arcTo(270, 895, 270, 775, 24);
  g.lineTo(270, 845);
  g.lineTo(254, 830);
  g.lineTo(270, 815);
  g.arcTo(270, 775, 960, 775, 24);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#f1e8dc';
  g.textAlign = 'left';
  let px = 30;
  g.font = `700 ${px}px Montserrat, sans-serif`;
  while (px > 20 && wrapLines(g, summary.goat, 650).length > 3) { px -= 2; g.font = `700 ${px}px Montserrat, sans-serif`; }
  const lines = wrapLines(g, summary.goat, 650);
  lines.forEach((line, i) => g.fillText(line, 295, 835 - ((lines.length - 1) * (px + 8)) / 2 + i * (px + 8) + px / 3));
  if (art.logo) g.drawImage(art.logo, 330, 925, 64, 64);
  write('Ôn thi bằng lái', 960, '800 40px Montserrat, sans-serif', '#e08a7a', 410);
  if (summary.site) write(summary.site, 1000, '700 30px Montserrat, sans-serif', '#f1e8dc', 410);
  return canvas;
}

async function image(src) {
  const img = new Image();
  img.src = src;
  try { await img.decode(); return img; } catch (error) {
    if (error.name !== 'EncodingError') throw error;
    return null;
  }
}

function loadArt(passed) {
  return Promise.all([image(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(goatSvg(passed))}`), image(LOGO)]).then(([goat, logo]) => ({ goat, logo }));
}

/** Draw the picture and build the share dialog: the PNG file to share and the dialog markup. */
export async function sharePicture(summary) {
  await document.fonts?.ready;
  const art = await loadArt(summary.passed);
  let canvas = shareCard(summary, art);
  let url;
  try { url = canvas.toDataURL('image/png'); } catch (error) {
    if (error.name !== 'SecurityError') throw error;
    canvas = shareCard(summary);
    url = canvas.toDataURL('image/png');
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const file = blob && new File([blob], FILE, { type: 'image/png' });
  const native = Boolean(file && navigator.canShare?.({ files: [file] }));
  const html = `<h2 id="dlg-title">Chia sẻ ảnh kết quả</h2><img class="share-img" src="${url}" alt="Ảnh kết quả: ${esc(summary.title)}, ${summary.passed ? 'đạt' : 'không đạt'}, ${esc(summary.score)}">
    <p class="muted">${native ? 'Chọn Facebook (hoặc ứng dụng khác) trong bảng chia sẻ của máy.' : 'Trình duyệt này không chia sẻ ảnh thẳng được: tải ảnh về rồi đăng lên Facebook như một ảnh bình thường.'}${summary.site ? ' Ảnh ghi địa chỉ trang, không có câu hỏi hay đáp án.' : ' Ảnh không có câu hỏi hay đáp án.'}</p>
    <div class="row" style="justify-content:flex-end"><button id="dlg-cancel">${ICON.close}Đóng</button><a class="btn" id="share-download" href="${url}" download="${FILE}">${ICON.download}Tải ảnh</a>${native ? `<button class="primary" id="share-native">${ICON.share}Chia sẻ ảnh</button>` : ''}</div>`;
  return { file, html, focusId: native ? 'share-native' : 'share-download' };
}
