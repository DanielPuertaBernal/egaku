// Update checks: when to look, what to show and how to install. No React and
// no Tauri here; the backend does the platform work, so this runs under test.

export const AUTO_CHECKS_KEY = "egaku.autoUpdates";
export const FIRST_CHECK_DELAY_MS = 5_000;
export const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

export interface DownloadProgress {
  downloaded: number;
  total: number | null;
}

export interface UpdateHandle {
  version: string;
  notes: string;
  install(onProgress: (progress: DownloadProgress) => void): Promise<void>;
}

export interface UpdateBackend {
  /** False in a browser or on a platform that cannot update. */
  supported: boolean;
  /** True where a failed install means the package manager owns the install (.deb, .rpm). */
  manualOnInstallError: boolean;
  currentVersion(): Promise<string>;
  check(): Promise<UpdateHandle | null>;
  relaunch(): Promise<void>;
  openReleases(): Promise<void>;
}

export interface UpdateState {
  status: "idle" | "checking" | "upToDate" | "available" | "downloading" | "installing" | "manual" | "error";
  version: string | null;
  notes: string;
  /** Download progress from 0 to 100, or null while the size is unknown. */
  percent: number | null;
  /** What went wrong when the status is "error". */
  failed: "check" | "install" | null;
  detail: string;
  dialogOpen: boolean;
  autoChecks: boolean;
}

interface Storage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface Options {
  backend: UpdateBackend;
  storage?: Storage;
}

function defaultStorage(): Storage | undefined {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

function describe(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === "string" ? error : "";
}

export function createUpdateService({ backend, storage = defaultStorage() }: Options) {
  const read = () => {
    try {
      return storage?.getItem(AUTO_CHECKS_KEY) !== "off";
    } catch {
      return true;
    }
  };

  let state: UpdateState = {
    status: "idle",
    version: null,
    notes: "",
    percent: null,
    failed: null,
    detail: "",
    dialogOpen: false,
    autoChecks: read(),
  };
  const listeners = new Set<() => void>();
  // Versions the person postponed; kept in memory so the next launch asks again.
  const postponed = new Set<string>();
  let pending: UpdateHandle | null = null;
  let first: ReturnType<typeof setTimeout> | undefined;
  let every: ReturnType<typeof setInterval> | undefined;

  const set = (patch: Partial<UpdateState>) => {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  };

  const busy = () => ["checking", "downloading", "installing"].includes(state.status);

  async function check({ manual }: { manual: boolean }) {
    if (!backend.supported || busy()) return;
    if (!manual && !state.autoChecks) return;
    set({ status: "checking", failed: null, detail: "" });
    try {
      const found = await backend.check();
      pending = found;
      if (!found) {
        set({ status: manual ? "upToDate" : "idle", version: null, notes: "", dialogOpen: false });
        return;
      }
      set({
        status: "available",
        version: found.version,
        notes: found.notes,
        percent: null,
        dialogOpen: manual || !postponed.has(found.version),
      });
    } catch (error) {
      pending = null;
      if (manual) set({ status: "error", failed: "check", detail: describe(error), dialogOpen: false });
      else set({ status: "idle" });
    }
  }

  async function install(confirmDiscard: () => Promise<boolean>) {
    if (state.status !== "available" || !pending) return;
    const update = pending;
    if (!(await confirmDiscard())) return;
    set({ status: "downloading", percent: null });
    try {
      await update.install(({ downloaded, total }) =>
        set({ percent: total ? Math.min(100, Math.round((downloaded / total) * 100)) : null }),
      );
      set({ status: "installing", percent: null });
      await backend.relaunch();
    } catch (error) {
      if (backend.manualOnInstallError) {
        set({ status: "manual", dialogOpen: true });
      } else {
        set({ status: "error", failed: "install", detail: describe(error), dialogOpen: false });
      }
    }
  }

  return {
    supported: backend.supported,
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    currentVersion: () => backend.currentVersion(),
    check,
    install,
    /** "Later": quiet for this version until the next launch. */
    postpone() {
      if (state.version) postponed.add(state.version);
      set({ dialogOpen: false });
    },
    openDialog: () => set({ dialogOpen: true }),
    closeDialog: () => set({ dialogOpen: false }),
    dismissError: () => set({ status: "idle", failed: null, detail: "" }),
    openReleases: () => backend.openReleases(),
    setAutoChecks(on: boolean) {
      try {
        storage?.setItem(AUTO_CHECKS_KEY, on ? "on" : "off");
      } catch {
        // Not persisted; the choice still applies to this session.
      }
      set({ autoChecks: on });
    },
    /** Starts the schedule: once shortly after launch, then every 24 hours. */
    start() {
      if (!backend.supported || first || every) return;
      first = setTimeout(() => void check({ manual: false }), FIRST_CHECK_DELAY_MS);
      every = setInterval(() => void check({ manual: false }), CHECK_INTERVAL_MS);
    },
    stop() {
      clearTimeout(first);
      clearInterval(every);
      first = every = undefined;
    },
  };
}

export type UpdateService = ReturnType<typeof createUpdateService>;
