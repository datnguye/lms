import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createVoiceQueue } from '../../../src/web/business/voice-queue.js';

/** A player that records what started and stopped, and finishes a clip only when told; clips without a url fail at once. */
function fakePlayer() {
  const log = [];
  const pending = new Map();
  const play = (clip, done) => {
    log.push(`play ${clip.id}`);
    if (!clip.url) { done(); return () => log.push(`stop ${clip.id}`); }
    pending.set(clip.id, done);
    return () => log.push(`stop ${clip.id}`);
  };
  return { play, log, finish: (id) => pending.get(id)() };
}

const clip = (id, url = `v/${id}.mp3`) => ({ id, text: id, url });

test('lines play in order, one at a time', () => {
  const player = fakePlayer();
  const queue = createVoiceQueue(player.play);
  assert.equal(queue.busy(), false);
  queue.say(clip('welcome'));
  queue.say(clip('start'));
  assert.deepEqual(player.log, ['play welcome']);
  assert.equal(queue.busy(), true);
  player.finish('welcome');
  assert.deepEqual(player.log, ['play welcome', 'play start']);
  player.finish('start');
  assert.equal(queue.busy(), false);
});

test('next-* cuts in: what plays stops and what waits is dropped', () => {
  const player = fakePlayer();
  const queue = createVoiceQueue(player.play);
  queue.say(clip('welcome'));
  queue.say(clip('start'));
  queue.say(clip('next-2'));
  assert.deepEqual(player.log, ['play welcome', 'stop welcome', 'play next-2']);
  player.finish('welcome');
  assert.deepEqual(player.log, ['play welcome', 'stop welcome', 'play next-2']);
});

test('a missing or failing file is skipped, so that line stays text only and the next one plays', () => {
  const player = fakePlayer();
  const queue = createVoiceQueue(player.play);
  queue.say(clip('welcome'));
  queue.say(clip('start', null));
  queue.say(clip('pass'));
  player.finish('welcome');
  assert.deepEqual(player.log, ['play welcome', 'play start', 'play pass']);
  assert.equal(queue.busy(), true);
});

test('clear stops the line playing and forgets the rest; an empty clear does nothing', () => {
  const player = fakePlayer();
  const queue = createVoiceQueue(player.play);
  queue.clear();
  queue.say(clip('welcome'));
  queue.say(clip('start'));
  queue.clear();
  assert.equal(queue.busy(), false);
  assert.deepEqual(player.log, ['play welcome', 'stop welcome']);
});
