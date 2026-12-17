(function () {
    try {
        var saved = localStorage.getItem("orqiva_theme");
        var prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        var theme = saved === "light" || saved === "dark" ? saved : (prefersDark ? "dark" : "light");
        if (theme === "dark") {
            document.documentElement.classList.add("dark");
        } else {
            document.documentElement.classList.remove("dark");
        }
    } catch (_) {
        document.documentElement.classList.add("dark");
    }
})();
