(function () {
  try {
    var theme = localStorage.getItem("theme");
    if (theme !== "light" && theme !== "dark" && theme !== "pure-dark") {
      theme = window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
    }
    var root = document.documentElement;
    root.classList.remove("light", "dark", "pure-dark");
    if (theme === "light") root.classList.add("light");
    else if (theme === "dark") root.classList.add("dark");
    else root.classList.add("dark", "pure-dark");

    // Primary color: restored user preset, forced mono-white in pure-dark.
    var primaryColor =
      theme === "pure-dark"
        ? "#fafafa"
        : localStorage.getItem("primaryColor") || "#00bfff";
    root.style.setProperty("--primary-color", primaryColor);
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
      root.style.setProperty("--primary-color-rgb", r + " " + g + " " + b);
      var lin = [r, g, b].map(function (v) {
        var c = v / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      });
      var lum = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
      root.style.setProperty(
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
    root.style.setProperty(
      "--ds-font-sans",
      FONT_STACKS[fontId] ||
        '"Inter Variable", Inter, "Noto Sans Bengali Variable", ui-sans-system, system-ui, sans-serif',
    );
  } catch (e) {}
})();
