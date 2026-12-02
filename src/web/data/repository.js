import { LoadError } from './load-error.js';

const READ_ERRORS = [LoadError, SyntaxError, TypeError];

/** Fetch the dataset named by config.json: the data base URL and every module's raw files (course.json only for a module with a simulator), or the reason one failed. */
export function createRepository(fetch, configUrl = 'config.json') {
  async function getJson(url) {
    const response = await fetch(url);
    if (!response.ok) throw new LoadError(`${url}: HTTP ${response.status}`);
    return response.json();
  }

  async function loadModule(base, id) {
    try {
      const [module, questions] = await Promise.all([getJson(`${base}${id}/module.json`), getJson(`${base}${id}/questions.json`)]);
      const course = module.simulator ? await getJson(`${base}${id}/${module.simulator.course}`) : null;
      return { id, module, questions, course };
    } catch (error) {
      if (READ_ERRORS.some((type) => error instanceof type)) return { id, error: error.message };
      throw error;
    }
  }

  return {
    async load() {
      const config = await getJson(configUrl);
      const base = config.data.endsWith('/') ? config.data : `${config.data}/`;
      const ids = await getJson(`${base}index.json`);
      return { base, site: config.site ?? null, ads: config.ads ?? null, entries: await Promise.all(ids.map((id) => loadModule(base, id))) };
    },
    imageUrl: (base, moduleId, file) => `${base}${moduleId}/images/${encodeURIComponent(file)}`,
    voiceUrl: (base, moduleId, clip) => `${base}${moduleId}/voice/${encodeURIComponent(clip)}.mp3`,
    isReadError: (error) => READ_ERRORS.some((type) => error instanceof type),
  };
}
