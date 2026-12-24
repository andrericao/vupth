/**
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Manaus"}
 */
import { comFuso, quandoDoPedido } from '@domain/queue/horarioDoCorte';
import {
  dataISO,
  HorariosDaLoja,
  proximaAbertura,
  resumoDeHoje,
  semanaParaExibir,
  textoDaFaixa,
  textoDaProximaAbertura,
} from '@domain/establishment/horarios';
import { horariosOcupadosDeHoje } from '@domain/encaixe/horarios';
import { formatClockTime } from '@domain/queue/types';
import { horariosDoDia } from '@domain/schedule/encaixe';

// Fuso do aparelho (faltas-de-teste, CLI-23): os mesmos casos de agenda e "hoje", com o celular em
// America/Manaus. Fora daqui eles rodam so no fuso do PC.
import './horarioDoCorte.test';
import './agenda.test';
import './slots.test';
import './days.test';
import './meusAgendamentos.test';

describe('celular em America/Manaus', () => {
  it('o fuso vale mesmo neste arquivo', () => {
    expect(new Date('2026-12-24T12:00:00Z').getTimezoneOffset()).toBe(240);
  });

  it('perto da meia-noite, "hoje" e a data são os do celular, não os de UTC', () => {
    // 24/12 às 23:30 no celular: em UTC já é dia 25.
    const agora = new Date(2026, 11, 24, 23, 30);
    expect(agora.getUTCDate()).toBe(25);
    expect(dataISO(agora)).toBe('2026-12-24');
    expect(quandoDoPedido(new Date(2026, 11, 25, 0, 30), agora.getTime())).toBe('amanhã às 00:30');
  });

  it('o horário escolhido vai ao servidor com o fuso do celular', () => {
    expect(comFuso(new Date('2026-12-27T13:00:00Z'))).toBe('2026-12-27T09:00:00-04:00');
  });
});

// DEC-518 (André, 24/12): a loja abre das 09:00 às 18:00 de Brasília; em Manaus, das 08:00 às 17:00.
describe('o horário da loja aparece no fuso do cliente', () => {
  const quinta = new Date(2026, 11, 24); // 24/12/2026
  const loja = (opens: string, closes: string): HorariosDaLoja => ({
    configured: true,
    weekly: [
      { day: 'THURSDAY', closed: false, opens, closes },
      { day: 'FRIDAY', closed: false, opens, closes },
    ],
    exceptions: [],
    upcoming: [{ date: '2026-12-25', day: 'FRIDAY', closed: false, opens, closes }],
  });
  const livres = (dia: Date, agora: Date, h: HorariosDaLoja) => {
    const r = horariosDoDia({ dia, agoraMs: agora.getTime(), horarios: h, agenda: null, minutosDoServico: 60 });
    return r.tipo === 'livres' ? r.horarios : [];
  };

  it('os horários de agendar vão do abrir ao fechar da loja, sem perder a primeira hora nem passar da última', () => {
    const r = livres(new Date(2026, 11, 25), quinta, loja('09:00', '18:00'));
    expect(formatClockTime(r[0])).toBe('08:00');
    expect(r[0].toISOString()).toBe('2026-12-25T12:00:00.000Z'); // 09:00 em Brasília
    expect(r[r.length - 1].toISOString()).toBe('2026-12-25T20:00:00.000Z'); // 17:00 em Brasília, com 1 h de serviço
  });

  it('os ocupados de hoje usam a mesma conta', () => {
    const agora = new Date(2026, 11, 24, 7, 0);
    const fim = new Date('2026-12-24T14:00:00Z').toISOString(); // a fila vai até 11:00 de Brasília
    const r = horariosOcupadosDeHoje({
      agoraMs: agora.getTime(),
      horarios: loja('09:00', '18:00'),
      agenda: { frame: { projectedQueueEnd: fim }, blocks: [] },
      minutosDoServico: 30,
    });
    expect(r.map(formatClockTime)).toEqual(['08:00', '08:30', '09:00', '09:30']);
  });

  it('a loja que abre à meia-noite não oferece, no dia escolhido, horário da véspera', () => {
    const r = livres(new Date(2026, 11, 25), quinta, loja('00:00', '23:59'));
    expect(r[0]).toEqual(new Date(2026, 11, 25, 0, 0));
  });

  it('os textos da loja: a semana, hoje, quando reabre e o card da lista', () => {
    const h = loja('09:00', '18:00');
    expect(semanaParaExibir(h, quinta).map((l) => l.texto)).toEqual(['08:00 às 17:00', '08:00 às 17:00']);
    expect(resumoDeHoje(h, quinta)).toBe('Hoje, 08:00 às 17:00');
    expect(proximaAbertura(h, quinta)).toBe('Reabre amanhã, 08:00');
    expect(textoDaProximaAbertura({ date: '2026-12-25', opens: '09:00:00' }, quinta)).toBe('Abre amanhã, 08:00');
    // Abre 00:30 do dia 25 em Brasília: aqui ainda é dia 24.
    expect(textoDaProximaAbertura({ date: '2026-12-25', opens: '00:30' }, quinta)).toBe('Abre hoje, 23:30');
    expect(textoDaFaixa({ closed: false, opens: '08:00', closes: '08:00' }, quinta)).toBe('24 horas');
  });
});
