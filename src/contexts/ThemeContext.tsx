import React, { createContext, useContext, useEffect, useState } from "react";
import {
  applyFontStyle,
  FONT_STYLE_KEY,
  loadFontStyleId,
  type FontStyleId,
} from "../lib/fontSettings";

/**
 * Theme system (restored 2026-12-16):
 * - Modes: "light" | "dark" | "pure-dark" (stored in localStorage `theme`;
 *   existing light/dark prefs are preserved untouched).
 * - Color themes: the user's chosen `primaryColor` preset (ColorPicker in
 *   Settings — sky blue default, mint/lime greens, tomato, deep pink,
 *   yellow-gold, blue violet) drives --primary-color in light/dark modes.
 * - "pure-dark" is an ADDITIONAL monochrome mode: it also carries the
 *   `.dark` class (so all dark: utilities apply) plus `.pure-dark`
 *   (deep-black tokens in index.css) and forces a white primary.
 * - Text on primary fills uses --primary-contrast (luminance-based).
 * Pre-paint application lives in public/theme-init.js (keep in sync).
 */

export type Theme = "light" | "dark" | "pure-dark";

const DEFAULT_PRIMARY_COLOR = "#00bfff";
const PURE_DARK_PRIMARY = "#fafafa";

type ThemeContextType = {
  theme: Theme;
  toggleTheme: () => void;
  setThemeMode: (mode: Theme) => void;
  primaryColor: string;
  setPrimaryColor: (color: string) => void;
  fontStyle: FontStyleId;
  setFontStyle: (id: FontStyleId) => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function isValidTheme(v: string | null): v is Theme {
  return v === "light" || v === "dark" || v === "pure-dark";
}

function getInitialTheme(): Theme {
  if (typeof window === "undefined") return "light";
  const storedTheme = localStorage.getItem("theme");
  if (isValidTheme(storedTheme)) return storedTheme;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function hexToRgbChannels(hex: string): string {
  const clean = hex.trim().replace("#", "");
  const full =
    clean.length === 3
      ? clean.split("").map((c) => c + c).join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return "0 191 255";
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}

/** Readable text color ON the primary color (white or near-black). */
export function primaryContrastColor(hex: string): string {
  const clean = hex.trim().replace("#", "");
  const full =
    clean.length === 3
      ? clean.split("").map((c) => c + c).join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return "#ffffff";
  const rgb = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
  const lin = rgb.map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4),
  );
  const luminance = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  return luminance > 0.45 ? "#0f172a" : "#ffffff";
}

function applyPrimaryColorVars(color: string): void {
  document.documentElement.style.setProperty("--primary-color", color);
  document.documentElement.style.setProperty(
    "--primary-color-rgb",
    hexToRgbChannels(color),
  );
  document.documentElement.style.setProperty(
    "--primary-contrast",
    primaryContrastColor(color),
  );
}

function getInitialPrimaryColor(): string {
  if (typeof window === "undefined") return DEFAULT_PRIMARY_COLOR;
  return localStorage.getItem("primaryColor") || DEFAULT_PRIMARY_COLOR;
}

const NEXT_THEME: Record<Theme, Theme> = {
  light: "dark",
  dark: "pure-dark",
  "pure-dark": "light",
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [primaryColor, setPrimaryColorState] = useState<string>(
    getInitialPrimaryColor,
  );
  const [fontStyle, setFontStyleState] = useState<FontStyleId>(
    loadFontStyleId,
  );

  // Apply classes + effective primary (pure-dark forces monochrome white;
  // other modes use the restored user preset). Persist mode.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark", "pure-dark");
    if (theme === "light") root.classList.add("light");
    else if (theme === "dark") root.classList.add("dark");
    else root.classList.add("dark", "pure-dark");
    applyPrimaryColorVars(
      theme === "pure-dark" ? PURE_DARK_PRIMARY : primaryColor,
    );
    localStorage.setItem("theme", theme);
  }, [theme, primaryColor]);

  // Apply the global font stack + persist (theme-init.js restores it
  // before first paint to avoid a font flash on reload).
  useEffect(() => {
    applyFontStyle(fontStyle);
    localStorage.setItem(FONT_STYLE_KEY, fontStyle);
  }, [fontStyle]);

  const toggleTheme = () => setTheme((prev) => NEXT_THEME[prev]);
  const setThemeMode = (mode: Theme) => setTheme(mode);

  const setPrimaryColor = (color: string) => {
    setPrimaryColorState(color);
    localStorage.setItem("primaryColor", color);
    if (theme !== "pure-dark") applyPrimaryColorVars(color);
  };

  const setFontStyle = (id: FontStyleId) => {
    setFontStyleState(id);
    applyFontStyle(id);
    localStorage.setItem(FONT_STYLE_KEY, id);
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        toggleTheme,
        setThemeMode,
        primaryColor,
        setPrimaryColor,
        fontStyle,
        setFontStyle,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
