import { useEffect, useState } from "react";

import { useI18n, type LocalePreference } from "../i18n";
import { useTheme, type ThemePreference } from "../theme/theme";
import { useUpdateService, useUpdateState } from "./updates/useUpdates";
import { useMenuButton } from "./useMenuButton";

/** Language and appearance, each a group of radio items. */
export function SettingsMenu() {
  const { t, preference: language, setPreference: setLanguage } = useI18n();
  const { preference: theme, setPreference: setTheme } = useTheme();
  const updates = useUpdateService();
  const { open, root, triggerProps, menuProps, closeAndReturn } = useMenuButton();

  const languages: { value: LocalePreference; label: string; lang?: string }[] = [
    { value: "system", label: t("settings.languageSystem") },
    // Each language is named in itself, so people can find theirs.
    { value: "es", label: "Español", lang: "es" },
    { value: "en", label: "English", lang: "en" },
  ];
  const themes: { value: ThemePreference; label: string }[] = [
    { value: "system", label: t("settings.themeSystem") },
    { value: "light", label: t("settings.themeLight") },
    { value: "dark", label: t("settings.themeDark") },
  ];

  return (
    <div className="menu" ref={root}>
      <button type="button" className="tool" {...triggerProps}>
        {t("settings.button")}
      </button>
      {open && (
        <div className="menu__list" aria-label={t("settings.button")} {...menuProps}>
          <div role="group" aria-labelledby={`${menuProps.id}-language`}>
            <div className="menu__heading" id={`${menuProps.id}-language`}>
              {t("settings.language")}
            </div>
            {languages.map((option) => (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={language === option.value}
                tabIndex={-1}
                lang={option.lang}
                className="menu__item menu__item--radio"
                onClick={() => {
                  setLanguage(option.value);
                  closeAndReturn();
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div role="separator" className="menu__separator" />
          <div role="group" aria-labelledby={`${menuProps.id}-theme`}>
            <div className="menu__heading" id={`${menuProps.id}-theme`}>
              {t("settings.theme")}
            </div>
            {themes.map((option) => (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={theme === option.value}
                tabIndex={-1}
                className="menu__item menu__item--radio"
                onClick={() => {
                  setTheme(option.value);
                  closeAndReturn();
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
          {updates?.supported && (
            <>
              <div role="separator" className="menu__separator" />
              <UpdatesSection />
            </>
          )}
        </div>
      )}
    </div>
  );
}

const IN_PROGRESS = ["checking", "downloading", "installing"];

/** The update items of the Settings menu: version, check and automatic checks. */
function UpdatesSection() {
  const { t } = useI18n();
  const service = useUpdateService()!;
  const state = useUpdateState(service);
  const [version, setVersion] = useState("");
  useEffect(() => {
    let current = true;
    service
      .currentVersion()
      .then((value) => current && setVersion(value))
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [service]);

  const offered = state.status === "available" || state.status === "manual";
  const label =
    IN_PROGRESS.includes(state.status) ? t(state.status === "checking" ? "updates.checking" : "updates.installing")
    : offered ? t("updates.available", { version: state.version ?? "" })
    : state.status === "upToDate" ? t("updates.upToDate")
    : state.failed === "check" ? t("updates.checkFailed")
    : t("updates.check");

  return (
    <div role="group" aria-label={t("updates.check")}>
      {version && <div className="menu__heading">{t("updates.version", { version })}</div>}
      <button
        type="button"
        role="menuitem"
        tabIndex={-1}
        className="menu__item"
        aria-disabled={IN_PROGRESS.includes(state.status)}
        onClick={() => {
          if (IN_PROGRESS.includes(state.status)) return;
          if (offered) service.openDialog();
          else void service.check({ manual: true });
        }}
      >
        {label}
      </button>
      <button
        type="button"
        role="menuitem"
        tabIndex={-1}
        className="menu__item"
        onClick={() => service.setAutoChecks(!state.autoChecks)}
      >
        {t("updates.automatic")}
        <span className="menu__hint">{state.autoChecks ? t("updates.on") : t("updates.off")}</span>
      </button>
    </div>
  );
}
