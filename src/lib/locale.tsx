import { waitForServiceWorker } from "./offline";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

const languages = { en: "English", hi: "हिन्दी", bn: "বাংলা", pa: "ਪੰਜਾਬੀ", ta: "தமிழ்" } as const;
type Language = keyof typeof languages;
type Dictionary = Readonly<Record<string, string>>;
type Translate = (phrase: string, values?: Record<string, string | number>) => string;
const empty: Dictionary = {};
const storageKey = "tinydel:language";
const loadDictionary = {
  pa: () => import("../locales/locale-pa"),
  ta: () => import("../locales/locale-ta"),
  hi: () => import("../locales/locale-hi"),
  bn: () => import("../locales/locale-bn"),
};

function storedLanguage(): Language {
  try {
    const value = localStorage.getItem(storageKey);
    if (value && Object.hasOwn(languages, value)) return value as Language;
  } catch { /* Language remains available for this session. */ }
  return "en";
}

function translate(dictionary: Dictionary): Translate {
  return (phrase, values = {}) => {
    const message = Object.hasOwn(dictionary, phrase) ? dictionary[phrase] : phrase;
    return message.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match));
  };
}

const Locale = createContext({
  language: "en" as Language,
  choose: (_value: Language) => {},
  loading: false,
  t: translate(empty),
});

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [language, choose] = useState(storedLanguage);
  const [loaded, setLoaded] = useState<{ language: Language; copy: Dictionary }>();
  const loading = language !== "en" && loaded?.language !== language;

  useEffect(() => {
    const abort = new AbortController();
    try { localStorage.setItem(storageKey, language); } catch { /* Keep the session choice. */ }
    if (language !== "en") {
      const available = import.meta.env.PROD && "serviceWorker" in navigator && !navigator.serviceWorker.controller
        ? waitForServiceWorker(abort.signal) : Promise.resolve();
      void available.then(() => {
        abort.signal.throwIfAborted();
        return loadDictionary[language]();
      }).then(
        ({ default: copy }) => { if (!abort.signal.aborted) setLoaded({ language, copy }); },
        () => { if (!abort.signal.aborted) setLoaded({ language, copy: empty }); },
      );
    }
    return () => abort.abort();
  }, [language]);

  const copy = language !== "en" && loaded?.language === language ? loaded.copy : empty;
  const t = useMemo(() => translate(copy), [copy]);
  useEffect(() => {
    document.documentElement.lang = Object.keys(copy).length ? language : "en";
  }, [copy, language]);
  return <Locale.Provider value={{ language, choose, loading, t }}>{children}</Locale.Provider>;
}

export function useLocale() {
  return useContext(Locale);
}

export function LanguageSelector() {
  const { language, choose, loading, t } = useLocale();
  return <label className="language-picker">
    {t("Language")}
    <select value={language} aria-busy={loading} onChange={(event) => choose(event.target.value as Language)}>
      {Object.entries(languages).map(([id, name]) => <option key={id} value={id} lang={id}>{name}</option>)}
    </select>
  </label>;
}

export function placeMatches(name: string, query: string, t: Translate, aliases: string[] = []) {
  const needle = query.trim().normalize("NFC").toLocaleLowerCase();
  return [name, t(name), ...aliases].some((variant) => variant.normalize("NFC").toLocaleLowerCase().includes(needle));
}
