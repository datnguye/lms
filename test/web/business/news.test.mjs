import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newsGroups } from '../../../src/web/business/news.js';

const NOW = Date.parse('2026-12-05T10:00:00+07:00');
const item = (source, at, patch = {}) => ({ source, title: `Tin ${source} ${at}`, link: 'https://bao.example/x', image: null, summary: '', published: Date.parse(at), ...patch });
const SOURCES = [{ id: 'csgt-gplx', name: 'Cục CSGT', ok: true }, { id: 'csgt', name: 'Cục CSGT', ok: true }, { id: 'vne', name: 'VnExpress', ok: true }, { id: 'tt', name: 'Tuổi Trẻ', ok: false }];

test('items fall into today and yesterday in Vietnam time, with one chip per source name that has news', () => {
  const view = newsGroups({ sources: SOURCES, latest: false, items: [item('vne', '2026-12-05T08:56:00+07:00'), item('csgt', '2026-12-04T23:30:00+07:00'), item('csgt-gplx', '2026-12-04T09:00:00+07:00')] }, NOW);
  assert.deepEqual(view.groups.map((g) => [g.title, g.items.map((i) => i.time)]), [['Hôm nay', ['08:56']], ['Hôm qua', ['23:30', '09:00']]]);
  assert.deepEqual(view.names, ['Cục CSGT', 'VnExpress'], 'in the order the server lists its sources');
  assert.equal(view.groups[1].items[0].name, 'Cục CSGT');
});

test('the latest three when the server found none for two days, with their date', () => {
  const view = newsGroups({ sources: SOURCES, latest: true, items: [item('csgt-gplx', '2026-11-22T11:00:00+07:00')] }, NOW);
  assert.deepEqual(view.groups.map((g) => [g.title, g.latest, g.items[0].time]), [['Tin mới nhất', true, '22/11/2026 11:00']]);
});

test('anything malformed from the server is dropped rather than shown', () => {
  const bad = [item('vne', 'x'), item('vne', '2026-12-05T08:00:00+07:00', { link: 'javascript:alert(1)' }), item('vne', '2026-12-05T08:00:00+07:00', { title: '' }), item('vne', '2026-12-05T08:00:00+07:00', { image: 'http://x' }), item('ghost', '2026-12-05T08:00:00+07:00'), null, item('vne', '2026-12-05T08:00:00+07:00', { image: 'https://anh.example/1.jpg' })];
  const view = newsGroups({ sources: SOURCES, latest: false, items: bad }, NOW);
  assert.deepEqual(view.groups.flatMap((g) => g.items).map((i) => [i.image]), [['https://anh.example/1.jpg']]);
  assert.deepEqual(newsGroups({}, NOW), { names: [], groups: [] });
  assert.equal(newsGroups({ sources: [{ id: 'a', name: 'A', ok: false }], items: [] }, NOW), null, 'every source down is an error, not an empty day');
});
