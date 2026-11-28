// Landing do cliente: links da config, iPhone e eventos (sem cookie).
(function () {
  const cfg = window.VUPTH_LANDING || {};
  const doc = document;

  // ?origem=cartao-v2 — só letras, números, - e _, até 40 caracteres; o resto vira vazio.
  function lerOrigem(busca) {
    const m = /[?&]origem=([^&#]*)/.exec(busca || '');
    const v = m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
    return /^[A-Za-z0-9_-]{1,40}$/.test(v) ? v : '';
  }

  function ehIphone(ua, plataforma, toques) {
    return /iPhone|iPad|iPod/.test(ua || '') || (plataforma === 'MacIntel' && toques > 1);
  }

  // Eventos prontos para o Cloudflare (Zaraz/Web Analytics): ficam em window.vupthEventos e,
  // se o zaraz estiver na página, vão para ele. Nada é gravado no aparelho.
  function registrar(nome, dados) {
    const ev = { evento: nome, origem: origem, quando: new Date().toISOString() };
    for (const k in dados || {}) ev[k] = dados[k];
    (window.vupthEventos = window.vupthEventos || []).push(ev);
    try { if (window.zaraz && typeof window.zaraz.track === 'function') window.zaraz.track(nome, ev); } catch { /* sem analytics, segue */ }
  }

  function trocarLinks(classe, href) {
    if (!href) return;
    const els = doc.querySelectorAll('.' + classe);
    for (let i = 0; i < els.length; i++) els[i].setAttribute('href', href);
  }

  const origem = lerOrigem(window.location.search);
  const iphone = ehIphone(navigator.userAgent, navigator.platform, navigator.maxTouchPoints || 0);
  if (iphone) doc.documentElement.classList.add('ios');

  // O botão leva ao APK; o selo (DEC-264), só à Play. Sem linkPlay o selo fica sem href e escondido.
  trocarLinks('js-baixar', cfg.linkBaixarApk);
  trocarLinks('js-play', cfg.linkPlay);
  trocarLinks('js-navegador', cfg.linkNavegador);
  trocarLinks('js-parceiro', cfg.linkParceiro);

  registrar('visita', { iphone: iphone });
  doc.addEventListener('click', function (e) {
    const a = e.target && e.target.closest ? e.target.closest('[data-evento]') : null;
    if (a) registrar(a.getAttribute('data-evento'), { destino: a.getAttribute('href') });
  });

  window.VupthLanding = { lerOrigem: lerOrigem, ehIphone: ehIphone };
})();
