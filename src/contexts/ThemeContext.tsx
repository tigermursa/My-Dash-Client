import React, { createContext, useContext, useEffect, useState } from "react";
import {
  applyFontStyle,
  FONT_STYLE_KEY,
  loadFontStyleId,
  type FontStyleId,
} from "../lib/fontSettings";

/**
 * MY DASH has exactly TWO themes (no color customization anymore):
 *  - light: clean white, black text, gray borders ("#171717" primary)
 *  - pure dark: black/charcoal, white text, grayscale only ("#fafafa")
 * The previous colorful `primaryColor` preference is migrated away:
 * stored values are ignored and removed. `primary_one` utilities derive
 * from `--primary-color-rgb`; text on primary fills uses
 * `--primary-contrast` for guaranteed readability.
 * Pre-paint application lives in public/theme-init.js (keep in sync).
 */

type Theme = "light" | "dark";

type ThemeContextType = {
  theme: Theme;
  toggleTheme: () => void;
  fontStyle: FontStyleId;
  setFontStyle: (id: FontStyleId) => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const MONO_PRIMARY: Record<
  Theme,
  { color: string; rgb: string; contrast: string }
> = {
  light: { color: "#171717", rgb: "23 23 23", contrast: "#ffffff" },
  dark: { color: "#fafafa", rgb: "250 250 250", contrast: "#0a0a0a" },
};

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

function applyMonochromePrimary(theme: Theme): void {
  const mono = MONO_PRIMARY[theme];
  document.documentElement.style.setProperty("--primary-color", mono.color);
  document.documentElement.style.setProperty(
    "--primary-color-rgb",
    mono.rgb,
  );
  document.documentElement.style.setProperty(
    "--primary-contrast",
    mono.contrast,
  );
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [fontStyle, setFontStyleState] = useState<FontStyleId>(
    loadFontStyleId,
  );

  // Apply the theme class + monochrome primary; migrate away from the
  // removed colorful-preference system (old `primaryColor` is deleted).
  useEffect(() => {
    document.documentElement.classList.remove("light", "dark");
    document.documentElement.classList.add(theme);
    applyMonochromePrimary(theme);
    localStorage.setItem("theme", theme);
    localStorage.removeItem("primaryColor");
  }, [theme]);

  // Apply the global font stack + persist (theme-init.js restores it
  // before first paint to avoid a font flash on reload).
  useEffect(() => {
    applyFontStyle(fontStyle);
    localStorage.setItem(FONT_STYLE_KEY, fontStyle);
  }, [fontStyle]);

  const toggleTheme = () => {
    setTheme((prevTheme) => (prevTheme === "light" ? "dark" : "light"));
  };

  const setFontStyle = (id: FontStyleId) => {
    setFontStyleState(id);
    applyFontStyle(id);
    localStorage.setItem(FONT_STYLE_KEY, id);
  };

  return (
    <ThemeContext.Provider
      value={{ theme, toggleTheme, fontStyle, setFontStyle }}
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
