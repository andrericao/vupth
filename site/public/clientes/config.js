// Landing do cliente — o que muda sem mexer na página (CLI landing-page, 28/11).
// linkPlay: vazio enquanto o app está no teste fechado; aí fica o botão "Baixar para Android" com o /baixar
// (APK de produção no R2). Com o link da Play aqui, o botão dá lugar ao selo oficial "Disponível no Google Play"
// (DEC-264), que aponta só para a loja — nunca para o APK.
// linkParceiro: a apresentação do Partner no mesmo host (DEC-260): relativo, funciona no preview e no apresentacao.vupth.com.
window.VUPTH_LANDING = {
  linkPlay: '',
  linkBaixarApk: '/baixar',
  linkNavegador: 'https://app.vupth.com',
  linkParceiro: '/parceiros/',
};

// selo-do-google-play (DEC-264): este arquivo roda antes do primeiro desenho (sem defer), então a página já nasce
// com o selo ou com o botão — sem troca na tela (CLS).
if (window.VUPTH_LANDING.linkPlay) document.documentElement.classList.add('com-play');
