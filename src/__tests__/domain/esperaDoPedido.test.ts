import { ESPERAS_DO_PEDIDO, tempoRestanteDoPedido } from '@domain/queue/esperaDoPedido';

// pedido-de-fora-da-fila (DEC-289, Backend 64bad8e7).
const T0 = Date.parse('2026-12-01T18:00:00Z');
const daqui = (min: number) => new Date(T0 + min * 60000).toISOString();

describe('pedido de fora da fila: quanto espera', () => {
  it('as três esperas que o servidor aceita, nesta ordem', () => {
    expect(ESPERAS_DO_PEDIDO.map((e) => e.minutos)).toEqual([30, 60, 120]);
    expect(ESPERAS_DO_PEDIDO.map((e) => e.rotulo)).toEqual(['30 minutos', '1 hora', '2 horas']);
  });

  it.each([
    [25, 'faltam 25 min'],
    [59, 'faltam 59 min'],
    [60, 'falta 1 h'],
    [70, 'falta 1 h 10 min'],
    [120, 'faltam 2 h'],
    [135, 'faltam 2 h 15 min'],
    [1, 'expira em instantes'],
    [0, 'expira em instantes'],
    [-5, 'expira em instantes'],
  ])('%i min → %s', (min, texto) => {
    expect(tempoRestanteDoPedido(daqui(min), T0)).toBe(texto);
  });

  it('sem prazo (dentro da fila) ou data inválida: nada', () => {
    expect(tempoRestanteDoPedido(null, T0)).toBeNull();
    expect(tempoRestanteDoPedido(undefined, T0)).toBeNull();
    expect(tempoRestanteDoPedido('ontem', T0)).toBeNull();
  });
});
