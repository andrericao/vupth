import {
  estadoDoAtendimento,
  horarioDoAtendimento,
  outrosAtendimentos,
  servicosDoAtendimento,
} from '@domain/attendance/outrosAtendimentos';
import type { ClientAttendance } from '@services/attendanceService';

// cliente-em-duas-lojas (DEC-599, mockup ②): a segunda loja aparece em Atendimentos.
const base = {
  id: 'a',
  status: 'SCHEDULED',
  professionalName: 'Ricardo',
  scheduledTime: '2026-12-26T15:00:00Z',
  startTime: null,
  services: [{ id: 's', customName: 'Corte', estimatedMinutes: 30 }],
} as unknown as ClientAttendance;
const em = (id: string, status: string, extra = {}) => ({ ...base, id, status, ...extra }) as ClientAttendance;
const hora = (h: number, m: number) => new Date(2026, 11, 26, h, m).getTime();

describe('outrosAtendimentos', () => {
  it('traz os vivos, menos a fila que o app guarda; encerrado e cancelado ficam fora', () => {
    const lista = [em('a', 'SCHEDULED'), em('b', 'LATE'), em('c', 'IN_PROGRESS'), em('d', 'FINISHED'), em('e', 'CANCELLED')];
    expect(outrosAtendimentos(lista, 'a').map((a) => a.id)).toEqual(['b', 'c']);
  });

  it('sem fila guardada, fica fora a que o app vai guardar (a mais recente)', () => {
    const lista = [em('a', 'SCHEDULED'), em('b', 'SCHEDULED', { scheduledTime: '2026-12-26T18:00:00Z' })];
    expect(outrosAtendimentos(lista, null).map((a) => a.id)).toEqual(['a']);
  });

  it('com um atendimento só, nada a mais', () => {
    expect(outrosAtendimentos([em('a', 'SCHEDULED')], null)).toEqual([]);
    expect(outrosAtendimentos([], null)).toEqual([]);
  });
});

describe('o que o card diz', () => {
  it('estado e serviço (sem serviço, o profissional)', () => {
    expect(estadoDoAtendimento('SCHEDULED')).toBe('Na fila');
    expect(estadoDoAtendimento('LATE')).toBe('Você foi chamado');
    expect(estadoDoAtendimento('OUTRO')).toBe('');
    expect(servicosDoAtendimento(base)).toBe('Corte');
    expect(servicosDoAtendimento({ ...base, services: [] })).toBe('Ricardo');
  });

  it('na fila: a previsão do servidor; sem ela, Calculando...', () => {
    expect(horarioDoAtendimento(base, hora(15, 30), hora(14, 0))).toBe('Hoje às 15:30');
    expect(horarioDoAtendimento(base, null, hora(14, 0))).toBe('Calculando...');
  });

  it('em atendimento: o fim previsto; passado dele, ou sem início ou duração, nada', () => {
    const inicio = new Date(hora(15, 0)).toISOString();
    const agora = em('c', 'IN_PROGRESS', { startTime: inicio });
    expect(horarioDoAtendimento(agora, null, hora(15, 10))).toBe('Termina por volta de 15:30');
    expect(horarioDoAtendimento(agora, null, hora(15, 40))).toBeNull();
    expect(horarioDoAtendimento(em('c', 'IN_PROGRESS'), null, hora(15, 0))).toBeNull();
    expect(horarioDoAtendimento({ ...agora, services: [] }, null, hora(14, 50))).toBeNull();
  });

  it('pausado e chamado: só o estado', () => {
    expect(horarioDoAtendimento(em('c', 'PAUSED'), null, hora(15, 0))).toBeNull();
    expect(horarioDoAtendimento(em('c', 'LATE'), null, hora(15, 0))).toBeNull();
  });
});
