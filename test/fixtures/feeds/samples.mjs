/** Feeds written in the shapes the configured sources use (made-up text, real formats). */
const rss = (items) => `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Báo mẫu</title>${items.join('')}</channel></rss>`;

export const ENCLOSURE = rss([
  '<item><title>Thi sát hạch bằng lái có ảnh trong enclosure</title><link>https://bao.example/tin-1.html</link><pubDate>Sat, 05 Dec 2026 08:56:55 +0700</pubDate><description><![CDATA[<a href="https://bao.example/tin-1.html"><img src="https://anh.example/khac.jpg" ></a></br>Câu mô tả thứ nhất của tin.]]></description><enclosure type="image/jpeg" length="1200" url="https://anh.example/1.jpg?w=1200&amp;h=0"/></item>',
  '<item><title>Tin xe hơi không liên quan</title><link>https://bao.example/xe.html</link><pubDate>Sat, 05 Dec 2026 07:00:00 +0700</pubDate><description>Một mẫu xe mới.</description></item>',
  '<item><title>Học lái xe từ hôm kia</title><link>https://bao.example/tin-2.html</link><pubDate>Thu, 03 Dec 2026 23:59:00 +0700</pubDate><description>Cũ quá.</description></item>',
]);

export const PLAIN_DATE = rss([
  '<item><title><![CDATA[GPLX: giờ kiểu Mỹ, không múi giờ]]></title><link><![CDATA[https://bao.example/tin-3.htm]]></link><pubDate>12/4/2026 11:28:00 PM</pubDate><description><![CDATA[Đoạn mô tả không có thẻ HTML.]]></description><enclosure url="https://anh.example/3.jpg" length="1" type="image/jpeg" /></item>',
  '<item><title><![CDATA[Học lại bài cũ]]></title><link>https://bao.example/hoc-lai.htm</link><pubDate>12/5/2026 1:00:00 AM</pubDate><description>Không liên quan.</description></item>',
]);

export const ENTITIES = rss([
  '<item><title><![CDATA[V&igrave; sao b&#7857;ng l&aacute;i &amp; &#x111;&#x1EA1;t]]></title><link>https://bao.example/tin-4.htm</link><pubDate>Sat, 05 Dec 26 00:10:00 +0700</pubDate><description><![CDATA[<a href="https://bao.example/tin-4.htm"><img src="https://anh.example/4.jpg" /></a>Mô tả &quot;có ngoặc&quot; và&nbsp;khoảng trắng &unknown;.]]></description></item>',
]);

export const BROKEN = rss([
  '<item><title></title><link>https://bao.example/khong-tieu-de.htm</link><pubDate>Sat, 05 Dec 2026 08:00:00 +0700</pubDate></item>',
  '<item><title>Bằng lái, link lạ</title><link>javascript:alert(1)</link><pubDate>Sat, 05 Dec 2026 08:00:00 +0700</pubDate></item>',
  '<item><title>Bằng lái không có ngày</title><link>https://bao.example/x.htm</link></item>',
  `<item><title>Sát hạch, mô tả rất dài</title><link>https://bao.example/dai.htm</link><pubDate>Fri, 04 Dec 2026 07:00:00 +0700</pubDate><description>${'chữ '.repeat(80)}</description><enclosure url="http://anh.example/khong-an-toan.jpg"/></item>`,
]);

export const ESCAPED = rss([
  '<item><title>Bằng lái, mô tả đã mã hóa</title><link>https://bao.example/tin-5.htm</link><pubDate>Sat, 05 Dec 2026 06:00:00 +0700</pubDate><description>&lt;img src="https://anh.example/5.jpg"&gt;Mô tả sau ảnh &#99999999;.</description></item>',
]);

export const CSGT_LIST = `<html><body><div class="lists-categories">
<div class="lists-categories-item pb-0 row"> <div class="col-md-4 col-12 lists-categories-item-avatar mb-3 mb-lg-1"> <a href="https://csgt.example/tintuc/gian-lan-thi"> <img src="https://media.example/anh%20mau.jpg" alt="Phát hiện gian lận khi thi" class="img-fluid"> </a> </div> <div class="lists-categories-item-info col-md-8 col-12"> <div class="lists-categories-item-info-link"> <h2> <a href="https://csgt.example/tintuc/gian-lan-thi">Phát hiện gian lận khi thi</a> </h2> </div> <div class="lists-categories-item-info-time"> <p class="published-date mb-1"> <i class="material-icons">schedule</i> <i>22/11/2026 11:00 (GMT+7)</i> </p> </div> <div class="lists-categories-item-info-desc"> <p> Hội đồng sát hạch phát hiện một thí sinh mang thiết bị. </p> </div></div></div>
<div class="lists-categories-item pb-0 row"> <div class="col-md-4 col-12 lists-categories-item-avatar mb-3 mb-lg-1"> <a href="https://csgt.example/tintuc/lich-thi"> <img src="https://media.example/2.jpg" alt="Lịch thi" class="img-fluid"> </a> </div> <div class="lists-categories-item-info col-md-8 col-12"> <h2> <a href="https://csgt.example/tintuc/lich-thi">Lịch thi tháng 12</a> </h2> <p class="published-date mb-1"> <i>18/11/2026 08:30 (GMT+7)</i> </p> <div class="lists-categories-item-info-desc"> <p>Lịch thi mẫu.</p> </div></div></div>
<div class="lists-categories-item pb-0 row"> <div class="lists-categories-item-avatar"> <a href="https://csgt.example/tintuc/khong-ngay"> </a> </div> <h2> <a href="https://csgt.example/tintuc/khong-ngay">Tin không có ngày</a> </h2></div>
</div></body></html>`;
