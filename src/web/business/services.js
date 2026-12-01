import { createRepository } from '../data/repository.js';
import { createStorage } from '../data/storage.js';
import { buildCatalog } from './catalog.js';
import { createConsent } from './consent.js';
import { createProgress } from './progress.js';

/** Wire the business layer to its data sources; the page passes the browser's fetch, localStorage, clock and random. */
export function createServices({ fetch, storage, now, random }) {
  const repository = createRepository(fetch);
  const store = createStorage(storage);
  return {
    progress: createProgress({ storage: store, now, random }),
    consent: createConsent({ storage: store, now }),
    imageUrl: repository.imageUrl,
    async loadCatalog() {
      try {
        const dataset = await repository.load();
        return { base: dataset.base, site: dataset.site, ads: dataset.ads, ...buildCatalog(dataset) };
      } catch (error) {
        if (!repository.isReadError(error)) throw error;
        return { base: '', site: null, ads: null, modules: [], refused: [{ id: 'index.json', problems: [error.message] }] };
      }
    },
  };
}
