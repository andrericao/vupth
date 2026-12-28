import { ClientAttendance } from '@services/attendanceService';
import type { IntentionResponse } from '@services/intentionsService';

import { quandoDoPedido } from './horarioDoCorte';
import { estaAtivo } from './reconciliar';
import { formatClockTime } from './types';

// O pedido de corte (loja fechada para novos) e a RESPOSTA que o cliente nunca
// via (teste do Andre de 25/09: "nao sabe se foi aceita ou nao, nem por
// notificacao e nem por aviso no app — o atendimento nem aparece na fila").
//
// A resposta existia so em dois canais, e nenhum chegava: o WebSocket pessoal
// so conecta com fila ativa (quem so pediu corte ainda nao tem), e o push esta
// parado (q172). E a reconstrucao da fila pelo servidor roda uma vez por
// sessao — o corte aceito depois disso so aparecia fechando e abrindo o app.
//
// O conserto e so do Client: enquanto o pedido vale, o app olha o historico.
// Aceito = nasce um atendimento vivo com aquele profissional. Nada disso ate o
// prazo (+ folga) = o profissional recusou ou nao respondeu — o historico nao
// separa os dois, e o aviso diz isso com todas as letras.

export interface PedidoDeCorte {
  id: string;
  professionalId: string;
  professionalName: string;
  establishmentId: string;
  establishmentName: string;
  /** ms — quando o pedido foi criado. */
  criadoEm: number;
  /**
   * ms — o `expires_at` do servidor: 5 min depois da criacao ou, com horario, o proprio horario pedido
   * (pedido-vence-no-horario). `null` = sem prazo (Backend anterior a essa regra).
   */
  expiraEm: number | null;
  /** O horario pedido e de outro dia: aceito, vira agendamento. O prazo NAO diz isso, porque ele tambem tem um. */
  paraOutroDia?: boolean;
  /** ms — o dia e a hora pedidos (o `desired_time` do servidor, já com o ajuste). Ausente = "assim que abrir". */
  desejadoEm?: number;
}

/** O timer do servidor nega no prazo; a folga cobre relogio e poll atrasados. */
export const FOLGA_DO_PRAZO_MS = 60_000;

/** So o pedido de hoje vira atendimento na fila quando e aceito (em quem so usa agenda, vira agendamento de hoje). */
export const respostaVemPelaFila = (pedido: PedidoDeCorte): boolean => !pedido.paraOutroDia && pedido.expiraEm != null;

const venceu = (pedido: PedidoDeCorte, agora: number): boolean =>
  pedido.expiraEm != null && agora > pedido.expiraEm + FOLGA_DO_PRAZO_MS;

/** O de outro dia so precisa do vigia depois de vencer, para sair do aparelho. */
export const precisaDoVigia = (pedido: PedidoDeCorte, agora: number): boolean =>
  respostaVemPelaFila(pedido) || venceu(pedido, agora);

export type DesfechoDoPedido =
  | { tipo: 'aceito'; atendimento: ClientAttendance }
  | { tipo: 'agendado'; quando: number }
  | { tipo: 'sem_resposta' }
  /** O de outro dia passou da hora: sai do aparelho sem aviso (a resposta quem deu foi o servidor). */
  | { tipo: 'encerrado' }
  | { tipo: 'aguardando' };

/**
 * Qualquer atendimento VIVO com o profissional do pedido conta como o aceite:
 * o app nao deixa o cliente estar duas vezes na fila do mesmo profissional, e o
 * historico nao traz o id do pedido que gerou o atendimento.
 */
export function desfechoDoPedido(
  pedido: PedidoDeCorte,
  historico: ClientAttendance[],
  agora: number,
  /** Os agendamentos do cliente; `undefined` = ainda não se sabe (a leitura não chegou ou falhou). */
  agendamentos?: Pick<IntentionResponse, 'professionalId' | 'desiredTime'>[],
): DesfechoDoPedido {
  // O de outro dia, aceito, vira agendamento: nao entra na fila, e quem avisa a resposta e o servidor (CUT_*).
  if (!respostaVemPelaFila(pedido)) return { tipo: venceu(pedido, agora) ? 'encerrado' : 'aguardando' };
  // solicitar-nos-dois-modos (DEC-484): em quem só usa agenda, o pedido com hora para hoje, aceito, vira AGENDAMENTO.
  // Sem olhar a agenda, o prazo passava e o app dizia "Pedido não aceito" a quem foi aceito.
  const { desejadoEm } = pedido;
  if (
    desejadoEm != null &&
    agendamentos?.some((i) => i.professionalId === pedido.professionalId && Date.parse(i.desiredTime) === desejadoEm)
  ) {
    return { tipo: 'agendado', quando: desejadoEm };
  }
  const atendimento = historico.find(
    (a) => a.professionalId === pedido.professionalId && estaAtivo(a.status),
  );
  if (atendimento) return { tipo: 'aceito', atendimento };
  // Sem saber dos agendamentos, não dá para dizer que ninguém respondeu.
  if (desejadoEm != null && agendamentos === undefined) return { tipo: 'aguardando' };
  if (venceu(pedido, agora)) return { tipo: 'sem_resposta' };
  return { tipo: 'aguardando' };
}

/** Monta o pedido a partir da resposta do `POST /attendances/cut-requests`. */
export function pedidoDaResposta(
  resposta: { id: string; created_at?: string | null; expires_at?: string | null; desired_time?: string | null },
  contexto: Pick<PedidoDeCorte, 'professionalId' | 'professionalName' | 'establishmentId' | 'establishmentName'>,
  agora: number,
): PedidoDeCorte {
  const criadoEm = Date.parse(resposta.created_at ?? '') || agora;
  const pedidoPara = Date.parse(resposta.desired_time ?? '');
  const outroDia = !Number.isNaN(pedidoPara) && new Date(pedidoPara).toDateString() !== new Date(criadoEm).toDateString();
  const horario = Number.isNaN(pedidoPara) ? {} : { desejadoEm: pedidoPara, ...(outroDia ? { paraOutroDia: true } : {}) };
  // `expires_at: null` = pedido para outro dia, sem prazo (DEC-27). Sem o campo
  // (backend anterior) ou ilegivel, vale o contrato antigo: 5 minutos.
  if (resposta.expires_at === null) return { id: resposta.id, ...contexto, criadoEm, expiraEm: null, ...horario };
  const expiraEm = Date.parse(resposta.expires_at ?? '') || criadoEm + 5 * 60_000;
  return { id: resposta.id, ...contexto, criadoEm, expiraEm, ...horario };
}

/**
 * O aviso de que o pedido foi enviado (guia de texto, §4.6): o título diz o fato
 * e o corpo, uma linha — quem responde e ATÉ QUANDO. A hora substitui "5
 * minutos": a pessoa olha o relógio, não faz a conta.
 *
 * Pedido para outro dia (DEC-27) não tem prazo: o profissional decide quando abrir
 * a agenda daquele dia, e o corpo diz isso. `quando` ("amanhã às 09:30") entra
 * quando a pessoa escolheu o horário: é o único lugar que repete o que ela pediu.
 */
export function avisoDoPedidoEnviado(
  pedido: Pick<PedidoDeCorte, 'professionalName' | 'expiraEm'>,
  quando?: string,
  estimado = false,
): { titulo: string; mensagem: string } {
  const nome = pedido.professionalName || 'O profissional';
  const prefixo = quando ? `Você pediu para ${quando}. ` : '';
  const resposta =
    pedido.expiraEm != null
      ? `${nome} responde até ${formatClockTime(new Date(pedido.expiraEm))}.`
      : `${nome} responde quando abrir a agenda desse dia.`;
  // DEC-302: em dia sem agenda o horario e estimado (outro pedido pode ajusta-lo ate 10 min).
  const aviso = estimado && quando ? ` ${HORARIO_ESTIMADO}` : '';
  return { titulo: 'Pedido enviado', mensagem: `${prefixo}${resposta}${aviso}` };
}

// ── Agenda liberada e solicitação (DEC-302, contrato BAK-1 de 10/12) ──────────

export const HORARIO_ESTIMADO = 'O horário é estimado e pode variar até 10 min.';

/** 409 AGENDA_SLOT_REQUESTED: outro pedido segura um horário que cruza mais de 10 min. */
export const MENSAGEM_HORARIO_JA_PEDIDO = 'Outra pessoa já pediu um horário próximo deste. Escolha outro.';

/**
 * O horário que vale do pedido: o da resposta, que o servidor pode ter ajustado
 * (até 10 min) por causa de um pedido anterior; sem ele, o que a pessoa escolheu.
 */
export function horarioDoPedido(resposta: { desired_time?: string | null }, escolhido: Date | null): Date | null {
  const ms = Date.parse(resposta.desired_time ?? '');
  return Number.isNaN(ms) ? escolhido : new Date(ms);
}

/** A linha do card “aguardando” em Atendimentos. */
export function textoDoAguardando(
  pedido: { desired_time?: string | null; agenda_requested?: boolean },
  agoraMs: number,
): string {
  const ms = Date.parse(pedido.desired_time ?? '');
  if (Number.isNaN(ms)) return 'Aguardando resposta · assim que abrir';
  const quando = quandoDoPedido(new Date(ms), agoraMs);
  return `Aguardando resposta · ${quando}${pedido.agenda_requested ? ' (estimado)' : ''}`;
}

/** O erro do cancelamento: 409 CUT_REQUEST_NOT_PENDING = o pedido já não espera resposta. */
export function mensagemDoCancelamentoDoPedido(erro: unknown): string {
  const code = (erro as { response?: { data?: { code?: string } } })?.response?.data?.code;
  if (code === 'CUT_REQUEST_NOT_PENDING') return 'Este pedido já foi respondido ou venceu.';
  return 'Não foi possível cancelar o pedido. Tente de novo.';
}

/** O pedido já não espera resposta do lado do servidor: some da lista do aparelho. */
export function pedidoJaEncerrado(erro: unknown): boolean {
  const r = (erro as { response?: { status?: number; data?: { code?: string } } })?.response;
  return r?.data?.code === 'CUT_REQUEST_NOT_PENDING' || r?.status === 404;
}

/** O aceite que virou agendamento: para quando ficou e onde ver. */
export function avisoDoPedidoAgendado(
  pedido: Pick<PedidoDeCorte, 'professionalName'>,
  quando: number,
  agoraMs: number,
): { titulo: string; mensagem: string } {
  return {
    titulo: 'Pedido aceito',
    mensagem: `${pedido.professionalName || 'O profissional'} aceitou. Seu horário ficou para ${quandoDoPedido(new Date(quando), agoraMs)}. Ele aparece em Atendimentos.`,
  };
}

/** O aviso de que o pedido venceu sem aceite (a resposta chega pelo vigia de `usePedidoDeCorte`). */
export function avisoDoPedidoNaoAceito(pedido: Pick<PedidoDeCorte, 'professionalName'>): {
  titulo: string;
  mensagem: string;
  escolherOutro: string;
  agendar: string;
} {
  return {
    titulo: 'Pedido não aceito',
    mensagem: `${pedido.professionalName || 'O profissional'} não respondeu a tempo.`,
    escolherOutro: 'Escolher outro',
    agendar: 'Agendar',
  };
}
