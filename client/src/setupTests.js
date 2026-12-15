import "@testing-library/jest-dom/vitest";

// Node 25+ defines its own global localStorage (undefined unless started with
// --localstorage-file), which hides jsdom's. Give tests an in-memory one.
if (typeof globalThis.localStorage === "undefined" || globalThis.localStorage === null) {
  const store = new Map();
  const memoryStorage = {
    getItem: (k) => (store.has(String(k)) ? store.get(String(k)) : null),
    setItem: (k, v) => store.set(String(k), String(v)),
    removeItem: (k) => store.delete(String(k)),
    clear: () => store.clear(),
    key: (i) => [...store.keys()][i] ?? null,
    get length() {
      return store.size;
    },
  };
  Object.defineProperty(globalThis, "localStorage", { value: memoryStorage, configurable: true, writable: true });
}
