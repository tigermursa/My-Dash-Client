import React, { createContext, useContext, useEffect, useState } from "react";

type Theme = "light" | "dark";

const DEFAULT_PRIMARY_COLOR = "#00bfff";

type ThemeContextType = {
  theme: Theme;
  toggleTheme: () => void;
  primaryColor: string;
  setPrimaryColor: (color: string) => void;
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

function applyPrimaryColorVars(color: string): void {
  document.documentElement.style.setProperty("--primary-color", color);
  document.documentElement.style.setProperty(
    "--primary-color-rgb",
    hexToRgbChannels(color),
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

  return (
    <ThemeContext.Provider
      value={{ theme, toggleTheme, primaryColor, setPrimaryColor }}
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
