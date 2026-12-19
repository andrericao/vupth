// Prévia só visual: nada sai do navegador, nenhuma chamada ao servidor. Textos da DEC-430.
(function () {
  const TELAS = {
    pergunta: {
      titulo: 'Sair de todos os aparelhos?',
      mensagem: 'Sai dos outros aparelhos; este continua conectado.',
      botoes: [['Sair de todos', 'primario', 'saiu'], ['Manter os outros', 'secundario', 'manteve']],
    },
    saiu: {
      titulo: 'Senha atualizada',
      mensagem: 'Os outros aparelhos saem da conta em até 1 hora.',
      botoes: [['OK', 'primario', null]],
    },
    manteve: {
      titulo: 'Senha atualizada',
      mensagem: 'Os outros aparelhos continuam conectados.',
      botoes: [['OK', 'primario', null]],
    },
  };
  const $ = (id) => document.getElementById(id);
  const raiz = document.documentElement;

  function usarTema(tema) {
    raiz.setAttribute('data-tema', tema);
    $('trocar-tema').textContent = 'Tema: ' + tema;
  }

  function mostrar(estado) {
    $('veu').hidden = !estado;
    if (!estado) return $('salvar').focus();
    const tela = TELAS[estado];
    $('titulo').textContent = tela.titulo;
    $('mensagem').textContent = tela.mensagem;
    $('botoes').textContent = '';
    tela.botoes.forEach(([rotulo, papel, proximo]) => {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'botao ' + papel;
      botao.textContent = rotulo;
      botao.addEventListener('click', () => mostrar(proximo));
      $('botoes').appendChild(botao);
    });
    $('botoes').firstChild.focus({ preventScroll: true });
  }

  $('formulario').addEventListener('submit', (e) => { e.preventDefault(); mostrar('pergunta'); });
  $('trocar-tema').addEventListener('click', () => usarTema(raiz.getAttribute('data-tema') === 'claro' ? 'escuro' : 'claro'));
  usarTema(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro');
})();
