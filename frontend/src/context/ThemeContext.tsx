'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

interface ThemeContextValue {
  isDarkMode: boolean;
  setIsDarkMode: (value: boolean | ((previous: boolean) => boolean)) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [isDarkMode, setIsDarkModeState] = useState(false);

  useEffect(() => {
    setIsDarkModeState(window.localStorage.getItem("finguard-theme") === "dark");
  }, []);

  const setIsDarkMode = (value: boolean | ((previous: boolean) => boolean)) => {
    setIsDarkModeState(previous => {
      const nextValue = typeof value === "function" ? value(previous) : value;
      window.localStorage.setItem("finguard-theme", nextValue ? "dark" : "light");
      return nextValue;
    });
  };

  return <ThemeContext.Provider value={{ isDarkMode, setIsDarkMode }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider");
  return context;
}
