// Landing do cliente — o que muda sem mexer na página (CLI landing-page, 28/11).
// linkPlay: vazio enquanto o app está no teste fechado; aí "Baixar para Android" usa o /baixar
// (APK de produção no R2, public/_redirects). Quando o Play for público, ponha o link aqui.
// linkParceiro: a apresentação do Partner no mesmo host (DEC-260): relativo, funciona no preview e no apresentacao.vupth.com.
window.VUPTH_LANDING = {
  linkPlay: '',
  linkBaixarApk: '/baixar',
  linkNavegador: 'https://app.vupth.com',
  linkParceiro: '/parceiros/',
};
