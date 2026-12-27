import { formatClockTime } from '@domain/queue/types';
import { horariosDoDia } from '@domain/schedule/encaixe';
import type { AtendimentoQueCruza, ConferenciaDeCruzamento, ParQueCruza } from '@services/cruzamentoService';
import type { SwapOfferResponse } from '@services/swapOfferService';

export const CRUZA_TITULO = 'Você já tem um horário perto deste';
export const CRUZA_OUTRO_HORARIO = 'Escolher outro horário';
export const CRUZA_MARCAR = 'Marcar mesmo assim';
export const CRUZA_ENTRAR = 'Entrar mesmo assim';
export const CRUZA_FECHAR = 'Fechar';

export const servicosDe = (a: Pick<AtendimentoQueCruza, 'services' | 'professionalName'>) =>
  (a.services ?? []).map((s) => s.customName).join(', ') || a.professionalName;

const hora = (iso: string) => formatClockTime(new Date(iso));

/**
 * O aviso ① do mockup (DEC-599), ao agendar e ao entrar na fila (DEC-600): qual é o outro atendimento, por que cruza e o que acontece com quem mantém os dois
 * (DEC-551). `null` quando nada cruza. O gênero do serviço não se sabe ("Manicure", "Corte"): o texto não o usa.
 */
export function mensagemDoCruzamento(
  conferencia: ConferenciaDeCruzamento | null | undefined,
  novo: { servicos?: string; horario: Date; fila?: boolean },
): string | null {
  const outro = conferencia?.overlaps?.[0];
  if (!outro) return null;
  const inicio = conferencia?.expectedStart ?? novo.horario.toISOString();
  const servicosDoOutro = servicosDe(outro);
  const oNovo = novo.servicos || 'O novo atendimento';
  const comecaAntes = Date.parse(inicio) < Date.parse(outro.expectedStart);
  const motivo =
    comecaAntes && conferencia?.expectedEnd
      ? `${oNovo} às ${hora(inicio)} só termina às ${hora(conferencia.expectedEnd)}, depois que esse atendimento começa.`
      : `${oNovo} às ${hora(inicio)} começa antes de esse atendimento terminar.`;
  return (
    `${servicosDoOutro} em ${outro.establishmentName}, das ${hora(outro.expectedStart)} às ${hora(outro.expectedEnd)}. ` +
    `${motivo} Se você ${novo.fila ? 'entrar' : 'marcar'} e chegar atrasado, pode pagar multa.`
  );
}

// O aviso ③ do mockup: durante o dia, a previsão mudou e os dois passaram a cruzar.
export const PODEM_SE_CRUZAR = 'Seus horários podem se cruzar';

/** Os ids do push ou do aviso ao vivo ATTENDANCES_OVERLAP; `null` = é outro aviso. O push manda a lista como texto. */
export function cruzamentoDoAviso(data: unknown): string[] | null {
  const d = (data ?? {}) as { type?: unknown; attendanceIds?: unknown };
  if (d.type !== 'ATTENDANCES_OVERLAP') return null;
  if (Array.isArray(d.attendanceIds)) return d.attendanceIds.map(String);
  return typeof d.attendanceIds === 'string' ? (d.attendanceIds.match(/[\w-]+/g) ?? []) : [];
}

/** O par a mostrar: o do aviso ou, sem ele, o primeiro que o cliente ainda não decidiu. */
export function parDoAviso(pares: ParQueCruza[] | null | undefined, ids: string[]): ParQueCruza | null {
  const abertos = (pares ?? []).filter((p) => !p.kept);
  return abertos.find((p) => ids.includes(p.first.attendanceId) && ids.includes(p.second.attendanceId)) ?? abertos[0] ?? null;
}

export function mensagemDoPar({ first, second, canRequestSwap }: ParQueCruza): string {
  const segundo = servicosDe(second);
  const semMulta = podeDesistir(second.status) ? `Se desistir de ${segundo} agora, você não paga multa. ` : '';
  const troca = canRequestSwap ? 'Peça para trocar de lugar com alguém depois de você. ' : '';
  return (
    `${servicosDe(first)} deve terminar às ${hora(first.expectedEnd)}, e ${segundo} é às ${hora(second.expectedStart)}. ` +
    `${troca}${semMulta}Se mantiver os dois, paga multa ao chegar atrasado ou desistir depois.`
  );
}

/** Chamado e atrasado (LATE), o servidor recusa a saída: o app não a oferece. */
export const podeDesistir = (status: string) => status === 'INTENTION' || status === 'SCHEDULED';

/** Agendamento muda de horário; quem já está na fila vai para o final. Chamado ou em atendimento, nenhum dos dois. */
export function saidaDoSegundo(status: string): 'horario' | 'final' | null {
  if (status === 'INTENTION') return 'horario';
  return status === 'SCHEDULED' ? 'final' : null;
}

/** Tela ④: os horários livres do mesmo dia que começam depois de o primeiro terminar. */
export function horariosDepoisDoPrimeiro(par: ParQueCruza, livre: Omit<Parameters<typeof horariosDoDia>[0], 'dia' | 'minutosDoServico'>): Date[] {
  const minutos = (par.second.services ?? []).reduce((soma, s) => soma + (s.estimatedMinutes ?? 0), 0);
  const doDia = horariosDoDia({ ...livre, dia: new Date(par.second.expectedStart), minutosDoServico: minutos || 30 });
  const fim = Date.parse(par.first.expectedEnd);
  return doDia.tipo === 'livres' ? doDia.horarios.filter((h) => h.getTime() >= fim) : [];
}

export interface MarcaDoSegundo {
  estado: string;
  linha: string;
  /** Com a troca pedida, a hora prevista sai do cartão: ela está para mudar (mockup ⑦). */
  semHorario: boolean;
}

type PedidoDeTroca = Pick<SwapOfferResponse, 'status' | 'requesterAttendanceId'>;
const pediuTroca = (pedidos: PedidoDeTroca[] | null | undefined, id: string) =>
  (pedidos ?? []).some((p) => p.status === 'OPEN' && p.requesterAttendanceId === id);

/** O que o cartão do segundo atendimento diz depois da escolha (mockup ⑤ e ⑦). Chamado, vale o estado da fila. */
export function marcaDoSegundo(
  pares: ParQueCruza[] | null | undefined,
  pedidos: PedidoDeTroca[] | null | undefined,
  attendanceId: string,
): MarcaDoSegundo | null {
  const doSegundo = (pares ?? []).filter((p) => p.second.attendanceId === attendanceId && podeDesistir(p.second.status));
  if (!doSegundo.length) return null;
  if (pediuTroca(pedidos, attendanceId)) return { estado: 'Troca pedida', linha: 'Esperando alguém aceitar a troca', semHorario: true };
  return doSegundo.some((p) => p.kept) ? { estado: 'Mantido', linha: 'atraso ou desistência têm multa', semHorario: false } : null;
}

/** O par que ainda espera a escolha do cliente. Quem marcou já avisado (`needsChoice`) ou pediu a troca escolheu. */
export function parParaAvisar(pares: ParQueCruza[] | null | undefined, pedidos: PedidoDeTroca[]): ParQueCruza | null {
  return (pares ?? []).find((p) => p.needsChoice === true && !p.kept && !pediuTroca(pedidos, p.second.attendanceId)) ?? null;
}
