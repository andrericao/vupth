import { Alert } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';

import { ESPERA_DA_CONTAGEM_MS, useAvisoDeAtraso } from '@hooks/useAvisoDeAtraso';
import { useCienciaStore } from '@stores/cienciaStore';
import { useQueueStore } from '@stores/queueStore';

// "Não podemos agir na surdina" (Andre, 18/09). O aviso do atraso espera o
// TOQUE — e o toque é o registro de que o cliente soube.

jest.mock('expo-secure-store');
const mockAbrir = jest.fn();
jest.mock('@routes/navigationRef', () => ({ abrirMudarMinhaVez: (f: unknown) => mockAbrir(f) }));

function porNaFila(status: string, attendanceId = 'a1', lateCount: number | null | undefined = 1) {
  useQueueStore.setState({
    activeQueue: {
      attendanceId,
      professionalId: 'p1',
      professionalName: 'Carlos',
      establishmentId: 'e1',
      establishmentName: 'Barbearia',
      enteredAt: Date.now(),
      estimatedMinutes: null,
      status,
      lateCount,
    } as never,
  });
}

describe('useAvisoDeAtraso', () => {
  let alerta: jest.SpyInstance;

  beforeEach(() => {
    alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    useCienciaStore.setState({ ids: [] });
    useQueueStore.setState({ activeQueue: null } as never);
  });

  afterEach(() => alerta.mockRestore());

  it('atrasou: avisa, e a caixa NÃO fecha por fora — clicar ao lado não vale por "eu soube"', () => {
    porNaFila('LATE');
    renderHook(() => useAvisoDeAtraso());

    expect(alerta).toHaveBeenCalledTimes(1);
    const [titulo, mensagem, botoes, opcoes] = alerta.mock.calls[0] as [
      string, string, { text: string; onPress?: () => void }[], { cancelable?: boolean },
    ];
    // Esboço de 26/09: tom positivo e "Adiar" no mesmo aviso.
    expect(titulo).toBe('Você trocou de lugar');
    expect(mensagem).toMatch(/Esteja na loja em até 5 minutos/);
    expect(mensagem).toMatch(/Este é o seu 1º atraso/);
    expect(botoes.map((b) => b.text)).toEqual(['Adiar', 'Entendi']);
    expect(opcoes.cancelable).toBe(false);
  });

  // modais-de-alerta (CLI-24): antes da multa o aviso e de atencao; no 3o atraso e de dinheiro, com o selo Multa.
  it('o tipo do modal: atenção antes da multa, dinheiro no 3º atraso', () => {
    porNaFila('LATE');
    renderHook(() => useAvisoDeAtraso());
    expect((alerta.mock.calls[0][3] as { tipo: string }).tipo).toBe('atencao');
    alerta.mockClear();
    useQueueStore.setState({ activeQueue: { ...useQueueStore.getState().activeQueue!, attendanceId: 'a9', lateCount: 3 } as never });
    renderHook(() => useAvisoDeAtraso());
    expect(alerta.mock.calls[0][3]).toMatchObject({ cancelable: false, tipo: 'dinheiro', selo: 'Multa' });
  });

  it('o toque registra a ciência — e o aviso não volta', async () => {
    porNaFila('LATE');
    const { rerender } = renderHook(() => useAvisoDeAtraso());
    const [, , botoes] = alerta.mock.calls[0] as [string, string, { onPress?: () => void }[]];

    await act(async () => {
      botoes[botoes.length - 1].onPress!();
    });
    expect(useCienciaStore.getState().ids).toEqual(['a1']);

    alerta.mockClear();
    rerender({});
    expect(alerta).not.toHaveBeenCalled();
  });

  it('quem já soube não é avisado de novo nem ao reabrir o app', () => {
    useCienciaStore.setState({ ids: ['a1'] });
    porNaFila('LATE');
    renderHook(() => useAvisoDeAtraso());
    expect(alerta).not.toHaveBeenCalled();
  });

  it('fila normal não avisa nada', () => {
    porNaFila('SCHEDULED');
    renderHook(() => useAvisoDeAtraso());
    expect(alerta).not.toHaveBeenCalled();
  });

  it('atraso de OUTRO atendimento avisa de novo — a ciência é por atendimento', async () => {
    useCienciaStore.setState({ ids: ['a1'] });
    porNaFila('LATE', 'a2');
    renderHook(() => useAvisoDeAtraso());
    expect(alerta).toHaveBeenCalledTimes(1);
  });

  it('"Adiar" registra a ciência e abre o Mudar minha vez da fila', async () => {
    porNaFila('LATE');
    renderHook(() => useAvisoDeAtraso());
    const [, , botoes] = alerta.mock.calls[0] as [string, string, { text: string; onPress?: () => void }[]];
    await act(async () => {
      botoes.find((b) => b.text === 'Adiar')!.onPress!();
    });
    expect(useCienciaStore.getState().ids).toEqual(['a1']);
    expect(mockAbrir).toHaveBeenCalledWith(expect.objectContaining({ professionalId: 'p1', establishmentId: 'e1' }));
  });

  // Bateria 2026-11-13_141220 (21.0B): o LATE chegou antes do lateCount e o aviso saiu sem a contagem.
  describe('LATE sem a contagem do servidor', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('espera a contagem chegar e avisa com ela, uma vez só', () => {
      // `null`, nao `undefined`: o `undefined` cairia no padrao (1) do `porNaFila`.
      porNaFila('LATE', 'a1', null);
      renderHook(() => useAvisoDeAtraso());
      expect(alerta).not.toHaveBeenCalled();

      act(() => {
        useQueueStore.setState({ activeQueue: { ...useQueueStore.getState().activeQueue!, lateCount: 1 } as never });
      });
      expect(alerta).toHaveBeenCalledTimes(1);
      expect(alerta.mock.calls[0][1]).toMatch(/Este é o seu 1º atraso/);

      act(() => {
        useQueueStore.setState({ activeQueue: { ...useQueueStore.getState().activeQueue!, lateCount: 2 } as never });
        jest.advanceTimersByTime(ESPERA_DA_CONTAGEM_MS);
      });
      expect(alerta).toHaveBeenCalledTimes(1);
    });

    it('a contagem não veio: avisa sem ela depois da espera', () => {
      porNaFila('LATE', 'a1', null);
      renderHook(() => useAvisoDeAtraso());
      act(() => {
        jest.advanceTimersByTime(ESPERA_DA_CONTAGEM_MS - 1);
      });
      expect(alerta).not.toHaveBeenCalled();
      act(() => {
        jest.advanceTimersByTime(1);
      });
      expect(alerta).toHaveBeenCalledTimes(1);
      expect(alerta.mock.calls[0][1]).toMatch(/Sem multa por enquanto/);
    });
  });
});
