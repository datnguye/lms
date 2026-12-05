import { createRepository } from '../data/repository.js';
import { createStorage } from '../data/storage.js';
import { makeBackup, mergeBackup, readBackup } from './backup.js';
import { buildCatalog, voiceCatalogue } from './catalog.js';
import { NO_CLASSES } from './classes.js';
import { createConsent } from './consent.js';
import { roadOutline } from './course.js';
import { currentRuleSet } from './exam.js';
import { newsGroups } from './news.js';
import { buildPath, pathIndex, poseAt } from './path.js';
import { createProgress } from './progress.js';
import { lesson, rehearsalQuestions, startRehearsal } from './rehearsal.js';

/** Sa hình for the page: the simulator rule set in use, the gearbox, lessons, rehearsal questions, poses on the sample path, the voice files, the roads. */
function createSim({ repository, progress, random }) {
  const paths = new Map();
  const path = (module) => {
    if (!paths.has(module.id)) paths.set(module.id, buildPath(module.course));
    return paths.get(module.id);
  };
  const rule = (module) => module.simulator.rules.find((r) => r.id === progress.selectedRule(module).id) ?? currentRuleSet(module.simulator.rules, progress.today());
  const rehearsal = (module, no) => rehearsalQuestions(module.course, rule(module), no, progress.gearbox(module));
  return {
    /** The simulator rule set sharing **Luyện theo** with the theory exam, else the one in force. */
    rule,
    gearbox: progress.gearbox,
    lesson: (module, no) => lesson(module.course, rule(module), no, progress.gearbox(module)),
    rehearsal,
    /** A fresh attempt at exercise `no` (0: all), its options in another order than in the attempt `before`. */
    rehearse: (module, no, before) => startRehearsal(rule(module), no, rehearsal(module, no).length, random, before),
    /** The pose index of a position on the module's sample path. */
    at: (module, at) => pathIndex(path(module), at),
    /** `{ x, y, h }` `f` poses along the module's sample path. */
    pose: (module, f) => poseAt(path(module), f),
    /** Every line the examiner reads, with the URL of its recorded file. */
    voice: (base, module) => voiceCatalogue(module.simulator, module.course.car).map((clip) => ({ ...clip, url: repository.voiceUrl(base, module.id, clip.id) })),
    /** Route and branches every `step` metres (default 1) with the extra left lane width, for drawing the course. */
    roads: (module, step = 1) => roadOutline(module.course, step),
  };
}

/** Wire the business layer to its data sources; the page passes the browser's fetch, localStorage, clock and random. */
export function createServices({ fetch, storage, now, random }) {
  const repository = createRepository(fetch);
  const store = createStorage(storage);
  const progress = createProgress({ storage: store, now, random });
  const entries = () => Object.fromEntries(store.keys().map((key) => [key, store.get(key, null)]));
  return {
    progress,
    /** Sao lưu: the progress kept in this browser, as a backup file's content. */
    backup: () => makeBackup(entries(), now()),
    /** Khôi phục: merge a backup file's text into this browser; null when the text is not a backup. */
    restore(text) {
      const incoming = readBackup(text);
      if (!incoming) return null;
      const { data, attempts, drills, games } = mergeBackup(entries(), incoming);
      try {
        for (const [key, value] of Object.entries(data)) store.set(key, value);
      } catch (error) {
        if (error?.name !== 'QuotaExceededError') throw error;
        return 'full';
      }
      return { attempts, drills, games };
    },
    consent: createConsent({ storage: store, now }),
    sim: createSim({ repository, progress, random }),
    imageUrl: repository.imageUrl,
    /** Tin tức from the news server at `url`, grouped for the page; `null` when it cannot be read. */
    async loadNews(url) {
      try {
        return newsGroups(await repository.news(url), now());
      } catch (error) {
        if (!repository.isReadError(error)) throw error;
        return null;
      }
    },
    async loadCatalog() {
      try {
        const dataset = await repository.load();
        return { base: dataset.base, site: dataset.site, ads: dataset.ads, news: dataset.news, feedback: dataset.feedback, donate: dataset.donate, ...buildCatalog(dataset) };
      } catch (error) {
        if (!repository.isReadError(error)) throw error;
        return { base: '', site: null, ads: null, news: null, feedback: null, donate: null, modules: [], classes: NO_CLASSES, refused: [{ id: 'index.json', problems: [error.message] }] };
      }
    },
  };
}
