import React, { createContext, useContext, useEffect, useState } from "react";
import {
  applyFontStyle,
  FONT_STYLE_KEY,
  loadFontStyleId,
  type FontStyleId,
} from "../lib/fontSettings";

type Theme = "light" | "dark";

const DEFAULT_PRIMARY_COLOR = "#00bfff";

type ThemeContextType = {
  theme: Theme;
  toggleTheme: () => void;
  primaryColor: string;
  setPrimaryColor: (color: string) => void;
  fontStyle: FontStyleId;
  setFontStyle: (id: FontStyleId) => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function getInitialTheme(): Theme {
  if (typeof window === "undefined") return "light";
  const storedTheme = localStorage.getItem("theme");
  if (storedTheme === "light" || storedTheme === "dark") {
    return storedTheme;
  }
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

/**
 * Readable text color ON the primary color: white for dark primaries,
 * near-black for light ones (luminance threshold ~0.45). Fixes unreadable
 * white-on-yellow style buttons/chips when users pick light primaries.
 */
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

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [primaryColor, setPrimaryColorState] = useState<string>(
    getInitialPrimaryColor
  );
  const [fontStyle, setFontStyleState] = useState<FontStyleId>(
    loadFontStyleId
  );

  // Apply the theme class to <html> element and save to localStorage when theme changes
  useEffect(() => {
    document.documentElement.classList.remove("light", "dark");
    document.documentElement.classList.add(theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  // Apply primary color CSS variable and save to localStorage when primaryColor changes
  useEffect(() => {
    applyPrimaryColorVars(primaryColor);
    localStorage.setItem("primaryColor", primaryColor);
  }, [primaryColor]);

  const toggleTheme = () => {
    setTheme((prevTheme) => (prevTheme === "light" ? "dark" : "light"));
  };

  const setPrimaryColor = (color: string) => {
    setPrimaryColorState(color);
    applyPrimaryColorVars(color);
    localStorage.setItem("primaryColor", color);
  };

  // Apply the global font stack + persist (restored in theme-init.js
  // before first paint to avoid a font flash on reload).
  useEffect(() => {
    applyFontStyle(fontStyle);
    localStorage.setItem(FONT_STYLE_KEY, fontStyle);
  }, [fontStyle]);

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
