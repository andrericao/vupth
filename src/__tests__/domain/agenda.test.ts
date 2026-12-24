/**
 * O dia e a hora sao os da loja, e sem o fuso vale Sao Paulo (DEC-519): estes casos sao com o celular la. O CI roda em UTC.
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Sao_Paulo"}
 */
import { groupIntentionsByDay, textoDoAgendamento } from '../../domain/schedule/agenda';
import { IntentionResponse } from '../../services/intentionsService';

function intention(id: string, desiredTime: string): IntentionResponse {
  return {
    id,
    establishmentId: 'est-1',
    establishmentName: 'Barbearia',
    professionalId: 'prof-1',
    professionalName: 'Carlos',
    clientId: 'cli-1',
    clientName: 'Joao',
    services: [],
    status: 'INTENTION',
    totalValue: 35,
    estimatedMinutes: 30,
    desiredTime,
    estimatedStartTime: desiredTime,
  };
}

// now fixo: 15/jul/2026 09:00 local
const now = new Date(2026, 6, 15, 9, 0);
const iso = (d: number, h: number) => new Date(2026, 6, d, h, 0).toISOString();

describe('groupIntentionsByDay', () => {
  it('agrupa por dia com rótulos Hoje/Amanhã/dd-mm, ordenando por horário', () => {
    const groups = groupIntentionsByDay(
      [intention('c', iso(17, 10)), intention('a', iso(15, 17)), intention('b', iso(16, 9))],
      now,
    );

    expect(groups.map((g) => g.dayLabel)).toEqual(['Hoje', 'Amanhã', '17/07']);
    expect(groups.map((g) => g.items.map((i) => i.id))).toEqual([['a'], ['b'], ['c']]);
  });

  it('mantém múltiplas intenções do mesmo dia juntas e em ordem de horário', () => {
    const groups = groupIntentionsByDay(
      [intention('tarde', iso(16, 17)), intention('manha', iso(16, 9))],
      now,
    );

    expect(groups).toHaveLength(1);
    expect(groups[0].items.map((i) => i.id)).toEqual(['manha', 'tarde']);
  });

  it('ignora desiredTime inválido sem quebrar', () => {
    const groups = groupIntentionsByDay(
      [intention('ok', iso(15, 17)), intention('ruim', 'não-é-data')],
      now,
    );

    expect(groups).toHaveLength(1);
    expect(groups[0].items.map((i) => i.id)).toEqual(['ok']);
  });

  it('lojas em fusos diferentes: cada uma no seu dia, e os dias em ordem', () => {
    // 23:30 de 15/07 em São Paulo; o mesmo instante é 00:30 de 16/07 em Noronha.
    const as2330 = '2026-07-16T02:30:00Z';
    const groups = groupIntentionsByDay(
      [
        { ...intention('noronha', as2330), time_zone: 'America/Noronha' },
        { ...intention('sp', '2026-07-16T02:40:00Z'), time_zone: 'America/Sao_Paulo' },
        intention('sem-campo', '2026-07-16T12:00:00Z'),
      ],
      now,
    );
    expect(groups.map((g) => [g.dayLabel, g.items.map((i) => i.id)])).toEqual([
      ['Hoje', ['sp']],
      ['Amanhã', ['noronha', 'sem-campo']],
    ]);
  });

  it('lista vazia → sem grupos', () => {
    expect(groupIntentionsByDay([], now)).toEqual([]);
  });
});

describe('textoDoAgendamento', () => {
  it('mostra o dia e a hora com dois dígitos, no horário do aparelho', () => {
    const desiredTime = new Date(2030, 0, 5, 9, 7).toISOString();
    expect(textoDoAgendamento(desiredTime)).toBe('Agendado para 05/01 às 09:07');
  });
});
