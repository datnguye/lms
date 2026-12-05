/** Where the news server may answer from and what it may read: kind `rss` or `csgt-list` (the CSGT section page); `filter: true` keeps only items with a keyword. */
export default {
  origins: ['https://thibanglai.datnguye.me', 'http://127.0.0.1:4321'],
  keywords: ['bằng lái', 'giấy phép lái xe', 'gplx', 'sát hạch', 'học lái xe', 'thi bằng lái', 'đào tạo lái xe', 'trừ điểm'],
  sources: [
    { id: 'csgt-gplx', name: 'Cục CSGT', kind: 'csgt-list', urls: ['https://csgt.bocongan.gov.vn/tintuc/dao-tao-sat-hach-cap-gplx'], filter: false },
    { id: 'vnexpress', name: 'VnExpress', kind: 'rss', urls: ['https://vnexpress.net/rss/thoi-su.rss', 'https://vnexpress.net/rss/oto-xe-may.rss'], filter: true },
    { id: 'tuoitre', name: 'Tuổi Trẻ', kind: 'rss', urls: ['https://tuoitre.vn/rss/thoi-su.rss', 'https://tuoitre.vn/rss/xe.rss'], filter: true },
    { id: 'thanhnien', name: 'Thanh Niên', kind: 'rss', urls: ['https://thanhnien.vn/rss/xe.rss'], filter: true },
    { id: 'dantri', name: 'Dân trí', kind: 'rss', urls: ['https://dantri.com.vn/rss/o-to-xe-may.rss'], filter: true },
    { id: 'vietnamnet', name: 'VietNamNet', kind: 'rss', urls: ['https://vietnamnet.vn/rss/thoi-su.rss', 'https://vietnamnet.vn/rss/oto-xe-may.rss'], filter: true },
  ],
};
