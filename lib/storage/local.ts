/**
 * The only module that touches localStorage. Everything the browser stores goes through a
 * `Store<T>`: it validates what it reads, falls back to defaults when data is missing or
 * corrupted, and keeps working in memory when storage is blocked or full.
 *
 * Swap `createLocalStore` for an API-backed implementation of `Store<T>` to move to a database.
 */

/** What a persistence backend must offer. */
export interface Store<T> {
  load(): T;
  save(value: T): void;
  reset(): void;
}

export type StorageStatus = "ok" | "unavailable" | "full";

/** The subset of the Web Storage API a store needs; tests pass an in-memory one. */
export type Backend = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

export function memoryBackend(): Backend {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, String(v)),
    removeItem: (k) => void data.delete(k),
  };
}

let cachedBackend: { backend: Backend; available: boolean } | null = null;

/** localStorage if it works (it throws in some private modes and when cookies are blocked), else memory. */
function browserBackend() {
  if (cachedBackend) return cachedBackend;
  try {
    const ls = globalThis.localStorage;
    const probe = "ddia:probe";
    ls.setItem(probe, "1");
    ls.removeItem(probe);
    cachedBackend = { backend: ls, available: true };
  } catch {
    cachedBackend = { backend: memoryBackend(), available: false };
  }
  return cachedBackend;
}

export type LocalStoreOptions<T> = {
  key: string;
  defaults: () => T;
  /** Turn parsed JSON into a valid T, repairing or migrating as needed. Must not throw on bad input. */
  read: (raw: unknown) => T;
  backend?: Backend;
};

export type LocalStore<T> = Store<T> & {
  key: string;
  status(): StorageStatus;
  /** Call `listener` when another tab changes this key. Returns an unsubscribe function. */
  onExternalChange(listener: () => void): () => void;
  /** The raw stored string, for export. */
  raw(): string | null;
};

export function createLocalStore<T>({ key, defaults, read, backend }: LocalStoreOptions<T>): LocalStore<T> {
  let status: StorageStatus | null = backend ? "ok" : null;
  const target = () => {
    if (backend) return backend;
    const b = browserBackend();
    if (status === null) status = b.available ? "ok" : "unavailable";
    return b.backend;
  };

  return {
    key,
    status: () => (target(), status ?? "ok"),
    raw() {
      try {
        return target().getItem(key);
      } catch {
        return null;
      }
    },
    load() {
      let text: string | null = null;
      try {
        text = target().getItem(key);
      } catch {
        return defaults();
      }
      if (text === null) return defaults();
      try {
        return read(JSON.parse(text));
      } catch {
        // Unreadable JSON: keep a copy so nothing is silently lost, then start fresh.
        try {
          target().setItem(`${key}:corrupt`, text);
        } catch {
          /* ignore */
        }
        return defaults();
      }
    },
    save(value) {
      try {
        target().setItem(key, JSON.stringify(value));
        if (status === "full") status = "ok";
      } catch {
        // Quota exceeded or storage revoked: the caller keeps its in-memory copy.
        status = status === "unavailable" ? "unavailable" : "full";
      }
    },
    reset() {
      try {
        target().removeItem(key);
      } catch {
        /* ignore */
      }
    },
    onExternalChange(listener) {
      if (typeof window === "undefined") return () => {};
      const onStorage = (e: StorageEvent) => {
        if (e.key === key || e.key === null) listener();
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    },
  };
}

/* ── Small preferences ─────────────────────────────────────── */

export const THEME_KEY = "ddia-theme";

export function saveTheme(theme: "dark" | "light") {
  try {
    browserBackend().backend.setItem(THEME_KEY, theme);
  } catch {
    /* ignore */
  }
}
