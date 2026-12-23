import { useI18n } from "../i18n";
import type { Notice } from "./useDocument";

/**
 * Toasts for the open document. Both live regions stay mounted, because a
 * region added together with its text is often not announced.
 */
export function Notices({ notice, onDismiss }: { notice: Notice | null; onDismiss(): void }) {
  const { t } = useI18n();
  const show = (kind: Notice["kind"]) =>
    notice?.kind === kind && (
      <div className={`notice notice--${kind}`}>
        <span className="notice__text">{notice.text}</span>
        <button type="button" onClick={onDismiss}>
          {t("app.dismiss")}
        </button>
      </div>
    );
  return (
    <div className="notices">
      <div role="status" aria-live="polite" aria-atomic="true">
        {show("info")}
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="true">
        {show("error")}
      </div>
    </div>
  );
}
