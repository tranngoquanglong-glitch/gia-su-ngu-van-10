import React, { createContext, useContext, useEffect, useState } from 'react';
import type { ThemeId, ThemeSpec } from '../types/app.ts';
import { THEME_PRESETS } from './themePresets.ts';

const STORAGE_KEY = 'van10_selected_theme';

interface ThemeContextValue {
  themeId: ThemeId;
  theme: ThemeSpec;
  setThemeId: (id: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function isValidThemeId(val: unknown): val is ThemeId {
  return val === 'traditional' || val === 'pokemon' || val === 'lien_quan' || val === 'doraemon';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeIdState] = useState<ThemeId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (isValidThemeId(saved)) return saved;
    } catch {
      // Ignore storage failures in restricted contexts
    }
    return 'traditional';
  });

  const theme = THEME_PRESETS[themeId];

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', themeId);
    if (theme.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    const p = theme.palette;
    root.style.setProperty('--app-canvas', p.canvas);
    root.style.setProperty('--app-surface', p.surface);
    root.style.setProperty('--app-surface-alt', p.surfaceAlt);
    root.style.setProperty('--app-primary', p.primary);
    root.style.setProperty('--app-primary-hover', p.primaryHover);
    root.style.setProperty('--app-primary-shadow', p.primaryShadow);
    root.style.setProperty('--app-secondary', p.secondary);
    root.style.setProperty('--app-accent', p.accent);
    root.style.setProperty('--app-text', p.text);
    root.style.setProperty('--app-text-muted', p.textMuted);
    root.style.setProperty('--app-border', p.border);
    root.style.setProperty('--app-border-strong', p.borderStrong);
    root.style.setProperty('--app-radius-card', `${theme.radius.card}px`);
    root.style.setProperty('--app-radius-btn', `${theme.radius.button}px`);
    root.style.setProperty('--app-radius-input', `${theme.radius.input}px`);

    try {
      localStorage.setItem(STORAGE_KEY, themeId);
    } catch {
      // Ignore storage quota issues
    }
  }, [themeId, theme]);

  const setThemeId = (id: ThemeId) => {
    setThemeIdState(id);
  };

  return (
    <ThemeContext.Provider value={{ themeId, theme, setThemeId }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useAppTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useAppTheme must be used within ThemeProvider');
  }
  return ctx;
}
