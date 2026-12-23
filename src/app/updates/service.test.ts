import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createUpdateService, type UpdateBackend, type UpdateHandle } from "./service";

const DAY = 24 * 60 * 60 * 1000;

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

function handle(version = "0.4.0", install: UpdateHandle["install"] = async () => undefined): UpdateHandle {
  return { version, notes: "Faster saves", install };
}

function backendWith(overrides: Partial<UpdateBackend> = {}) {
  const backend: UpdateBackend = {
    supported: true,
    manualOnInstallError: false,
    currentVersion: vi.fn(async () => "0.3.0"),
    check: vi.fn(async () => null),
    relaunch: vi.fn(async () => undefined),
    openReleases: vi.fn(async () => undefined),
    ...overrides,
  };
  return backend;
}

const confirmed = async () => true;

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("update checks", () => {
  it("checks a few seconds after launch and then every 24 hours", async () => {
    const backend = backendWith();
    const service = createUpdateService({ backend, storage: memoryStorage() });
    service.start();
    expect(backend.check).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(backend.check).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(DAY);
    expect(backend.check).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(DAY);
    expect(backend.check).toHaveBeenCalledTimes(3);
    service.stop();
    await vi.advanceTimersByTimeAsync(DAY);
    expect(backend.check).toHaveBeenCalledTimes(3);
  });

  it("does not check automatically when the person turned it off, but still checks on demand", async () => {
    const backend = backendWith();
    const service = createUpdateService({ backend, storage: memoryStorage({ "egaku.autoUpdates": "off" }) });
    expect(service.getState().autoChecks).toBe(false);
    service.start();
    await vi.advanceTimersByTimeAsync(DAY + 10_000);
    expect(backend.check).not.toHaveBeenCalled();
    await service.check({ manual: true });
    expect(backend.check).toHaveBeenCalledTimes(1);
  });

  it("remembers the automatic checks choice and defaults to on", () => {
    const storage = memoryStorage();
    const service = createUpdateService({ backend: backendWith(), storage });
    expect(service.getState().autoChecks).toBe(true);
    service.setAutoChecks(false);
    expect(storage.getItem("egaku.autoUpdates")).toBe("off");
    expect(service.getState().autoChecks).toBe(false);
    expect(createUpdateService({ backend: backendWith(), storage }).getState().autoChecks).toBe(false);
  });

  it("does nothing outside Tauri or where updating is unsupported", async () => {
    const backend = backendWith({ supported: false });
    const service = createUpdateService({ backend, storage: memoryStorage() });
    service.start();
    await vi.advanceTimersByTimeAsync(DAY * 2);
    await service.check({ manual: true });
    expect(backend.check).not.toHaveBeenCalled();
    expect(service.getState().status).toBe("idle");
    expect(service.supported).toBe(false);
  });
});

describe("finding an update", () => {
  it("opens the dialog with the version and notes", async () => {
    const service = createUpdateService({
      backend: backendWith({ check: async () => handle() }),
      storage: memoryStorage(),
    });
    await service.check({ manual: false });
    expect(service.getState()).toMatchObject({
      status: "available",
      version: "0.4.0",
      notes: "Faster saves",
      dialogOpen: true,
    });
  });

  it("reports up to date after a manual check, and stays quiet after an automatic one", async () => {
    const service = createUpdateService({ backend: backendWith(), storage: memoryStorage() });
    await service.check({ manual: false });
    expect(service.getState().status).toBe("idle");
    await service.check({ manual: true });
    expect(service.getState().status).toBe("upToDate");
  });

  it("shows a failure only for a manual check", async () => {
    const service = createUpdateService({
      backend: backendWith({ check: async () => Promise.reject(new Error("offline")) }),
      storage: memoryStorage(),
    });
    await service.check({ manual: false });
    expect(service.getState().status).toBe("idle");
    await service.check({ manual: true });
    expect(service.getState()).toMatchObject({ status: "error", failed: "check" });
  });

  it("goes through checking while it waits", async () => {
    let finish!: (value: UpdateHandle | null) => void;
    const service = createUpdateService({
      backend: backendWith({ check: () => new Promise((resolve) => (finish = resolve)) }),
      storage: memoryStorage(),
    });
    const pending = service.check({ manual: true });
    expect(service.getState().status).toBe("checking");
    finish(null);
    await pending;
    expect(service.getState().status).toBe("upToDate");
  });
});

describe("postponing", () => {
  it("keeps a postponed version quiet until the next launch, but not other versions", async () => {
    const check = vi.fn(async () => handle("0.4.0"));
    const backend = backendWith({ check });
    const storage = memoryStorage();
    const service = createUpdateService({ backend, storage });
    await service.check({ manual: false });
    service.postpone();
    expect(service.getState()).toMatchObject({ status: "available", dialogOpen: false });

    await service.check({ manual: false });
    expect(service.getState()).toMatchObject({ status: "available", version: "0.4.0", dialogOpen: false });

    check.mockResolvedValue(handle("0.4.1"));
    await service.check({ manual: false });
    expect(service.getState()).toMatchObject({ version: "0.4.1", dialogOpen: true });

    // A new launch forgets the postponement.
    const relaunched = createUpdateService({ backend: backendWith({ check: async () => handle("0.4.0") }), storage });
    await relaunched.check({ manual: false });
    expect(relaunched.getState().dialogOpen).toBe(true);
  });

  it("reopens the dialog on a manual check or on request", async () => {
    const service = createUpdateService({
      backend: backendWith({ check: async () => handle() }),
      storage: memoryStorage(),
    });
    await service.check({ manual: false });
    service.postpone();
    service.openDialog();
    expect(service.getState().dialogOpen).toBe(true);
    service.postpone();
    await service.check({ manual: true });
    expect(service.getState().dialogOpen).toBe(true);
  });
});

describe("installing", () => {
  it("downloads with progress, installs and relaunches", async () => {
    const seen: (number | null)[] = [];
    let service!: ReturnType<typeof createUpdateService>;
    const install: UpdateHandle["install"] = async (onProgress) => {
      onProgress({ downloaded: 0, total: 200 });
      seen.push((service.getState() as { percent: number | null }).percent);
      onProgress({ downloaded: 100, total: 200 });
      seen.push((service.getState() as { percent: number | null }).percent);
    };
    const backend = backendWith({ check: async () => handle("0.4.0", install) });
    service = createUpdateService({ backend, storage: memoryStorage() });
    await service.check({ manual: false });
    await service.install(confirmed);
    expect(seen).toEqual([0, 50]);
    expect(backend.relaunch).toHaveBeenCalledTimes(1);
    expect(service.getState().status).toBe("installing");
  });

  it("asks about unsaved changes first and keeps everything when the person says no", async () => {
    const install = vi.fn(async () => undefined);
    const backend = backendWith({ check: async () => handle("0.4.0", install) });
    const service = createUpdateService({ backend, storage: memoryStorage() });
    await service.check({ manual: false });
    const refuse = vi.fn(async () => false);
    await service.install(refuse);
    expect(refuse).toHaveBeenCalledTimes(1);
    expect(install).not.toHaveBeenCalled();
    expect(backend.relaunch).not.toHaveBeenCalled();
    expect(service.getState()).toMatchObject({ status: "available", dialogOpen: true });
  });

  it("shows a quiet error when the install fails and does not relaunch", async () => {
    const backend = backendWith({
      check: async () => handle("0.4.0", async () => Promise.reject(new Error("disk full"))),
    });
    const service = createUpdateService({ backend, storage: memoryStorage() });
    await service.check({ manual: false });
    await service.install(confirmed);
    expect(backend.relaunch).not.toHaveBeenCalled();
    expect(service.getState()).toMatchObject({ status: "error", failed: "install", detail: "disk full" });
    expect(service.getState().dialogOpen).toBe(false);
  });

  it("points .deb and .rpm installs to the releases page instead of failing", async () => {
    const backend = backendWith({
      manualOnInstallError: true,
      check: async () => handle("0.4.0", async () => Promise.reject(new Error("not an AppImage"))),
    });
    const service = createUpdateService({ backend, storage: memoryStorage() });
    await service.check({ manual: false });
    await service.install(confirmed);
    expect(service.getState()).toMatchObject({ status: "manual", version: "0.4.0", dialogOpen: true });
    await service.openReleases();
    expect(backend.openReleases).toHaveBeenCalledTimes(1);
  });
});
