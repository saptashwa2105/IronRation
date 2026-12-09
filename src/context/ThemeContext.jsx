import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { fetchUserPreference, getUserScopeKey, syncUserPreference } from '../lib/supabase';

export const THEME_STORAGE_KEY = 'ironration_theme';
export const DEFAULT_THEME = 'dark';

export function resolveInitialTheme() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        return saved;
      }
    }
  } catch {
    // Storage may be unavailable in restricted contexts; fall back to default.
  }
  return DEFAULT_THEME;
}

export function applyThemeToDocument(theme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const normalized = theme === 'light' ? 'light' : 'dark';
  root.dataset.theme = normalized;
  root.classList.toggle('dark', normalized === 'dark');
  root.style.colorScheme = normalized;
}

const ThemeContext = createContext({
  theme: DEFAULT_THEME,
  isDark: true,
  isLight: false,
  setTheme: () => {},
  toggleTheme: () => {},
  syncThemeForUser: async () => {},
});

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(resolveInitialTheme);
  const themeRef = useRef(theme);
  const activeUserRef = useRef(null);

  useEffect(() => {
    themeRef.current = theme;
    applyThemeToDocument(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors in private/restricted sessions.
    }
  }, [theme]);

  const syncThemeForUser = useCallback(async (user) => {
    activeUserRef.current = user || null;
    if (!user) return;
    const saved = await fetchUserPreference('theme_mode', null, user, 'ironration_theme_mode');
    if (activeUserRef.current !== user) return;
    const target = saved === 'light' || saved === 'dark' ? saved : DEFAULT_THEME;
    themeRef.current = target;
    setThemeState(target);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, target);
    } catch {}
  }, []);

  const persistUserTheme = useCallback((resolved) => {
    const activeUser = activeUserRef.current;
    if (activeUser) {
      try {
        window.localStorage.setItem(getUserScopeKey('ironration_theme_mode', activeUser), JSON.stringify(resolved));
      } catch {}
      syncUserPreference('theme_mode', resolved, activeUser, 'ironration_theme_mode');
    }
  }, []);

  const setTheme = useCallback((nextTheme) => {
    const resolved = typeof nextTheme === 'function' ? nextTheme(themeRef.current) : nextTheme;
    const normalized = resolved === 'light' ? 'light' : 'dark';
    themeRef.current = normalized;
    setThemeState(normalized);
    persistUserTheme(normalized);
  }, [persistUserTheme]);

  const toggleTheme = useCallback(() => {
    const normalized = themeRef.current === 'light' ? 'dark' : 'light';
    themeRef.current = normalized;
    setThemeState(normalized);
    persistUserTheme(normalized);
  }, [persistUserTheme]);

  const value = useMemo(
    () => ({
      theme,
      isDark: theme === 'dark',
      isLight: theme === 'light',
      setTheme,
      toggleTheme,
      syncThemeForUser,
    }),
    [theme, setTheme, toggleTheme, syncThemeForUser]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
