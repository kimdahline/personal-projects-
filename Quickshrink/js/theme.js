(() => {
  const storageKey = "quickshrink-theme";
  const root = document.documentElement;
  const toggle = document.querySelector(".theme-toggle");
  const savedTheme = (() => {
    try {
      return localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  })();

  function applyTheme(theme, save = false) {
    const isDark = theme === "dark";
    root.dataset.theme = isDark ? "dark" : "light";
    toggle?.setAttribute("aria-checked", String(isDark));
    toggle?.setAttribute(
      "aria-label",
      isDark
        ? "Dark mode is on. Switch to light mode."
        : "Light mode is on. Switch to dark mode.",
    );
    if (save) {
      try {
        localStorage.setItem(storageKey, isDark ? "dark" : "light");
      } catch {
        /* Keep the current-page choice if storage is unavailable. */
      }
    }
  }

  applyTheme(savedTheme === "dark" ? "dark" : "light");
  toggle?.addEventListener("click", () => {
    applyTheme(root.dataset.theme === "dark" ? "light" : "dark", true);
  });
})();
