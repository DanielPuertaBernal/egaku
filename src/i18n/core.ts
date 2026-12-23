// Translation core: locales, message catalogs and lookups. No React here.

export type Locale = "en" | "es";
export type LocalePreference = Locale | "system";
export const LOCALES: readonly Locale[] = ["en", "es"];

export type Params = Record<string, string | number>;
export type Dict = Record<string, string>;

/** One area's messages. Spanish must have exactly the English keys. */
export interface Messages<E extends Dict = Dict> {
  en: E;
  es: { [K in keyof E]: string };
}

export function defineMessages<const E extends Dict>(messages: Messages<E>): Messages<E> {
  return messages;
}

export type Catalog = Record<string, Messages>;

/** Every `namespace.key` of a catalog. */
export type MessageKey<C extends Catalog> = {
  [N in keyof C & string]: `${N}.${keyof C[N]["en"] & string}`;
}[keyof C & string];

export interface Translator<C extends Catalog> {
  (key: MessageKey<C>, params?: Params): string;
  has(key: string): boolean;
  locale: Locale;
}

/** An explicit choice wins; otherwise the first supported system language, else English. */
export function resolveLocale(preference: LocalePreference, languages: readonly string[]): Locale {
  if (preference !== "system") return preference;
  for (const language of languages) {
    const base = language.toLowerCase().split(/[-_]/)[0];
    if ((LOCALES as readonly string[]).includes(base)) return base as Locale;
  }
  return "en";
}

/** Replaces `{name}` placeholders; numbers are formatted for the locale. */
export function interpolate(template: string, params: Params | undefined, locale: Locale): string {
  if (!params) return template;
  const numbers = new Intl.NumberFormat(locale);
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const value = params[name];
    if (value === undefined) return whole;
    return typeof value === "number" ? numbers.format(value) : value;
  });
}

export function createTranslator<C extends Catalog>(catalog: C, locale: Locale): Translator<C> {
  const lookup = (key: string): string | undefined => {
    const dot = key.indexOf(".");
    const area = catalog[key.slice(0, dot)];
    return area?.[locale][key.slice(dot + 1)] ?? area?.en[key.slice(dot + 1)];
  };
  const t = ((key: string, params?: Params) => interpolate(lookup(key) ?? key, params, locale)) as Translator<C>;
  t.has = (key) => lookup(key) !== undefined;
  t.locale = locale;
  return t;
}
