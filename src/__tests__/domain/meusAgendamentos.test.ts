import {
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

describe('multaDoCancelamento (DEC-211)', () => {
  const min = (m: number) => new Date(AGORA.getTime() + m * 60_000).toISOString();
  it('1 h ou mais: sem multa; menos de 1 h: R$ 3; 30 min ou menos (ou passado): R$ 5', () => {
    expect(multaDoCancelamento(ag('a', min(60)), AGORA)).toBe(0);
    expect(multaDoCancelamento(ag('a', min(59)), AGORA)).toBe(3);
    expect(multaDoCancelamento(ag('a', min(-5)), AGORA)).toBe(5);
    expect(multaDoCancelamento(ag('a', min(31)), AGORA)).toBe(3);
    expect(multaDoCancelamento(ag('a', min(30)), AGORA)).toBe(5);
  });
  it('vale o horário previsto quando há; data ruim, sem multa', () => {
    expect(multaDoCancelamento(ag('a', min(90), min(45)), AGORA)).toBe(3);
    expect(multaDoCancelamento(ag('a', 'x'), AGORA)).toBe(0);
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
