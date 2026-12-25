import { horariosOcupadosDeHoje } from '@domain/encaixe/horarios';
import { alvoNaLoja, complementoDaHora, dataNaLoja, diaNaLoja, horaNaLoja, instanteDaLoja, textoDaHora } from '@domain/establishment/fusoDaLoja';
import {
  dataISO,
  diaDaData,
  DiaResolvido,
  HorariosDaLoja,
  proximaAbertura,
  resumoDeHoje,
  semanaParaExibir,
  textoDaProximaAbertura,
} from '@domain/establishment/horarios';
import { horariosDoDia } from '@domain/schedule/encaixe';
import { quandoDoPedido } from '@domain/queue/horarioDoCorte';
import { avisoDeChegada } from '@domain/queue/avisoDeChegada';
import { avisoDoReagendamento } from '@domain/queue/horarioPedido';
import { avisoDoPedidoEnviado, pedidoDaResposta, textoDoAguardando } from '@domain/queue/pedidoDeCorte';
import { textoDoHorarioDaTroca, textoDoHorarioDoMeuPedido } from '@domain/queue/swap';
import { avisoDeChegada as chegadaDaTroca } from '@domain/queue/trocaFeita';
import { tituloDaVaga } from '@domain/vaga/vaga';
import { tituloDaQueda } from '@domain/queda/quedaBrusca';
import { groupIntentionsByDay, textoDoAgendamento } from '@domain/schedule/agenda';
import { faixaDaTolerancia, filtrarAgendamentos } from '@domain/schedule/meusAgendamentos';
import type { IntentionResponse } from '@services/intentionsService';

// Bateria do fuso-da-loja (DEC-519): os mesmos casos com o celular em cada fuso (um arquivo por fuso, `fuso*.test.ts`)
// e a loja em cada um dos quatro. O esperado vem do Intl, e nao da tabela do app.
export const FUSOS = ['America/Sao_Paulo', 'America/Manaus', 'America/Rio_Branco', 'America/Noronha'];

const partes = (ms: number, timeZone: string) => {
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(ms));
  const v = (t: string) => f.find((p) => p.type === t)!.value;
  return { hora: `${v('hour')}:${v('minute')}`, data: `${v('day')}/${v('month')}`, iso: `${v('year')}-${v('month')}-${v('day')}` };
};

const SEMANA = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'] as const;

const loja = (time_zone: string, opens: string, closes: string): HorariosDaLoja => {
  const upcoming: DiaResolvido[] = [];
  for (let i = 0; i < 5; i++) {
    const d = new Date(2026, 11, 24 + i);
    upcoming.push({ date: dataISO(d), day: diaDaData(d), closed: false, opens, closes });
  }
  return { configured: true, time_zone, weekly: SEMANA.map((day) => ({ day, closed: false, opens, closes })), exceptions: [], upcoming };
};

export function casosDeFuso(celular: string) {
  it('o fuso deste arquivo vale mesmo', () => {
    const ms = Date.parse('2026-12-24T12:00:00Z');
    expect(String(new Date(ms).getHours()).padStart(2, '0')).toBe(partes(ms, celular).hora.slice(0, 2));
  });

  describe.each(FUSOS)(`celular em ${celular}, loja em %s`, (fuso) => {
    const dia25 = new Date(2026, 11, 25);
    const instante = (dia: Date, hhmm: string) => instanteDaLoja(dia, hhmm, fuso) as number;
    const doisTextos = (ms: number) => {
      const l = partes(ms, fuso);
      const c = partes(ms, celular);
      if (l.hora === c.hora) return l.hora;
      return `${l.hora} (horário da loja) · ${c.hora}${l.data === c.data ? '' : ` de ${c.data}`} no seu celular`;
    };

    it.each(['00:00', '00:30', '10:00', '12:00', '22:30', '23:30'])('marcação às %s da loja: a hora, o dia e o texto', (hhmm) => {
      const ms = instante(dia25, hhmm);
      expect(partes(ms, fuso)).toEqual({ hora: hhmm, data: '25/12', iso: '2026-12-25' });
      expect(horaNaLoja(ms, fuso)).toBe(hhmm);
      expect(dataNaLoja(ms, fuso)).toBe('25/12');
      expect(textoDaHora(ms, fuso)).toBe(doisTextos(ms));
    });

    // De hora em hora por dois dias: o "hoje" vira num fuso e nao no outro.
    it('"hoje" é o dia da loja, a qualquer hora', () => {
      for (let h = 0; h < 48; h++) {
        const agora = Date.parse('2026-12-24T00:30:00Z') + h * 3_600_000;
        const hoje = partes(agora, fuso).iso;
        expect(dataISO(diaNaLoja(agora, fuso))).toBe(hoje);
        const marcado = semanaParaExibir(loja(fuso, '09:00', '18:00'), new Date(agora)).filter((l) => l.ehHoje).map((l) => l.dia);
        const [a, m, d] = hoje.split('-').map(Number);
        expect(marcado).toEqual([diaDaData(new Date(a, m - 1, d))]);
      }
    });

    it.each([
      ['09:00', '18:00', '09:00', '17:00'],
      ['00:00', '23:59', '00:00', '22:30'], // abre a meia-noite
      ['00:30', '02:30', '00:30', '01:30'],
      ['20:00', '00:30', '20:00', '23:30'], // fecha depois da meia-noite
      ['22:00', '02:00', '22:00', '01:00'],
      ['00:00', '00:00', '00:00', '23:00'], // 24 horas
    ])('loja das %s às %s: o agendar vai de %s a %s, no dia da loja', (opens, closes, primeiro, ultimo) => {
      const r = horariosDoDia({
        dia: dia25, agoraMs: Date.parse('2026-12-24T03:00:00Z'), horarios: loja(fuso, opens, closes), agenda: null, minutosDoServico: 60,
      });
      if (r.tipo !== 'livres') throw new Error(r.tipo);
      const a = partes(r.horarios[0].getTime(), fuso);
      const z = partes(r.horarios[r.horarios.length - 1].getTime(), fuso);
      expect([a.hora, a.data, z.hora]).toEqual([primeiro, '25/12', ultimo]);
    });

    it('perto da meia-noite da loja, os horários de hoje são os que restam do dia dela', () => {
      const agoraMs = instante(dia25, '22:40');
      const fim = new Date(instante(dia25, '23:30')).toISOString();
      const p = { agoraMs, horarios: loja(fuso, '09:00', '23:59'), minutosDoServico: 20 };
      const agenda = { frame: { projectedQueueEnd: fim }, blocks: [] };
      const livres = horariosDoDia({ ...p, dia: diaNaLoja(agoraMs, fuso), agenda });
      expect(livres.tipo === 'livres' && livres.horarios.map((h) => partes(h.getTime(), fuso).hora)).toEqual(['23:30']);
      expect(horariosOcupadosDeHoje({ ...p, agenda }).map((h) => partes(h.getTime(), fuso).hora)).toEqual(['23:00']);
    });

    it.each([
      ['23:59', 'Hoje', 'hoje'],
      ['00:01', 'Amanhã', 'amanhã'],
    ])('Atendimentos, à meia-noite da loja: marcação às %s é %s', (hhmm, rotulo, quando) => {
      const agora = new Date(instante(new Date(2026, 11, 24), '23:50'));
      const ms = instante(rotulo === 'Hoje' ? new Date(2026, 11, 24) : dia25, hhmm);
      const iso = new Date(ms).toISOString();
      const a = { id: 'a', desiredTime: iso, toleranceUntil: iso, time_zone: fuso } as IntentionResponse;
      expect(groupIntentionsByDay([a], agora).map((g) => g.dayLabel)).toEqual([rotulo]);
      expect(filtrarAgendamentos([a], 'HOJE', agora)).toHaveLength(rotulo === 'Hoje' ? 1 : 0);
      expect(filtrarAgendamentos([a], 'SEMANA', agora)).toHaveLength(1);
      expect(textoDoAgendamento(iso, fuso)).toBe(`Agendado para ${partes(ms, fuso).data} às ${doisTextos(ms)}`);
      expect(faixaDaTolerancia(a, agora)).toBe(`Cancele grátis até ${doisTextos(ms)}`);
      expect(quandoDoPedido(new Date(ms), agora.getTime(), fuso)).toBe(`${quando} às ${doisTextos(ms)}`);
      expect(textoDoAguardando({ desired_time: iso, time_zone: fuso }, agora.getTime())).toBe(
        `Aguardando resposta · ${quando} às ${doisTextos(ms)}`,
      );
    });

    it.each(['00:10', '12:00', '23:50'])('fila, às %s da loja: os avisos e a hora digitada no reagendar', (hhmm) => {
      const ms = instante(dia25, hhmm);
      const iso = new Date(ms).toISOString();
      const [h, m] = hhmm.split(':').map(Number);
      expect(alvoNaLoja(instante(dia25, '00:00'), h, m, fuso)).toBe(ms);
      expect(alvoNaLoja(instante(dia25, '23:59'), h, m, fuso)).toBe(ms);
      expect(avisoDeChegada(25, ms - 20 * 60_000, { fuso })?.mensagem).toBe(`Esteja na loja às ${doisTextos(ms)}.`);
      expect(avisoDoReagendamento({ placedAfterBreak: true, scheduledTime: iso }, fuso).mensagem).toContain(`por volta de ${doisTextos(ms)}. Pode`);
      expect(tituloDaQueda(ms, fuso)).toBe(`Sua vez adiantou para ${doisTextos(ms)}!`);
      const loja = { professionalId: 'p', professionalName: 'Ana', establishmentId: 'e', establishmentName: 'Loja' };
      const pedido = pedidoDaResposta({ id: 'c', expires_at: iso, time_zone: fuso }, loja, ms);
      expect(avisoDoPedidoEnviado(pedido).mensagem).toBe(`Ana responde até ${doisTextos(ms)}.`);
      expect(textoDoHorarioDaTroca(iso, null, fuso)).toBe(`Você passa a ser atendido por volta de ${doisTextos(ms)}`);
      expect(textoDoHorarioDoMeuPedido(iso, fuso)).toBe(`Quem aceitar fica com o horário de ${doisTextos(ms)}`);
      expect(chegadaDaTroca({ offeredTime: iso, arrivalNoticeMinutes: 10, time_zone: fuso })).toContain(`iniciará às ${doisTextos(ms)}. `);
      expect(tituloDaVaga({ startsAt: iso }, fuso)).toBe(`Abriu uma vaga às ${doisTextos(ms)}`);
      const mesma = doisTextos(ms) === hhmm;
      expect(complementoDaHora(ms, fuso)).toBe(mesma ? null : doisTextos(ms).replace(`${hhmm} (horário da loja)`, 'horário da loja'));
    });

    it('os textos da loja: hoje, quando reabre e o card da lista, a um minuto da meia-noite e logo depois', () => {
      const h = loja(fuso, '00:30', '09:00');
      const antes = new Date(instante(new Date(2026, 11, 24), '23:59'));
      const depois = new Date(instante(dia25, '00:01'));
      const abre = instante(dia25, '00:30');
      const proxima = { date: '2026-12-25', opens: '00:30:00' };
      expect(proximaAbertura(h, antes)).toBe(`Reabre amanhã, ${doisTextos(abre)}`);
      expect(textoDaProximaAbertura(proxima, antes, fuso)).toBe(`Abre amanhã, ${doisTextos(abre)}`);
      expect(textoDaProximaAbertura(proxima, depois, fuso)).toBe(`Abre hoje, ${doisTextos(abre)}`);
      const c = [abre, instante(dia25, '09:00')].map((ms) => partes(ms, celular).hora);
      const igual = c[0] === '00:30';
      expect(resumoDeHoje(h, depois)).toBe(
        `Hoje, 00:30 às 09:00${igual ? '' : ` (horário da loja) · ${c[0]} às ${c[1]} no seu celular`}`,
      );
    });
  });
}
