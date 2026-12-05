/** The learner's ad choice and where ads may appear; no ad is requested before a choice (decision 0011). */

export const CHOICES = ['personalized', 'standard', 'none'];
const KEY = 'lms:consent';
/** Only pages whose main content is the site's own text (exam guides, question bank, course, lessons, exam day), by the config slot each uses; AdSense refuses ads on navigation or score screens. */
const SLOT_OF = { module: 'module', day: 'module', study: 'study', sim: 'sim', lesson: 'sim' };
const FOCUS_PAGES = ['exam', 'review', 'rehearse', 'play', 'game', 'daily', 'signs', 'ride', 'garage'];

export function createConsent({ storage, now }) {
  const record = () => {
    const saved = storage.get(KEY, null);
    return saved && CHOICES.includes(saved.choice) ? saved : null;
  };
  return {
    record,
    choice: () => record()?.choice ?? null,
    choose(choice) {
      if (!CHOICES.includes(choice)) throw new RangeError(`unknown ad choice: ${choice}`);
      storage.set(KEY, { choice, at: now() });
    },
  };
}

/** Moving to a narrower choice cannot unload a script that already ran, so the page must reload. */
export function isNarrower(before, after) {
  return before !== null && CHOICES.indexOf(after) > CHOICES.indexOf(before);
}

/** Ads are on only with a publisher id; anything else in config.json turns them off rather than breaking the page. */
export const adsEnabled = (ads) => typeof ads?.client === 'string' && ads.client.length > 0;

/** The AdSense slot id for a page, or null where ads are off, not chosen, refused or never allowed. */
export function adSlot(page, ads, choice) {
  if (!adsEnabled(ads) || !choice || choice === 'none' || !SLOT_OF[page]) return null;
  return ads.slots?.[SLOT_OF[page]] ?? null;
}

/** The bar shows until a choice is made, or when the learner reopens it, never on focus pages. */
export function showConsentBar(page, ads, choice, reopened = false) {
  return adsEnabled(ads) && (!choice || reopened) && !FOCUS_PAGES.includes(page);
}
