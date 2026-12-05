import { DAILY_QUESTIONS } from '../business/game-daily.js';
import { ICON, esc, fmtDate, fmtNumber } from './format.js';
import { goatSvg } from './views.js';

const FILE = 'thu-thach-hang-ngay.png';
const LOGO = 'assets/brand/goat-licence.svg';
const PIXEL = 12;
const FLAME = ['....1....', '...11....', '...121...', '..1221...', '..12221..', '.1223221.', '.1233321.', '122333221', '122333221', '.1223221.', '..11111..'];
const FIRE = { 1: '#e2572b', 2: '#f2a33a', 3: '#ffe08a' };
const ASH = { 1: '#5a4e47', 2: '#74665d', 3: '#8d7f75' };
const GOOD = 0.8;

/** What the Thử thách hằng ngày picture says: the class, the day, the score, right of the day's 20 and the streak; no question text. */
export function dailySummary(m, daily, streak, site) {
  return { title: `Thử thách hằng ngày · ${m.short}`, date: fmtDate(daily.date), score: daily.score, right: daily.right, streak, site, good: daily.right / DAILY_QUESTIONS >= GOOD };
}

const points = (n) => `${fmtNumber(n)} điểm`;

function flame(g, x, y, lit) {
  const colors = lit ? FIRE : ASH;
  FLAME.forEach((row, r) => [...row].forEach((cell, c) => {
    if (cell === '.') return;
    g.fillStyle = colors[cell];
    g.fillRect(x + c * PIXEL, y + r * PIXEL, PIXEL, PIXEL);
  }));
}

/** A 1080x1080 picture of the day's run, with the configured site address and a pixel flame for the streak. */
function dailyCard(summary, art = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  const write = (text, y, font, color, x = 540) => { g.font = font; g.fillStyle = color; g.fillText(text, x, y); };
  g.fillStyle = '#141110';
  g.fillRect(0, 0, 1080, 1080);
  g.fillStyle = '#1d1917';
  g.fillRect(60, 60, 960, 960);
  g.fillStyle = '#a5342b';
  g.fillRect(60, 60, 960, 14);
  g.textAlign = 'center';
  write(summary.title, 150, '700 44px Montserrat, sans-serif', '#b9aa9a');
  write(summary.date, 200, '600 30px Montserrat, sans-serif', '#b9aa9a');
  if (art.goat) g.drawImage(art.goat, 440, 230, 200, 200);
  write(points(summary.score), 540, '800 96px Montserrat, sans-serif', summary.good ? '#8fc79a' : '#f1e8dc');
  write(`Đúng ${summary.right}/${DAILY_QUESTIONS}`, 610, '700 44px Montserrat, sans-serif', '#f1e8dc');
  g.fillStyle = '#28211e';
  g.fillRect(200, 670, 680, 190);
  flame(g, 240, 699, summary.streak > 0);
  g.textAlign = 'left';
  write(summary.streak > 0 ? `Chuỗi ${summary.streak} ngày` : 'Bắt đầu chuỗi', 755, '800 52px Montserrat, sans-serif', summary.streak > 0 ? '#ffe08a' : '#b9aa9a', 390);
  write(summary.streak > 1 ? 'liên tiếp, chưa bỏ ngày nào' : 'mai chạy tiếp nhé', 815, '600 30px Montserrat, sans-serif', '#b9aa9a', 390);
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

/** Draw the picture and build the share dialog (the same ids as the result share: share-native, share-download, dlg-cancel). */
export async function dailyPicture(summary) {
  await document.fonts?.ready;
  const [goat, logo] = await Promise.all([image(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(goatSvg(summary.good))}`), image(LOGO)]);
  let canvas = dailyCard(summary, { goat, logo });
  let url;
  try { url = canvas.toDataURL('image/png'); } catch (error) {
    if (error.name !== 'SecurityError') throw error;
    canvas = dailyCard(summary);
    url = canvas.toDataURL('image/png');
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const file = blob && new File([blob], FILE, { type: 'image/png' });
  const native = Boolean(file && navigator.canShare?.({ files: [file] }));
  const html = `<h2 id="dlg-title">Chia sẻ thử thách hôm nay</h2><img class="share-img" src="${url}" alt="Ảnh thử thách hằng ngày: ${esc(summary.title)}, ${summary.date}, ${points(summary.score)}, đúng ${summary.right}/${DAILY_QUESTIONS}, chuỗi ${summary.streak} ngày">
    <p class="muted">${native ? 'Chọn Facebook (hoặc ứng dụng khác) trong bảng chia sẻ của máy.' : 'Trình duyệt này không chia sẻ ảnh thẳng được: tải ảnh về rồi đăng như một ảnh bình thường.'} Ảnh không có câu hỏi hay đáp án, bạn bè tự chạy mới biết.</p>
    <div class="row" style="justify-content:flex-end"><button id="dlg-cancel">${ICON.close}Đóng</button><a class="btn" id="share-download" href="${url}" download="${FILE}">${ICON.download}Tải ảnh</a>${native ? `<button class="primary" id="share-native">${ICON.share}Chia sẻ ảnh</button>` : ''}</div>`;
  return { file, html, focusId: native ? 'share-native' : 'share-download' };
}
