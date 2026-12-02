/** The examiner's voice queue, without audio: lines play one after another, and `Bài thi tiếp theo…` (`next-*`) cuts in. */

const cutsIn = (clip) => clip.id.startsWith('next-');

/**
 * `play(clip, done)` starts one clip and returns a function that stops it; it calls `done` when the clip ends,
 * or at once when the file is missing or fails, so the queue moves on and that line stays text only.
 */
export function createVoiceQueue(play) {
  const queue = [];
  let current = null;
  const playNext = () => {
    if (current || !queue.length) return;
    const token = {};
    current = token;
    token.stop = play(queue.shift(), () => {
      if (current !== token) return;
      current = null;
      playNext();
    });
  };
  const clear = () => {
    queue.length = 0;
    const playing = current;
    current = null;
    playing?.stop();
  };
  return {
    say(clip) {
      if (cutsIn(clip)) clear();
      queue.push(clip);
      playNext();
    },
    clear,
    busy: () => current !== null || queue.length > 0,
  };
}
