/**
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Sao_Paulo"}
 */
import { computeAvailableSlots } from '@domain/schedule/slots';
import { horariosDoDia } from '@domain/schedule/encaixe';
import { formatClockTime } from '@domain/queue/types';

// horarios-a-partir-do-fim-do-anterior (DEC-475, André 23/12): depois de cada marcado, a contagem recomeça no fim dele.
const at = (hhmm: string, dia = 15) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(2026, 6, dia, h, m).getTime();
};
const bloco = ([de, ate]: string[]) => ({ startMs: at(de), durationMinutes: (at(ate) - at(de)) / 60000 });
const oferecidos = (expediente: string[], marcados: string[][], minutos: number) =>
  computeAvailableSlots({
    floorMs: at(expediente[0]), closingMs: at(expediente[1]), blocks: marcados.map(bloco), serviceMinutes: minutos,
  }).map(formatClockTime);

describe('DEC-475 — a tabela de casos do André', () => {
  it.each<[string, string[], string[][], number, string[]]>([
    ['1 dia vazio', ['09:00', '12:00'], [], 50, ['09:00', '09:30', '10:00', '10:30', '11:00']],
    ['2 primeiro do dia de 50 min', ['09:00', '12:00'], [['09:00', '09:50']], 30, ['09:50', '10:20', '10:50', '11:20']],
    ['3 depois do primeiro, serviço de 50 min', ['09:00', '12:00'], [['09:00', '09:50']], 50, ['09:50', '10:20', '10:50']],
    ['4 entre dois, cabem vários, e depois do último até fechar', ['09:00', '14:00'], [['09:00', '09:50'], ['11:20', '12:00']], 30, ['09:50', '10:20', '10:50', '12:00', '12:30', '13:00', '13:30']],
    ['5 entre dois, encaixa exato', ['09:00', '14:00'], [['09:00', '09:50'], ['10:40', '12:00']], 50, ['09:50', '12:00', '12:30', '13:00']],
    ['6 entre dois, falta 1 min', ['09:00', '14:00'], [['09:00', '09:50'], ['10:39', '12:00']], 50, ['12:00', '12:30', '13:00']],
    ['7 dois vãos, cada um com o seu começo', ['09:00', '13:00'], [['09:00', '09:50'], ['10:50', '11:35']], 30, ['09:50', '10:20', '11:35', '12:05']],
    ['8 marcados colados', ['09:00', '12:00'], [['09:00', '09:50'], ['09:50', '10:35']], 30, ['10:35', '11:05']],
    ['9 marcados que se cruzam', ['09:00', '12:00'], [['09:00', '10:00'], ['09:30', '10:25']], 30, ['10:25', '10:55', '11:25']],
    ['10 vão antes do primeiro marcado', ['09:00', '12:00'], [['10:10', '11:00']], 50, ['09:00', '11:00']],
    ['11 serviços somados (30 + 25)', ['09:00', '12:00'], [['09:00', '09:50']], 55, ['09:50', '10:20', '10:50']],
    ['12 serviço de 2 h entre marcados', ['09:00', '15:00'], [['09:00', '09:50'], ['12:20', '13:00']], 120, ['09:50', '10:20', '13:00']],
    ['13 termina na hora de fechar', ['09:00', '10:40'], [['09:00', '09:50']], 50, ['09:50']],
    ['14 passaria da hora de fechar', ['09:00', '10:39'], [['09:00', '09:50']], 50, []],
    ['15 entre marcados, a loja fecha no fim do último', ['09:00', '12:00'], [['09:00', '09:50'], ['11:20', '12:00']], 30, ['09:50', '10:20', '10:50']],
    ['16 dia cheio', ['09:00', '12:00'], [['09:00', '12:00']], 30, []],
  ])('%s', (_caso, expediente, marcados, minutos, esperado) => {
    expect(oferecidos(expediente, marcados, minutos)).toEqual(esperado);
  });
});

describe('DEC-475 — os casos que faltavam', () => {
  it('os marcados fora de ordem dão a mesma lista', () => {
    const [a, b] = [['09:00', '09:50'], ['10:50', '11:35']];
    expect(oferecidos(['09:00', '13:00'], [b, a], 30)).toEqual(oferecidos(['09:00', '13:00'], [a, b], 30));
  });

  it('cancelar um marcado devolve o vão, na contagem do que sobrou', () => {
    const antes = [['09:00', '09:50'], ['09:50', '10:35']];
    expect(oferecidos(['09:00', '12:00'], antes, 30)).toEqual(['10:35', '11:05']);
    expect(oferecidos(['09:00', '12:00'], antes.slice(0, 1), 30)).toEqual(['09:50', '10:20', '10:50', '11:20']);
    expect(oferecidos(['09:00', '12:00'], [], 30)[0]).toBe('09:00');
  });

  it('o marcado que acaba com segundos: o minuto cheio seguinte, sem invadir', () => {
    const fim = at('09:50') + 20_000;
    const [primeiro] = computeAvailableSlots({
      floorMs: at('09:00'), closingMs: at('12:00'), serviceMinutes: 30,
      blocks: [{ startMs: fim - 50 * 60000, durationMinutes: 50 }],
    });
    expect(formatClockTime(primeiro)).toBe('09:51');
    expect(primeiro.getSeconds()).toBe(0);
    expect(primeiro.getTime()).toBeGreaterThanOrEqual(fim);
  });

  it('hoje no meio de um marcado: a partir do fim dele; sem marcado, a grade do relógio como antes', () => {
    const hoje = (blocks: { startMs: number; durationMinutes: number }[]) =>
      computeAvailableSlots({ floorMs: at('09:10'), closingMs: at('11:00'), blocks, serviceMinutes: 30 }).map(formatClockTime);
    expect(hoje([bloco(['09:00', '09:50'])])).toEqual(['09:50', '10:20']);
    expect(hoje([])).toEqual(['09:30', '10:00', '10:30']);
  });

  const noDia = (opens: string, closes: string, blocks: { start: string; durationMinutes: number; type?: string }[], minutosDoServico: number) => {
    const r = horariosDoDia({
      dia: new Date(2026, 6, 15), agoraMs: at('07:00', 14), minutosDoServico,
      horarios: { configured: true, weekly: [{ day: 'WEDNESDAY', closed: false, opens, closes }], exceptions: [], upcoming: [] },
      agenda: { frame: null, blocks },
    });
    return r.tipo === 'livres' ? r.horarios : [];
  };
  const iso = (hhmm: string, dia = 15) => new Date(at(hhmm, dia)).toISOString();

  it('refeição no meio: depois dela, a contagem também recomeça no fim', () => {
    expect(noDia('09:00', '12:00', [{ start: iso('10:00'), durationMinutes: 45, type: 'BREAK' }], 30).map(formatClockTime))
      .toEqual(['09:00', '09:30', '10:45', '11:15']);
  });

  it('vira o dia (22:00 às 02:00): o marcado que passa da meia-noite', () => {
    const r = noDia('22:00', '02:00', [{ start: iso('23:30'), durationMinutes: 50 }], 30);
    expect(r.map(formatClockTime)).toEqual(['22:00', '22:30', '23:00', '00:20', '00:50', '01:20']);
    expect(r[3].getDate()).toBe(16);
  });

  it('24 horas: depois do marcado, até o fim do dia', () => {
    const r = noDia('00:00', '00:00', [{ start: iso('00:00'), durationMinutes: 50 }], 30).map(formatClockTime);
    expect(r.slice(0, 3)).toEqual(['00:50', '01:20', '01:50']);
    expect(r[r.length - 1]).toBe('23:20');
  });
});
