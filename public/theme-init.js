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
    }
  } catch (e) {}
})();
