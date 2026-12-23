import { useI18n } from "../../i18n";
import { useUpdateService, useUpdateState } from "./useUpdates";
import "./updates.css";

/** A quiet notice when installing an update fails; it never blocks the editor. */
export function UpdateNotice() {
  const { t } = useI18n();
  const service = useUpdateService();
  const state = useUpdateState(service);
  const text =
    state.status === "error" && state.failed === "install"
      ? t("updates.installFailed", { detail: state.detail })
      : "";
  return (
    <div className="update-notice" role="status" aria-live="polite" aria-atomic="true">
      {text && (
        <>
          <span>{text}</span>
          <button type="button" onClick={() => service?.dismissError()}>
            {t("app.dismiss")}
          </button>
        </>
      )}
    </div>
  );
}
