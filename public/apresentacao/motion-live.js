(function () {
  if (!/^https?:/.test(location.protocol)) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.documentElement.classList.add("live");
  if (window.Motion) document.documentElement.classList.add("motion-pronto");
  try {
    if (sessionStorage.getItem("vupth-entrada") !== "1") {
      document.documentElement.classList.add("entrada-pendente");
    }
  } catch {
    document.documentElement.classList.add("entrada-pendente");
  }
})();
