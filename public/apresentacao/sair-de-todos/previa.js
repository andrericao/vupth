// Prévia só visual: nada sai do navegador, nenhuma chamada ao servidor. Textos da DEC-430.
(function () {
  const TELAS = {
    pergunta: {
      titulo: 'Sair de todos os aparelhos?',
      mensagem: 'Sai dos outros aparelhos; este continua conectado.',
      botoes: [['Sair de todos', 'primario', 'saiu'], ['Manter os outros', 'secundario', 'manteve']],
    },
    saiu: {
      titulo: null, // o do campo
      mensagem: 'Os outros aparelhos saíram da conta.',
      botoes: [['OK', 'primario', null]],
    },
    manteve: {
      titulo: null,
      mensagem: 'Os outros aparelhos continuam conectados.',
      botoes: [['OK', 'primario', null]],
    },
  };
  const CAMPOS = {
    senha: { tela: 'ALTERAR SENHA', feito: 'Senha atualizada' },
    email: { tela: 'ALTERAR E-MAIL', feito: 'E-mail atualizado' },
  };
  const $ = (id) => document.getElementById(id);
  const raiz = document.documentElement;
  // ?campo=email&tema=escuro abre direto num estado (o Maestro usa).
  const pedido = new URLSearchParams(window.location.search);
  let campo = 'senha';

  function usarTema(tema) {
    raiz.setAttribute('data-tema', tema);
    $('trocar-tema').textContent = 'Tema: ' + tema;
  }

  function usarCampo(novo) {
    campo = novo;
    $('tela').textContent = CAMPOS[campo].tela;
    $('campos-senha').hidden = campo !== 'senha';
    $('campos-email').hidden = campo !== 'email';
    $('trocar-campo').textContent = 'Campo: ' + (campo === 'email' ? 'e-mail' : 'senha');
    mostrar(null);
  }

  function mostrar(estado) {
    $('veu').hidden = !estado;
    if (!estado) return;
    const tela = TELAS[estado];
    $('titulo').textContent = tela.titulo || CAMPOS[campo].feito;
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
  $('trocar-campo').addEventListener('click', () => usarCampo(campo === 'senha' ? 'email' : 'senha'));
  const doAparelho = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
  usarTema(['claro', 'escuro'].includes(pedido.get('tema')) ? pedido.get('tema') : doAparelho);
  usarCampo(pedido.get('campo') === 'email' ? 'email' : 'senha');
})();
