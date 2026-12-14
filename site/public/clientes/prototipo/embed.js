// Quando o protótipo roda dentro do celular da landing page, ele perde a
// moldura de site (painel, barra do topo e o próprio bezel) e ocupa a tela
// inteira. O script entra antes do CSS para não piscar o layout de site.
(function () {
  "use strict";
  let embutido = window.self !== window.top;
  try {
    embutido = embutido || new URLSearchParams(window.location.search).has("embutido");
  } catch {
    // sem URLSearchParams: fica só a checagem de iframe
  }
  if (embutido) document.documentElement.classList.add("embutido");
})();
