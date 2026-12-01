import { createRepository } from '../data/repository.js';
import { createStorage } from '../data/storage.js';
import { buildCatalog } from './catalog.js';
import { createProgress } from './progress.js';

/** Wire the business layer to its data sources; the page passes the browser's fetch, localStorage, clock and random. */
export function createServices({ fetch, storage, now, random }) {
  const repository = createRepository(fetch);
  return {
    progress: createProgress({ storage: createStorage(storage), now, random }),
    imageUrl: repository.imageUrl,
    async loadCatalog() {
      try {
        const dataset = await repository.load();
        return { base: dataset.base, ...buildCatalog(dataset) };
      } catch (error) {
        if (!repository.isReadError(error)) throw error;
        return { base: '', modules: [], refused: [{ id: 'index.json', problems: [error.message] }] };
      }
    },
  };
}
