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

    var primaryColor = localStorage.getItem("primaryColor") || "#00bfff";
    document.documentElement.style.setProperty("--primary-color", primaryColor);
    var hex = primaryColor.replace("#", "");
    if (hex.length === 3)
      hex = hex
        .split("")
        .map(function (c) {
          return c + c;
        })
        .join("");
    if (/^[0-9a-fA-F]{6}$/.test(hex)) {
      var r = parseInt(hex.slice(0, 2), 16),
        g = parseInt(hex.slice(2, 4), 16),
        b = parseInt(hex.slice(4, 6), 16);
      document.documentElement.style.setProperty(
        "--primary-color-rgb",
        r + " " + g + " " + b,
      );
      // Readable text on the primary color (mirrors ThemeContext).
      var lum =
        0.2126 * Math.pow(r / 255, 2.2) +
        0.7152 * Math.pow(g / 255, 2.2) +
        0.0722 * Math.pow(b / 255, 2.2);
      document.documentElement.style.setProperty(
        "--primary-contrast",
        lum > 0.45 ? "#0f172a" : "#ffffff",
      );
    }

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
