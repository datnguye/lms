/** Where the news server may answer from, the RSS feeds it may read, and the keywords an item needs. The CSGT site refuses connections from abroad, so it cannot be a source. */
export default {
  origins: ['https://thibanglai.datnguye.me', 'http://127.0.0.1:4321'],
  keywords: ['bằng lái', 'giấy phép lái xe', 'gplx', 'sát hạch', 'học lái xe', 'thi bằng lái', 'đào tạo lái xe', 'trừ điểm'],
  sources: [
    { id: 'vnexpress', name: 'VnExpress', urls: ['https://vnexpress.net/rss/thoi-su.rss', 'https://vnexpress.net/rss/oto-xe-may.rss'] },
    { id: 'tuoitre', name: 'Tuổi Trẻ', urls: ['https://tuoitre.vn/rss/thoi-su.rss', 'https://tuoitre.vn/rss/xe.rss'] },
    { id: 'thanhnien', name: 'Thanh Niên', urls: ['https://thanhnien.vn/rss/xe.rss'] },
    { id: 'dantri', name: 'Dân trí', urls: ['https://dantri.com.vn/rss/o-to-xe-may.rss'] },
    { id: 'vietnamnet', name: 'VietNamNet', urls: ['https://vietnamnet.vn/thoi-su.rss', 'https://vietnamnet.vn/rss/oto-xe-may.rss'] },
  ],
};
