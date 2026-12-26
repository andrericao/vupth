import { Alert } from 'react-native';
import * as SecureStore from 'expo-secure-store';

import { esquecerMostrados } from '@domain/avisoJaMostrado';
import { horarioOcupado } from '@domain/queue/horarioOcupado';
import { queryClient } from '@services/queryClient';
import { usePedidoDeCorteStore } from '@stores/pedidoDeCorteStore';
import { mostrarAvisoComAppAberto } from '@utils/avisoComAppAberto';
import { abrirDoHorarioOcupado, avisarHorarioOcupado, esquecerHorariosOcupados } from '@utils/horarioOcupado';

// aviso-de-horario-ocupado (DEC-515, BAK-30)

const mockAbrirLoja = jest.fn();
const mockMedir = jest.fn();
jest.mock('expo-secure-store');
jest.mock('@services/medicao', () => ({ medir: (...a: unknown[]) => mockMedir(...a) }));
jest.mock('@routes/navigationRef', () => ({ abrirLoja: (...a: unknown[]) => mockAbrirLoja(...a) }));

const guardado = {
  id: 'c1',
  professionalId: 'p1',
  professionalName: 'Bia',
  establishmentId: 'e1',
  establishmentName: 'Loja',
  criadoEm: 1,
  expiraEm: null,
};
const DO_PUSH = { type: 'CUT_EXPIRED', reason: 'SLOT_TAKEN', cutRequestId: 'c1', establishmentId: 'e1', professionalId: 'p1' };
const TEXTO = 'O horário de 27/12 às 10:00 acabou de ser ocupado. Escolha outro.';

type Botao = { text: string; onPress?: () => void };
let alerta: jest.SpyInstance;
let recarregar: jest.SpyInstance;
const botoes = () => alerta.mock.calls[0][2] as Botao[];
const assentar = () => new Promise((r) => setImmediate(r));

beforeEach(() => {
  jest.clearAllMocks();
  esquecerHorariosOcupados();
  esquecerMostrados();
  (SecureStore.getItemAsync as jest.Mock).mockResolvedValue(null);
  alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  recarregar = jest.spyOn(queryClient, 'invalidateQueries').mockResolvedValue(undefined);
  usePedidoDeCorteStore.setState({ pedidos: [guardado] });
});
afterEach(() => {
  alerta.mockRestore();
  recarregar.mockRestore();
});

describe('horarioOcupado', () => {
  it('só com CUT_EXPIRED, SLOT_TAKEN e o id do pedido', () => {
    expect(horarioOcupado(DO_PUSH)).toEqual({ cutRequestId: 'c1', establishmentId: 'e1', professionalId: 'p1' });
    expect(horarioOcupado({ ...DO_PUSH, professionalId: undefined })?.professionalId).toBeNull();
    for (const d of [null, {}, { ...DO_PUSH, reason: undefined }, { ...DO_PUSH, type: 'CUT_REFUSED' }, { ...DO_PUSH, cutRequestId: '' }]) {
      expect(horarioOcupado(d)).toBeNull();
    }
  });
});

describe('com o app aberto', () => {
  it('avisa com o texto do servidor, tira o pedido do aparelho e recarrega a lista', async () => {
    mostrarAvisoComAppAberto({ title: 'x', body: TEXTO, data: DO_PUSH });
    expect(alerta.mock.calls[0].slice(0, 2)).toEqual(['Horário ocupado', TEXTO]);
    await assentar();
    expect(usePedidoDeCorteStore.getState().pedidos).toEqual([]);
    expect(recarregar).toHaveBeenCalledWith({ queryKey: ['cut-requests-mine'] });
  });

  // horario-ocupado-com-x (DEC-535): sem "Agora não"; o fechar é o X da caixa.
  it('“Escolher outro” leva ao profissional; o X só fecha', () => {
    mostrarAvisoComAppAberto({ body: TEXTO, data: DO_PUSH });
    expect(botoes().map((b) => b.text)).toEqual(['Fechar', 'Escolher outro']);
    expect(alerta.mock.calls[0][3]).toEqual({ cancelarNoX: true });
    expect(botoes()[0].onPress).toBeUndefined();
    expect(mockAbrirLoja).not.toHaveBeenCalled();
    botoes()[1].onPress?.();
    expect(mockAbrirLoja).toHaveBeenCalledWith('e1', 'p1');
  });

  it('pelo WebSocket e pelo push, um aviso só; outro pedido avisa de novo', () => {
    avisarHorarioOcupado({ cutRequestId: 'c1', establishmentId: 'e1', professionalId: null }, TEXTO);
    mostrarAvisoComAppAberto({ body: TEXTO, data: DO_PUSH });
    expect(alerta).toHaveBeenCalledTimes(1);
    mostrarAvisoComAppAberto({ body: TEXTO, data: { ...DO_PUSH, cutRequestId: 'c2' } });
    expect(alerta).toHaveBeenCalledTimes(2);
  });

  // medicao-na-fila (DEC-490): o horário ocupado também é uma resposta à solicitação.
  it('conta a resposta uma vez, mesmo pelo WebSocket e pelo push', async () => {
    avisarHorarioOcupado({ cutRequestId: 'c1', establishmentId: 'e1', professionalId: null }, TEXTO);
    mostrarAvisoComAppAberto({ body: TEXTO, data: DO_PUSH });
    await assentar();
    expect(mockMedir.mock.calls).toEqual([['recebeu_resposta', { resposta: 'nao_aceita' }]]);
  });

  it('sem o profissional na mensagem, usa o do pedido guardado', async () => {
    avisarHorarioOcupado({ cutRequestId: 'c1', establishmentId: null, professionalId: null }, '  ');
    expect(alerta.mock.calls[0][1]).toBe('O horário que você pediu acabou de ser ocupado. Escolha outro.');
    await assentar();
    botoes()[1].onPress?.();
    expect(mockAbrirLoja).toHaveBeenCalledWith('e1', 'p1');
  });

  it('sem saber a loja, só informa', () => {
    avisarHorarioOcupado({ cutRequestId: 'c9', establishmentId: null, professionalId: null }, TEXTO);
    expect(botoes()).toEqual([{ text: 'OK' }]);
    expect(alerta.mock.calls[0][3]).toBeUndefined();
  });
});

describe('o toque na notificação', () => {
  it('vai direto aos horários e não avisa de novo', () => {
    abrirDoHorarioOcupado(horarioOcupado(DO_PUSH)!);
    expect(mockAbrirLoja).toHaveBeenCalledWith('e1', 'p1');
    mostrarAvisoComAppAberto({ body: TEXTO, data: DO_PUSH });
    expect(alerta).not.toHaveBeenCalled();
  });

  it('app aberto pelo toque: lê os pedidos guardados antes de tirar o que acabou', async () => {
    const outro = { ...guardado, id: 'c2', professionalId: 'p2' };
    usePedidoDeCorteStore.setState({ pedidos: [] });
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValue(JSON.stringify([guardado, outro]));
    abrirDoHorarioOcupado(horarioOcupado(DO_PUSH)!);
    await assentar();
    expect(usePedidoDeCorteStore.getState().pedidos).toEqual([outro]);
  });

  it('sem saber a loja, não navega', () => {
    abrirDoHorarioOcupado({ cutRequestId: 'c9', establishmentId: null, professionalId: null });
    expect(mockAbrirLoja).not.toHaveBeenCalled();
  });
});
