type Kind = "local" | "session";

export function createStore<T extends string>(
  kind: Kind,
  key: string,
  fallback: T,
  valid: (v: string) => v is T,
) {
  const listeners = new Set<() => void>();
  let cache: T | undefined;

  function storage(): Storage | null {
    try {
      return kind === "local" ? window.localStorage : window.sessionStorage;
    } catch {
      return null;
    }
  }

  function get(): T {
    if (cache !== undefined) return cache;
    let raw: string | null = null;
    try {
      raw = storage()?.getItem(key) ?? null;
    } catch {}
    cache = raw !== null && valid(raw) ? raw : fallback;
    return cache;
  }

  return {
    get,
    getServer: () => fallback,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set(value: T) {
      cache = value;
      try {
        storage()?.setItem(key, value);
      } catch {}
      listeners.forEach((l) => l());
    },
  };
}
