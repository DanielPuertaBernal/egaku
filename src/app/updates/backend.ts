import type { UpdateBackend, UpdateHandle } from "./service";

export const RELEASES_URL = "https://github.com/DanielPuertaBernal/egaku/releases/latest";

export const inTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const onLinux = () => typeof navigator !== "undefined" && /Linux/i.test(navigator.userAgent) && !/Android/i.test(navigator.userAgent);

/**
 * The real backend. The plugins load on first use, so a browser preview and
 * the tests never touch them.
 */
export function createTauriBackend(): UpdateBackend {
  return {
    supported: inTauri(),
    // Only the AppImage replaces itself; .deb and .rpm belong to the package manager.
    manualOnInstallError: onLinux(),
    async currentVersion() {
      const { getVersion } = await import("@tauri-apps/api/app");
      return getVersion();
    },
    async check() {
      const { check } = await import("@tauri-apps/plugin-updater");
      const update = await check();
      if (!update) return null;
      const handle: UpdateHandle = {
        version: update.version,
        notes: update.body ?? "",
        async install(onProgress) {
          let downloaded = 0;
          let total: number | null = null;
          await update.downloadAndInstall((event) => {
            if (event.event === "Started") total = event.data.contentLength ?? null;
            if (event.event === "Progress") downloaded += event.data.chunkLength;
            onProgress({ downloaded, total });
          });
        },
      };
      return handle;
    },
    async relaunch() {
      const { relaunch } = await import("@tauri-apps/plugin-process");
      await relaunch();
    },
    async openReleases() {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(RELEASES_URL);
    },
  };
}
