/* global jest */
// Sem a barra de status nativa no jest (status-bar-visivel, CLI-6): o <StatusBar> de verdade agenda a
// atualizacao da barra e, com os timers falsos, a limpeza do teste (afterEach) nunca termina: cada tela
// com o topo forest (abertura, Perfil, Ajuste a foto) estourava os 5 s. Aqui ele nao desenha nada; quem
// testa a barra mocka o modulo no proprio teste (BarraDeStatusClara.test.tsx).
module.exports = {
  StatusBar: () => null,
  setStatusBarStyle: jest.fn(),
  setStatusBarHidden: jest.fn(),
  setStatusBarBackgroundColor: jest.fn(),
  setStatusBarNetworkActivityIndicatorVisible: jest.fn(),
  setStatusBarTranslucent: jest.fn(),
};
