(function () {
  try {
    var theme = localStorage.getItem("theme");
    if (theme !== "light" && theme !== "dark") {
      theme = window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
    }
    document.documentElement.classList.remove("light", "dark");
    document.documentElement.classList.add(theme);

    // Monochrome system (mirrors ThemeContext): light = black primary,
    // pure dark = white primary. Any old colorful `primaryColor` pref is
    // ignored here and removed by ThemeContext (safe migration).
    var mono =
      theme === "dark"
        ? { color: "#fafafa", rgb: "250 250 250", contrast: "#0a0a0a" }
        : { color: "#171717", rgb: "23 23 23", contrast: "#ffffff" };
    document.documentElement.style.setProperty("--primary-color", mono.color);
    document.documentElement.style.setProperty(
      "--primary-color-rgb",
      mono.rgb,
    );
    document.documentElement.style.setProperty(
      "--primary-contrast",
      mono.contrast,
    );

    // Global font stack (mirrors src/lib/fontSettings.ts stacks).
    var FONT_STACKS = {
      manrope:
        '"Manrope Variable", Manrope, "Noto Sans Bengali Variable", ui-sans-system, system-ui, sans-serif',
      poppins:
        'Poppins, "Noto Sans Bengali Variable", ui-sans-system, system-ui, sans-serif',
      lora:
        '"Lora Variable", Lora, "Noto Sans Bengali Variable", Georgia, serif',
      system:
        '"Noto Sans Bengali Variable", ui-sans-system, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    };
    var fontId = localStorage.getItem("fontStyle") || "inter";
    document.documentElement.style.setProperty(
      "--ds-font-sans",
      FONT_STACKS[fontId] ||
        '"Inter Variable", Inter, "Noto Sans Bengali Variable", ui-sans-system, system-ui, sans-serif',
    );
  } catch (e) {}
})();
