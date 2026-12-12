"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import {
  DEFAULT_TENANT_CONFIG,
  TenantConfig,
  TenantLanguage,
  TenantTheme,
} from "@/lib/tenantConfig";

export type Theme = TenantTheme;
export type Language = TenantLanguage;

export const STORE_TRANSLATIONS = DEFAULT_TENANT_CONFIG.translations;

interface StoreContextType {
  tenant: TenantConfig;
  theme: Theme;
  lang: Language;
  isDark: boolean;
  isRTL: boolean;
  toggleTheme: () => void;
  toggleLang: () => void;
  setTheme: (theme: Theme) => void;
  setLang: (lang: Language) => void;
  t: (key: string, defaultText?: string) => string;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

export const StoreProvider: React.FC<{
  children: React.ReactNode;
  initialTenant?: TenantConfig;
}> = ({ children, initialTenant = DEFAULT_TENANT_CONFIG }) => {
  const [tenant] = useState<TenantConfig>(initialTenant);
  const [theme, setThemeState] = useState<Theme>(initialTenant.defaultTheme);
  const [lang, setLangState] = useState<Language>(initialTenant.defaultLanguage);

  const applyThemeClass = (t: Theme) => {
    if (typeof document !== "undefined") {
      const root = document.documentElement;
      if (t === "dark") {
        root.classList.add("dark");
        root.classList.remove("light");
      } else {
        root.classList.remove("dark");
        root.classList.add("light");
      }
    }
  };

  const applyLangDir = (l: Language) => {
    if (typeof document !== "undefined") {
      const root = document.documentElement;
      root.lang = l;
      root.dir = l === "ar" ? "rtl" : "ltr";
    }
  };

  useEffect(() => {
    try {
      const storedTheme = localStorage.getItem(`${tenant.slug}_store_theme`) as Theme;
      if (storedTheme === "light" || storedTheme === "dark") {
        setThemeState(storedTheme);
        applyThemeClass(storedTheme);
      } else {
        applyThemeClass(tenant.defaultTheme);
      }

      const storedLang = localStorage.getItem(`${tenant.slug}_store_lang`) as Language;
      if (storedLang === "ar" || storedLang === "en") {
        setLangState(storedLang);
        applyLangDir(storedLang);
      } else {
        applyLangDir(tenant.defaultLanguage);
      }
    } catch {
      applyThemeClass(tenant.defaultTheme);
      applyLangDir(tenant.defaultLanguage);
    }
  }, [tenant]);

  const setTheme = (next: Theme) => {
    setThemeState(next);
    applyThemeClass(next);
    try {
      localStorage.setItem(`${tenant.slug}_store_theme`, next);
      localStorage.setItem(`${tenant.slug}_admin_theme`, next);
    } catch {}
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  const setLang = (next: Language) => {
    setLangState(next);
    applyLangDir(next);
    try {
      localStorage.setItem(`${tenant.slug}_store_lang`, next);
      localStorage.setItem(`${tenant.slug}_admin_lang`, next);
    } catch {}
  };

  const toggleLang = () => {
    setLang(lang === "en" ? "ar" : "en");
  };

  const t = (key: string, defaultText: string = ""): string => {
    return (
      tenant.translations[lang]?.[key] ||
      tenant.translations.en[key] ||
      defaultText ||
      key
    );
  };

  const isDark = theme === "dark";
  const isRTL = lang === "ar";

  return (
    <StoreContext.Provider
      value={{
        tenant,
        theme,
        lang,
        isDark,
        isRTL,
        toggleTheme,
        toggleLang,
        setTheme,
        setLang,
        t,
      }}
    >
      <div
        dir={isRTL ? "rtl" : "ltr"}
        style={
          {
            "--accent": isDark
              ? tenant.palette.dark.accent
              : tenant.palette.light.accent,
          } as React.CSSProperties
        }
        className="min-h-screen overflow-x-hidden bg-[var(--bg-primary)] text-[var(--ink-primary)] transition-colors duration-200"
      >
        {children}
      </div>
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used within a StoreProvider");
  }
  return ctx;
};
