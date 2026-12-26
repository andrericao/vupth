/**
 * O dia e a hora sao os da loja, e sem o fuso vale Sao Paulo (DEC-519): estes casos sao com o celular la. O CI roda em UTC.
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Sao_Paulo"}
 */
import {
  faixaDaTolerancia,
  filtrarAgendamentos,
  multaDoCancelamento,
  perguntaDoCancelamento,
  vazioDoFiltro,
} from '@domain/schedule/meusAgendamentos';
import type { IntentionResponse } from '@services/intentionsService';

const AGORA = new Date(2026, 11, 10, 10, 0);
const em = (dias: number, hora = 12) => new Date(2026, 11, 10 + dias, hora, 0).toISOString();
const ag = (id: string, desiredTime: string, estimatedStartTime = '') =>
  ({ id, desiredTime, estimatedStartTime }) as IntentionResponse;

describe('filtrarAgendamentos (CLI-30)', () => {
  const lista = [ag('hoje', em(0)), ag('d6', em(6)), ag('d7', em(7)), ag('d29', em(29)), ag('d30', em(30)), ag('ontem', em(-1)), ag('ruim', 'x')];

  it('Hoje: só o dia de hoje', () => {
    expect(filtrarAgendamentos(lista, 'HOJE', AGORA).map((a) => a.id)).toEqual(['hoje']);
  });
  it('7 dias: hoje e os 6 seguintes', () => {
    expect(filtrarAgendamentos(lista, 'SEMANA', AGORA).map((a) => a.id)).toEqual(['hoje', 'd6']);
  });
  it('30 dias: até o 29º dia depois de hoje', () => {
    expect(filtrarAgendamentos(lista, 'MES', AGORA).map((a) => a.id)).toEqual(['hoje', 'd6', 'd7', 'd29']);
  });
});

describe('multaDoCancelamento (DEC-314: o valor do servidor)', () => {
  it('usa o exitPenaltyValue como vem; sem ele, ou zero, sem multa', () => {
    expect(multaDoCancelamento({ exitPenaltyValue: '3.00' })).toBe(3);
    expect(multaDoCancelamento({ exitPenaltyValue: 5 })).toBe(5);
    expect(multaDoCancelamento({ exitPenaltyValue: '0.00' })).toBe(0);
    expect(multaDoCancelamento({})).toBe(0);
    expect(multaDoCancelamento({ exitPenaltyValue: 'x' })).toBe(0);
  });
});

describe('faixaDaTolerancia (D15)', () => {
  it('grátis até HH:MM só enquanto vale', () => {
    expect(faixaDaTolerancia({ toleranceUntil: new Date(2026, 11, 10, 10, 7).toISOString() }, AGORA)).toBe('Cancele grátis até 10:07');
    expect(faixaDaTolerancia({ toleranceUntil: new Date(2026, 11, 10, 9, 59).toISOString() }, AGORA)).toBeNull();
    expect(faixaDaTolerancia({ toleranceUntil: null }, AGORA)).toBeNull();
  });
});

describe('textos', () => {
  it('a pergunta só fala de multa quando há', () => {
    expect(perguntaDoCancelamento('Bia', 0)).toBe('Cancelar o agendamento com Bia?');
    expect(perguntaDoCancelamento('Bia', 3)).toContain('gera multa de R$ 3,00 no próximo atendimento');
  });
  it('o vazio de cada período', () => {
    expect(vazioDoFiltro('HOJE')).toBe('Nenhum agendamento para hoje.');
    expect(vazioDoFiltro('SEMANA')).toBe('Nenhum agendamento nos próximos 7 dias.');
    expect(vazioDoFiltro('MES')).toBe('Nenhum agendamento nos próximos 30 dias.');
  });
});
