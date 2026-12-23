import { useI18n, type LocalePreference } from "../i18n";
import { useTheme, type ThemePreference } from "../theme/theme";
import { useMenuButton } from "./useMenuButton";

/** Language and appearance, each a group of radio items. */
export function SettingsMenu() {
  const { t, preference: language, setPreference: setLanguage } = useI18n();
  const { preference: theme, setPreference: setTheme } = useTheme();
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
        </div>
      )}
    </div>
  );
}
