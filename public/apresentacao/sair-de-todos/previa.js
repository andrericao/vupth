// Prévia só visual: nada sai do navegador, nenhuma chamada ao servidor.
(function () {
  let TEXTOS = {
    A: { titulo: 'Sair de todos os aparelhos?', sair: 'Sair de todos', manter: 'Manter os outros' }, // o do pedido
    B: { titulo: 'Sair dos outros aparelhos', sair: 'Sair', manter: 'Manter' }, // o do guia de texto
  };
  let PERGUNTA = 'Sai dos outros aparelhos; este continua conectado.';
  let $ = function (id) { return document.getElementById(id); };
  let raiz = document.documentElement;
  let versao = 'A';
  let aberto = null; // null | 'pergunta' | 'saiu' | 'manteve'

  function usarTema(tema) {
    raiz.setAttribute('data-tema', tema);
    $('trocar-tema').textContent = 'Tema: ' + tema;
  }

  function mostrar(estado) {
    aberto = estado;
    $('veu').hidden = !estado;
    if (!estado) return $('salvar').focus();
    let t = TEXTOS[versao];
    let tela = {
      pergunta: { titulo: t.titulo, mensagem: PERGUNTA, botoes: [[t.sair, 'primario', 'saiu'], [t.manter, 'secundario', 'manteve']] },
      saiu: { titulo: 'Senha atualizada', mensagem: 'Os outros aparelhos saíram da conta.', botoes: [['OK', 'primario', null]] },
      manteve: { titulo: 'Senha atualizada', mensagem: 'Os outros aparelhos continuam conectados.', botoes: [['OK', 'primario', null]] },
    }[estado];
    $('titulo').textContent = tela.titulo;
    $('mensagem').textContent = tela.mensagem;
    $('botoes').textContent = '';
    tela.botoes.forEach(function (b) {
      let botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'botao ' + b[1];
      botao.textContent = b[0];
      botao.addEventListener('click', function () { mostrar(b[2]); });
      $('botoes').appendChild(botao);
    });
    $('botoes').firstChild.focus({ preventScroll: true });
  }

  $('formulario').addEventListener('submit', function (e) { e.preventDefault(); mostrar('pergunta'); });
  $('trocar-tema').addEventListener('click', function () { usarTema(raiz.getAttribute('data-tema') === 'claro' ? 'escuro' : 'claro'); });
  $('trocar-texto').addEventListener('click', function () {
    versao = versao === 'A' ? 'B' : 'A';
    $('trocar-texto').textContent = 'Texto: ' + versao;
    if (aberto) mostrar(aberto);
  });
  usarTema(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro');
})();
