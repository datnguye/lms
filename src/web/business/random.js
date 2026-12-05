/** Randomness shared by the exam and the games: a Fisher–Yates shuffle over an injected `random`, and a seeded random for draws that must be the same for everyone. */

/** A shuffled copy of `list`, `random` returning [0, 1). */
export function shuffle(list, random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** A seeded random in [0, 1) (mulberry32) from a 32-bit number. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A seeded random in [0, 1) from text: mulberry32 over its 32-bit FNV-1a hash. */
export function seeded(seedString) {
  let h = 0x811c9dc5;
  for (const char of seedString) h = Math.imul(h ^ char.codePointAt(0), 0x01000193);
  return mulberry32(h);
}
