import { useI18n } from "../i18n";
import { useMenuButton } from "./useMenuButton";

export type ExportKind = "markdown" | "pdf" | "png";

/** A menu button that exports the document in one of several formats. */
export function ExportMenu({ disabled, onExport }: { disabled: boolean; onExport(kind: ExportKind): void }) {
  const { t } = useI18n();
  const { open, root, triggerProps, menuProps, closeAndReturn } = useMenuButton();

  const choices: { kind: ExportKind; label: string; hint: string }[] = [
    { kind: "markdown", label: t("app.exportMarkdown"), hint: t("app.exportMarkdownHint") },
    { kind: "pdf", label: t("app.exportPdf"), hint: t("app.exportPdfHint") },
    { kind: "png", label: t("app.exportPng"), hint: t("app.exportPngHint") },
  ];

  const choose = (kind: ExportKind) => {
    closeAndReturn();
    onExport(kind);
  };

  return (
    <div className="menu" ref={root}>
      <button type="button" className="tool" disabled={disabled} {...triggerProps}>
        {t("app.export")}
      </button>
      {open && (
        <ul className="menu__list" aria-label={t("app.export")} {...menuProps}>
          {choices.map((choice) => (
            <li key={choice.kind} role="none">
              <button type="button" role="menuitem" tabIndex={-1} className="menu__item" onClick={() => choose(choice.kind)}>
                {choice.label}
                <span className="menu__hint">{choice.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
