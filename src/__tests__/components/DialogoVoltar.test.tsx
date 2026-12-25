import { BackHandler, Modal } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';

import { DialogoVupth } from '@components/DialogoVupth';
import { abrirDialogo, useDialogoStore } from '@stores/dialogo.store';

// Teste do Andre de 25/09: num aviso só com "OK", o voltar do Android levou a
// TELA de volta e o diálogo ficou por cima. E o aviso de atraso, que pede
// `cancelable: false`, era dado como lido pelo voltar.

let handler: (() => boolean) | null = null;

describe('o voltar do Android com um diálogo na tela', () => {
  beforeEach(() => {
    handler = null;
    useDialogoStore.setState({ atual: null, fila: [] });
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, h) => {
      handler = h as () => boolean;
      return { remove: jest.fn() } as never;
    });
  });

  it('é consumido pelo diálogo — não chega à navegação — e responde o "OK"', async () => {
    render(<DialogoVupth />);
    let respondido: number | null = null;
    act(() => {
      abrirDialogo({ titulo: 'Aviso' }).then((i) => (respondido = i));
    });
    let consumido = false;
    await act(async () => {
      consumido = handler!();
    });
    expect(consumido).toBe(true);
    expect(respondido).toBe(0);
    expect(useDialogoStore.getState().atual).toBeNull();
  });

  it('com cancelavel: false, o voltar é consumido e NÃO responde — só o botão', async () => {
    render(<DialogoVupth />);
    act(() => {
      abrirDialogo({ titulo: 'Você foi chamado', botoes: [{ texto: 'Entendi' }], cancelavel: false });
    });
    let consumido = false;
    await act(async () => {
      consumido = handler!();
    });
    expect(consumido).toBe(true);
    expect(useDialogoStore.getState().atual?.titulo).toBe('Você foi chamado');
  });
});

describe('os ids dos botões (bateria Maestro)', () => {
  beforeEach(() => useDialogoStore.setState({ atual: null, fila: [] }));

  it('o destrutivo tem id fixo, qualquer que seja a posição; os outros, pela posição', () => {
    const { getByTestId } = render(<DialogoVupth />);
    act(() => {
      abrirDialogo({
        titulo: 'Sair da fila?',
        botoes: [
          { texto: 'Não', estilo: 'cancel' },
          { texto: 'Adiar minha vez' },
          { texto: 'Sim, sair', estilo: 'destructive' },
        ],
      });
    });
    expect(getByTestId('dialogo-botao-0')).toBeTruthy();
    expect(getByTestId('dialogo-botao-1')).toBeTruthy();
    expect(getByTestId('dialogo-botao-destrutivo')).toBeTruthy();
  });
});

describe('o que sobra do diálogo (cobertura-98)', () => {
  beforeEach(() => {
    handler = null;
    useDialogoStore.setState({ atual: null, fila: [] });
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, h) => {
      handler = h as () => boolean;
      return { remove: jest.fn() } as never;
    });
  });

  it('com um botão "cancel", o voltar responde ele, não o primeiro', async () => {
    render(<DialogoVupth />);
    let respondido: number | null = null;
    act(() => {
      abrirDialogo({
        titulo: 'Sair?',
        botoes: [{ texto: 'Sair', estilo: 'destructive' }, { texto: 'Ficar', estilo: 'cancel' }],
      }).then((i) => (respondido = i));
    });
    await act(async () => {
      handler!();
    });
    expect(respondido).toBe(1);
  });

  it('o onRequestClose do Modal faz o mesmo que o voltar; sem cancelar, não fecha', async () => {
    const { UNSAFE_getByType } = render(<DialogoVupth />);
    act(() => {
      abrirDialogo({ titulo: 'Fixo', botoes: [{ texto: 'Entendi' }], cancelavel: false });
    });
    act(() => UNSAFE_getByType(Modal).props.onRequestClose());
    expect(useDialogoStore.getState().atual?.titulo).toBe('Fixo');

    let respondido: number | null = null;
    act(() => {
      useDialogoStore.setState({ atual: null, fila: [] });
      abrirDialogo({ titulo: 'Livre', botoes: [{ texto: 'A' }, { texto: 'Voltar', estilo: 'cancel' }] }).then(
        (i) => (respondido = i),
      );
    });
    await act(async () => {
      UNSAFE_getByType(Modal).props.onRequestClose();
    });
    expect(respondido).toBe(1);

    act(() => {
      abrirDialogo({ titulo: 'Só OK' }).then((i) => (respondido = i));
    });
    await act(async () => {
      UNSAFE_getByType(Modal).props.onRequestClose();
    });
    expect(respondido).toBe(0);
  });

  it('a mensagem aparece, e tocar no botão responde o índice dele', async () => {
    const { getByText, getByTestId } = render(<DialogoVupth />);
    let respondido: number | null = null;
    act(() => {
      abrirDialogo({ titulo: 'Erro', mensagem: 'Senha incorreta', botoes: [{ texto: 'OK' }] }).then(
        (i) => (respondido = i),
      );
    });
    expect(getByText('Senha incorreta')).toBeTruthy();
    await act(async () => {
      fireEvent.press(getByTestId('dialogo-botao-0'));
    });
    expect(respondido).toBe(0);
  });
});

// horario-ocupado-com-x (DEC-535): o cancelar vira um X no canto; o voltar do Android faz o mesmo que ele.
describe('o cancelar no X', () => {
  beforeEach(() => {
    handler = null;
    useDialogoStore.setState({ atual: null, fila: [] });
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, h) => {
      handler = h as () => boolean;
      return { remove: jest.fn() } as never;
    });
  });

  const abrir = (tipo?: 'atencao') => {
    const resposta: { i: number | null } = { i: null };
    act(() => {
      abrirDialogo({
        titulo: 'Horário ocupado',
        botoes: [{ texto: 'Fechar', estilo: 'cancel' }, { texto: 'Escolher outro' }],
        cancelarNoX: true,
        tipo,
      }).then((i) => (resposta.i = i));
    });
    return resposta;
  };

  it.each([undefined, 'atencao' as const])('tipo %s: um X e um botão só; o X responde o cancelar', async (tipo) => {
    const tela = render(<DialogoVupth />);
    const resposta = abrir(tipo);
    expect(tela.queryByText('Fechar')).toBeNull();
    expect(tela.queryByTestId('dialogo-botao-0')).toBeNull();
    expect(tela.getByTestId('dialogo-botao-1')).toBeTruthy();
    // Sem includeHiddenElements: fora da caixa modal, o leitor de tela não acharia o X.
    expect(tela.getByTestId('dialogo-fechar-x').props.accessibilityLabel).toBe('Fechar');
    await act(async () => {
      fireEvent.press(tela.getByTestId('dialogo-fechar-x'));
    });
    expect(resposta.i).toBe(0);
  });

  it('o voltar do Android fecha, não escolhe outro', async () => {
    render(<DialogoVupth />);
    const resposta = abrir();
    await act(async () => {
      handler!();
    });
    expect(resposta.i).toBe(0);
  });

  it('sem pedir, o cancelar continua botão e não há X', () => {
    const tela = render(<DialogoVupth />);
    act(() => {
      abrirDialogo({ titulo: 'Sair?', botoes: [{ texto: 'Não', estilo: 'cancel' }, { texto: 'Sim' }] });
    });
    expect(tela.getByTestId('dialogo-botao-0')).toBeTruthy();
    expect(tela.queryByTestId('dialogo-fechar-x')).toBeNull();
  });
});
