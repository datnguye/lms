import assert from 'node:assert/strict';
import { test } from 'node:test';
import { askGoogleUrl, feedbackUrl } from '../../../src/web/business/ask.js';

const QUESTION = { text: 'Đi 50% & rẽ #1 + dừng?', options: ['Được.', 'Không được.'], answer: 2 };
const IMAGE = 'https://data.test/b/images/0 1.webp';
const CASES = [
  ['no picture opens a search', 1, null, 'https://www.google.com/search', {}, 'câu này.', 'Tôi chọn: 1.', 'dựa vào luật'],
  ['a picture opens Lens with it', 1, IMAGE, 'https://lens.google.com/uploadbyurl', { url: IMAGE }, 'câu này (hình kèm theo).', 'Tôi chọn: 1.', 'dựa vào hình và luật'],
  ['a blank answer says so', undefined, null, 'https://www.google.com/search', {}, 'câu này.', 'Tôi bỏ trống.', 'dựa vào luật'],
];

for (const [name, chosen, image, page, params, opening, choice, basis] of CASES) {
  test(`ask Google: ${name}`, () => {
    const url = new URL(askGoogleUrl(QUESTION, chosen, image));
    const { q, ...rest } = Object.fromEntries(url.searchParams);
    assert.equal(url.origin + url.pathname, page);
    assert.deepEqual(rest, params);
    assert.equal(url.hash, '');
    assert.deepEqual(q.split('\n'), [
      `Tôi đang ôn thi lý thuyết bằng lái xe ở Việt Nam và làm sai ${opening}`,
      'Câu hỏi: Đi 50% & rẽ #1 + dừng?',
      '1. Được.',
      '2. Không được.',
      `${choice} Đáp án đúng: 2.`,
      `Giải thích vì sao đáp án đúng là đúng, vì sao các đáp án còn lại sai, ${basis} giao thông đường bộ Việt Nam hiện hành (nêu điều khoản), rồi cho một mẹo dễ nhớ.`,
    ]);
  });
}

const FORM = 'https://docs.google.com/forms/d/e/X/viewform?usp=pp_url&entry.1={module}&entry.2={question}';
const FEEDBACK = [
  ['no form gives no link', null, 'b', 7, null],
  ['a question fills both slots', FORM, 'b', 85, { usp: 'pp_url', 'entry.1': 'b', 'entry.2': '85' }],
  ['the footer leaves both slots empty', FORM, undefined, undefined, { usp: 'pp_url', 'entry.1': '', 'entry.2': '' }],
  ['values are URL-encoded', FORM, 'Hạng & B', '1#2', { usp: 'pp_url', 'entry.1': 'Hạng & B', 'entry.2': '1#2' }],
];

for (const [name, template, moduleId, questionId, params] of FEEDBACK) {
  test(`feedback link: ${name}`, () => {
    const url = feedbackUrl(template, moduleId, questionId);
    assert.deepEqual(url && Object.fromEntries(new URL(url).searchParams), params);
  });
}
