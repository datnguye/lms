import { LoadError } from './load-error.js';

const READ_ERRORS = [LoadError, SyntaxError, TypeError];

/** Fetch the dataset named by config.json: the data base URL, the licence classes and every module's raw files (questions.json from the `bank` module when it names one; course.json only for a module with a simulator), or the reason one failed. */
export function createRepository(fetch, configUrl = 'config.json') {
  async function getJson(url) {
    const response = await fetch(url);
    if (!response.ok) throw new LoadError(`${url}: HTTP ${response.status}`);
    return response.json();
  }

  /** What `load` gives, or `{ error }` when the data cannot be read. */
  async function readable(load) {
    try {
      return await load();
    } catch (error) {
      if (READ_ERRORS.some((type) => error instanceof type)) return { error: error.message };
      throw error;
    }
  }

  async function loadModule(base, id, banks) {
    const module = await getJson(`${base}${id}/module.json`);
    const url = `${base}${module.bank ?? id}/questions.json`;
    if (!banks.has(url)) banks.set(url, getJson(url));
    const questions = await banks.get(url);
    const course = module.simulator ? await getJson(`${base}${id}/${module.simulator.course}`) : null;
    return { module, questions, course };
  }

  return {
    async load() {
      const config = await getJson(configUrl);
      const base = config.data.endsWith('/') ? config.data : `${config.data}/`;
      const ids = await getJson(`${base}index.json`);
      const banks = new Map();
      const [classes, ...entries] = await Promise.all([readable(() => getJson(`${base}classes.json`)), ...ids.map((id) => readable(() => loadModule(base, id, banks)))]);
      return { base, site: config.site ?? null, ads: config.ads ?? null, news: config.news ?? null, feedback: config.feedback ?? null, donate: config.donate ?? null, classes, entries: entries.map((entry, i) => ({ id: ids[i], ...entry })) };
    },
    /** What the news server sends; it reads the sources, the page only reads it. */
    news: (url) => getJson(url),
    imageUrl: (base, moduleId, file) => `${base}${moduleId}/images/${encodeURIComponent(file)}`,
    voiceUrl: (base, moduleId, clip) => `${base}${moduleId}/voice/${encodeURIComponent(clip)}.mp3`,
    isReadError: (error) => READ_ERRORS.some((type) => error instanceof type),
  };
}
