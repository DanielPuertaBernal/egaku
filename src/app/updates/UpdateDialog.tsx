import { useEffect, useRef } from "react";

import { useI18n } from "../../i18n";
import { useUpdateService, useUpdateState } from "./useUpdates";
import "./updates.css";

/** Names the new version and its notes, and asks to install or postpone. */
export function UpdateDialog({ confirmDiscard }: { confirmDiscard(): Promise<boolean> }) {
  const { t } = useI18n();
  const service = useUpdateService();
  const state = useUpdateState(service);
  const primary = useRef<HTMLButtonElement>(null);
  const visible =
    !!service && state.dialogOpen && ["available", "downloading", "installing", "manual"].includes(state.status);
  const working = state.status === "downloading" || state.status === "installing";

  useEffect(() => {
    if (visible) primary.current?.focus();
  }, [visible]);

  if (!service || !visible) return null;
  const version = state.version ?? "";
  const manual = state.status === "manual";
  const dismiss = () => (manual ? service.closeDialog() : service.postpone());

  return (
    <div className="update-backdrop">
      <div
        className="update-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-title"
        onKeyDown={(event) => {
          if (event.key === "Escape" && !working) dismiss();
        }}
      >
        <h2 id="update-title">{manual ? t("updates.manualTitle") : t("updates.dialogTitle")}</h2>
        <p>{manual ? t("updates.manualBody", { version }) : t("updates.dialogBody", { version })}</p>
        {!manual && state.notes && (
          <>
            <h3>{t("updates.notes")}</h3>
            <pre className="update-dialog__notes">{state.notes}</pre>
          </>
        )}
        {state.status === "downloading" && (
          <p role="status">
            {state.percent === null
              ? t("updates.downloadingUnknown")
              : t("updates.downloading", { percent: state.percent })}
          </p>
        )}
        {state.status === "installing" && <p role="status">{t("updates.installing")}</p>}
        <div className="update-dialog__actions">
          {manual ? (
            <>
              <button type="button" onClick={dismiss}>
                {t("updates.close")}
              </button>
              <button type="button" ref={primary} className="update-dialog__primary" onClick={() => void service.openReleases()}>
                {t("updates.openReleases")}
              </button>
            </>
          ) : (
            <>
              <button type="button" disabled={working} onClick={dismiss}>
                {t("updates.later")}
              </button>
              <button
                type="button"
                ref={primary}
                className="update-dialog__primary"
                disabled={working}
                onClick={() => void service.install(confirmDiscard)}
              >
                {t("updates.install")}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
