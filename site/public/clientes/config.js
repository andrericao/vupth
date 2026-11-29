// Landing do cliente — o que muda sem mexer na página (CLI landing-page, 28/11).
// linkPlay (DEC-266): a página do app na Play. Só o selo oficial leva ao download — o botão do APK saiu.
// linkParceiro: a apresentação do Partner no mesmo host (DEC-260): relativo, funciona no preview e no apresentacao.vupth.com.
window.VUPTH_LANDING = {
  linkPlay: 'https://play.google.com/store/apps/details?id=com.vupth.client',
  linkNavegador: 'https://app.vupth.com',
  linkParceiro: '/parceiros/',
};

// sem-selo-no-iphone (DEC-269): marcar o iPhone antes do primeiro desenho (este arquivo não tem defer), para o
// selo da Play nunca piscar na tela. Mesma regra do ehIphone do landing.js.
(function (n) {
  if (/iPhone|iPad|iPod/.test(n.userAgent || '') || (n.platform === 'MacIntel' && n.maxTouchPoints > 1)) {
    document.documentElement.classList.add('ios');
  }
})(navigator);
