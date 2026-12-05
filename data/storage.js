/** JSON values in a Web Storage backend (localStorage in the page); unreadable values read as the fallback. */
export function createStorage(backend) {
  return {
    get(key, fallback) {
      try {
        return JSON.parse(backend.getItem(key)) ?? fallback;
      } catch (error) {
        if (error instanceof SyntaxError) return fallback;
        throw error;
      }
    },
    set(key, value) { backend.setItem(key, JSON.stringify(value)); },
    drop(key) { backend.removeItem(key); },
    keys() { return Array.from({ length: backend.length }, (_, i) => backend.key(i)); },
  };
}
