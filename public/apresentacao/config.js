// Landing do cliente (landing-cliente-nova, 30/11): só o que precisa rodar antes do primeiro desenho.
// sem-selo-no-iphone (DEC-269): marcar o iPhone antes do desenho (este arquivo não tem defer), para o selo da Play
// nunca piscar na tela. Mesma regra do lp.js.
(function (n) {
  if (/iPhone|iPad|iPod/.test(n.userAgent || '') || (n.platform === 'MacIntel' && n.maxTouchPoints > 1)) {
    document.documentElement.classList.add('ios');
  }
})(navigator);
