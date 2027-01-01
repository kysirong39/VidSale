import { createContext, useContext, useEffect, useState } from "react";

export type AppLanguage = "vi" | "en";

const STORAGE_LANG_KEY = "banhangai_lang_v1";

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  toggleLang: () => void;
  tr: (vi: string, en: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "vi",
  setLang: () => {},
  toggleLang: () => {},
  tr: (vi) => vi,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_LANG_KEY);
      if (stored === "en" || stored === "vi") return stored;
    } catch {
      // ignore storage errors
    }
    return "vi";
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LANG_KEY, lang);
    } catch {
      // ignore
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
      document.title = lang === "vi" ? "VidSale" : "VidSale · AI Video Studio";
    }
  }, [lang]);

  const setLang = (next: AppLanguage) => setLangState(next);
  const toggleLang = () => setLangState((prev) => (prev === "vi" ? "en" : "vi"));
  const tr = (vi: string, en: string) => (lang === "en" ? en : vi);

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, tr }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
