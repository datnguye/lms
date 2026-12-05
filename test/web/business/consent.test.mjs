import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adSlot, adsEnabled, createConsent, isNarrower, showConsentBar } from '../../../src/web/business/consent.js';
import { createStorage } from '../../../src/web/data/storage.js';
import { memoryStorage } from '../../helpers.mjs';

const ADS = { client: 'ca-pub-1', slots: { catalog: '11', module: '22', result: '33', study: '44', sim: '55' } };
const setup = (entries) => createConsent({ storage: createStorage(memoryStorage(entries)), now: () => 42 });

test('nobody has chosen at first, and unreadable records read as not chosen', () => {
  assert.equal(setup().choice(), null);
  assert.equal(setup({ 'lms:consent': '"yes"' }).choice(), null);
  assert.equal(setup({ 'lms:consent': '{"choice":"maybe"}' }).choice(), null);
  assert.equal(setup({ 'lms:consent': 'not json' }).choice(), null);
});

for (const choice of ['personalized', 'standard', 'none']) {
  test(`choose ${choice} is remembered with its time`, () => {
    const consent = setup();
    consent.choose(choice);
    assert.equal(consent.choice(), choice);
    assert.deepEqual(consent.record(), { choice, at: 42 });
  });
}

test('choose refuses an unknown value', () => assert.throws(() => setup().choose('all'), RangeError));

for (const [before, after, narrower] of [
  [null, 'none', false], [null, 'personalized', false], ['personalized', 'standard', true], ['personalized', 'none', true],
  ['standard', 'none', true], ['standard', 'personalized', false], ['none', 'standard', false], ['standard', 'standard', false],
]) {
  test(`isNarrower(${before} → ${after}) is ${narrower}`, () => assert.equal(isNarrower(before, after), narrower));
}

for (const [page, slot] of [['catalog', null], ['module', '22'], ['day', '22'], ['theory', null], ['result', null], ['study', '44'], ['sim', '55'], ['lesson', '55'], ['rehearse', null], ['game', null], ['play', null], ['garage', null], ['exam', null], ['review', null], ['privacy', null], ['empty', null], ['missing', null]]) {
  test(`adSlot(${page})`, () => {
    assert.equal(adSlot(page, ADS, 'standard'), slot);
    assert.equal(adSlot(page, ADS, 'none'), null);
    assert.equal(adSlot(page, ADS, null), null);
    assert.equal(adSlot(page, null, 'personalized'), null);
  });
}

for (const [page, ads, choice, shown] of [
  ['catalog', ADS, null, true], ['privacy', ADS, null, true], ['exam', ADS, null, false], ['review', ADS, null, false], ['rehearse', ADS, null, false], ['game', ADS, null, false], ...['play', 'daily', 'signs', 'ride', 'garage'].map((page) => [page, ADS, null, false]), ['sim', ADS, null, true],
  ['catalog', ADS, 'none', false], ['catalog', null, null, false],
]) {
  test(`showConsentBar(${page}, ${ads ? 'ads' : 'no ads'}, ${choice}) is ${shown}`, () => assert.equal(showConsentBar(page, ads, choice), shown));
}

test('a page whose slot id is not configured gets no ad', () => assert.equal(adSlot('study', { client: 'c', slots: { catalog: '1' } }, 'standard'), null));

for (const [ads, enabled] of [[ADS, true], [{ client: 'c' }, true], [{ client: '' }, false], [{ slots: {} }, false], [null, false], ['yes', false]]) {
  test(`adsEnabled(${JSON.stringify(ads)}) is ${enabled}`, () => assert.equal(adsEnabled(ads), enabled));
}

test('ads without slots or without a client never yield a slot and never throw', () => {
  assert.equal(adSlot('module', { client: 'c' }, 'standard'), null);
  assert.equal(adSlot('module', { slots: { module: '1' } }, 'standard'), null);
});

for (const [page, choice, reopened, shown] of [['catalog', 'standard', true, true], ['exam', 'standard', true, false], ['catalog', 'standard', false, false]]) {
  test(`showConsentBar reopened on ${page} (${choice}, ${reopened}) is ${shown}`, () => assert.equal(showConsentBar(page, ADS, choice, reopened), shown));
}
