/**
 * O horario da loja, sem o fuso, e o de Sao Paulo (DEC-519): estes casos sao com o celular la. O CI roda em UTC.
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Sao_Paulo"}
 */
import { clientesAntesDe, horariosOcupadosDeHoje } from '@domain/encaixe/horarios';
import { dataISO } from '@domain/establishment/horarios';
import { QueueMember } from '@services/queueService';

// pedir-encaixe (CLI-25, mockup ②): hoje, os horarios que o Agendar nao oferece viram "ocupados" (encaixe).
const hoje = new Date(2026, 10, 8);
const as = (h: number, m = 0) => new Date(2026, 10, 8, h, m).getTime();
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const horarios = (opens: string, closes: string, closed = false) =>
  ({ configured: true, weekly: [], exceptions: [], upcoming: [{ date: dataISO(hoje), day: 'SUNDAY', closed, opens, closes }] }) as never;

describe('horariosOcupadosDeHoje', () => {
  it('a fila e o horário reservado viram ocupados; os livres ficam no Agendar', () => {
    const r = horariosOcupadosDeHoje({
      agoraMs: as(9, 10),
      horarios: horarios('09:00', '12:00'),
      agenda: { frame: { projectedQueueEnd: new Date(as(10)).toISOString() }, blocks: [{ start: new Date(as(11)).toISOString(), durationMinutes: 30 }] },
      minutosDoServico: 30,
    });
    expect(r.map(hhmm)).toEqual(['09:30', '11:00']);
  });

  it('loja fechada, sem horário ou sem a faixa de hoje: nada', () => {
    const base = { agoraMs: as(9), agenda: null, minutosDoServico: 30 };
    expect(horariosOcupadosDeHoje({ ...base, horarios: horarios('09:00', '12:00', true) })).toEqual([]);
    expect(horariosOcupadosDeHoje({ ...base, horarios: null })).toEqual([]);
    expect(horariosOcupadosDeHoje({ ...base, horarios: horarios('', '') })).toEqual([]);
  });

  it('fecha depois da meia-noite: a janela vira o dia', () => {
    const r = horariosOcupadosDeHoje({
      agoraMs: as(23, 0),
      horarios: horarios('22:00', '01:00'),
      agenda: { frame: { projectedQueueEnd: new Date(as(24)).toISOString() }, blocks: [] },
      minutosDoServico: 30,
    });
    expect(r.map(hhmm)).toEqual(['23:00', '23:30']);
  });
});

describe('clientesAntesDe', () => {
  const m = (status: string, scheduledTime: number, targetTime?: number): QueueMember => ({
    id: String(scheduledTime),
    clientId: null,
    clientName: null,
    status,
    scheduledTime: new Date(scheduledTime).toISOString(),
    estimatedMinutes: 30,
    isIntent: false,
    targetTime: targetTime ? new Date(targetTime).toISOString() : null,
  });

  it('conta quem espera e começa antes; quem está sendo atendido não conta', () => {
    const fila = [m('IN_PROGRESS', as(9)), m('SCHEDULED', as(9, 30)), m('LATE', as(10)), m('SCHEDULED', as(11)), m('SCHEDULED', as(9), as(12))];
    expect(clientesAntesDe(fila, as(10, 30))).toBe(2);
    expect(clientesAntesDe(fila, as(9))).toBe(0);
    expect(clientesAntesDe(null, as(10))).toBe(0);
    expect(clientesAntesDe([{ ...m('SCHEDULED', as(9)), scheduledTime: 'x' }], as(10))).toBe(0);
  });
});
