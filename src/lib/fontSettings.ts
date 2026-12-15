/**
 * Global font-style preference (locally bundled via Fontsource — no CDN,
 * so Electron works offline). The chosen stack becomes `--ds-font-sans`
 * on <html>; every page inherits it via body/Tailwind `font-sans`.
 * Bengali text falls through to Noto Sans Bengali (bundled) and then
 * system fonts, since the Latin display fonts have no Bengali glyphs.
 */

export type FontStyleId = "inter" | "manrope" | "poppins" | "lora" | "system";

export interface FontOption {
  id: FontStyleId;
  label: string;
  description: string;
  /** CSS font-family stack applied as --ds-font-sans. */
  stack: string;
}

const BENGALI_FALLBACK = '"Noto Sans Bengali Variable", "Noto Sans Bengali"';

export const FONT_OPTIONS: FontOption[] = [
  {
    id: "inter",
    label: "Professional",
    description: "Inter — clean and neutral for everyday work",
    stack: `"Inter Variable", Inter, ${BENGALI_FALLBACK}, ui-sans-system, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`,
  },
  {
    id: "manrope",
    label: "Modern",
    description: "Manrope — geometric and contemporary",
    stack: `"Manrope Variable", Manrope, ${BENGALI_FALLBACK}, ui-sans-system, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`,
  },
  {
    id: "poppins",
    label: "Stylish",
    description: "Poppins — rounded and expressive",
    stack: `Poppins, ${BENGALI_FALLBACK}, ui-sans-system, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`,
  },
  {
    id: "lora",
    label: "Elegant",
    description: "Lora — serif, calm and refined",
    stack: `"Lora Variable", Lora, ${BENGALI_FALLBACK}, Georgia, "Times New Roman", serif`,
  },
  {
    id: "system",
    label: "System Default",
    description: "Your device's default font",
    stack: `${BENGALI_FALLBACK}, ui-sans-system, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`,
  },
];

export const DEFAULT_FONT_STYLE: FontStyleId = "inter";
export const FONT_STYLE_KEY = "fontStyle";

export const getFontOption = (id: string | null | undefined): FontOption =>
  FONT_OPTIONS.find((f) => f.id === id) ?? FONT_OPTIONS[0];

export const loadFontStyleId = (): FontStyleId => {
  try {
    const saved = localStorage.getItem(FONT_STYLE_KEY);
    return FONT_OPTIONS.some((f) => f.id === saved)
      ? (saved as FontStyleId)
      : DEFAULT_FONT_STYLE;
  } catch {
    return DEFAULT_FONT_STYLE;
  }
};

export const applyFontStyle = (id: FontStyleId): void => {
  document.documentElement.style.setProperty(
    "--ds-font-sans",
    getFontOption(id).stack,
  );
};
