import { AttendanceStatus, QueueNotification } from './types';
import { HorarioOcupado, horarioOcupado } from './horarioOcupado';
import { avisarTrocaFeitaDoServidor } from './trocaFeita';

// Efeitos que o handler pode disparar — injetados pelo hook (testável puro).
export interface QueueNotificationEffects {
  updateQueue: (partial: { status: AttendanceStatus }) => unknown;
  leaveQueue: () => unknown;
  alert: (title: string, message?: string) => void;
  // Attendance da fila ativa no momento da notificação (null/undefined = sem fila).
  activeAttendanceId?: string | null;
  // A vez adiantou: pergunta se o cliente topa (sem isto, so avisa).
  oferecerVezAdiantada?: (attendanceId: string, mensagem: string) => void;
  // SWAP_OFFER_CREATED: alguem pediu para trocar com voce; a lista de aceitaveis busca na hora (o convite abre).
  novoPedidoDeTroca?: () => void;
  // SWAP_OFFER_CLOSED / SWAP_REQUEST_CLOSED (DEC-282): o pedido encerrou; sai das telas e da bolinha.
  pedidoDeTrocaEncerrado?: (swapId: string) => void;
  // SWAP_OFFER_REFUSED (DEC-294, 7): alguem recusou o meu pedido; o aviso sai uma vez por pedido.
  pedidoDeTrocaRecusado?: (swapId: string) => void;
  // VACANCY_OPEN (DEC-191): busca as vagas oferecidas e abre o convite. O WS nao traz o id da vaga.
  vagaAberta?: () => void;
  // VACANCY_FILLED: quem nao levou ve "vaga preenchida".
  vagaPreenchida?: () => void;
  // START_WITHOUT_CODE (DEC-303): pergunta "Foi você?" (confirma ou contesta o inicio sem codigo).
  inicioSemCodigo?: (attendanceId: string) => void;
  // CUT_* (aceite-agendado): o pedido teve resposta; sai do aparelho (o de outro dia ficava guardado para sempre).
  pedidoDeCorteRespondido?: (cutRequestId: string, resposta: 'aceita' | 'nao_aceita') => void;
  // CUT_EXPIRED com SLOT_TAKEN (DEC-515): outra pessoa ficou com o horario; avisa e leva a escolher outro.
  horarioDoPedidoOcupado?: (ocupado: HorarioOcupado, mensagem: string) => void;
}

/**
 * Reage a uma notificação pessoal do WS `/user/queue/notifications`.
 *
 * - ATTENDANCE_STARTED/FINISHED: reflete o status na fila ativa, se for a dela, + alerta.
 * - ATTENDANCE_PROMOTED (backend 2026-07-22): a INTENÇÃO virou SCHEDULED e entrou
 *   na fila viva — só alerta (não há fila ativa local para atualizar; a tela de
 *   Atendimentos reflete via poll). ⚠️ Entrega in-app é melhor-esforço: o WS só
 *   conecta com fila ativa e o client ainda não registra push token (follow-up).
 * - ATTENDANCE_CANCELLED (BUG9): profissional removeu — limpa a fila ativa
 *   quando o id bate (o poll também cobre, com atraso) + alerta.
 */
export function handleQueueNotification(
  notif: QueueNotification,
  fx: QueueNotificationEffects,
): void {
  // aviso-de-outro-atendimento (25/12): quem tem servico em duas lojas recebe o aviso das duas, e o app guarda uma fila
  // so. O de outro atendimento avisa, mas nao mexe nela. Sem um dos ids, vale como antes.
  const deOutro = !!fx.activeAttendanceId && !!notif.attendanceId && notif.attendanceId !== fx.activeAttendanceId;
  switch (notif.type) {
    case 'ATTENDANCE_STARTED':
      if (!deOutro) fx.updateQueue({ status: 'IN_PROGRESS' });
      fx.alert('É a sua vez', notif.message);
      break;
    case 'ATTENDANCE_FINISHED':
      if (!deOutro) fx.updateQueue({ status: 'FINISHED' });
      fx.alert('Atendimento concluído', notif.message);
      break;
    case 'ATTENDANCE_PROMOTED':
      fx.alert('Você entrou na fila', notif.message);
      break;
    case 'ATTENDANCE_CANCELLED':
      if (fx.activeAttendanceId && notif.attendanceId === fx.activeAttendanceId) {
        fx.leaveQueue();
      }
      fx.alert('Atendimento cancelado', notif.message);
      break;
    // Solicitar corte (BUG5 C2): o atendimento aceito entra na fila (o poll de
    // Atendimentos reflete); recusado/expirado é só informação.
    // aceite-agendado: o de outro dia vira agendamento, e a mensagem do servidor ja diz
    // "voce esta agendado para <dia>".
    case 'CUT_ACCEPTED':
      if (notif.cutRequestId) fx.pedidoDeCorteRespondido?.(notif.cutRequestId, 'aceita');
      fx.alert('Pedido aceito', notif.message);
      break;
    case 'CUT_REFUSED':
      if (notif.cutRequestId) fx.pedidoDeCorteRespondido?.(notif.cutRequestId, 'nao_aceita');
      fx.alert('Pedido recusado', notif.message);
      break;
    case 'CUT_EXPIRED': {
      const ocupado = horarioOcupado(notif);
      if (ocupado && fx.horarioDoPedidoOcupado) {
        fx.horarioDoPedidoOcupado(ocupado, notif.message);
        break;
      }
      if (notif.cutRequestId) fx.pedidoDeCorteRespondido?.(notif.cutRequestId, 'nao_aceita');
      fx.alert('Pedido expirou', notif.message);
      break;
    }
    // Troca aceita (C13): a posição na fila mudou. O poll da fila/QueueStatus
    // reflete; aqui só avisa — uma vez só, com o texto do app (troca-um-modal-so).
    case 'SWAP_OFFER_ACCEPTED':
      avisarTrocaFeitaDoServidor(fx.alert);
      break;
    // adiar-corte-so-popup / troca-de-vez-pedido-nao-aparece (Backend 29b3a89): sem aviso aqui; o convite da
    // lista e o aviso (o push tambem chega com o app aberto e cai no mesmo caminho).
    case 'SWAP_OFFER_CREATED':
      fx.novoPedidoDeTroca?.();
      break;
    // ciclo-do-pedido-de-troca (DEC-282): sem aviso; o pedido some da lista, do convite e da bolinha.
    case 'SWAP_OFFER_CLOSED':
    case 'SWAP_REQUEST_CLOSED':
      if (notif.swapId) fx.pedidoDeTrocaEncerrado?.(notif.swapId);
      break;
    case 'SWAP_OFFER_REFUSED':
      if (notif.swapId) fx.pedidoDeTrocaRecusado?.(notif.swapId);
      break;
    case 'VACANCY_OPEN':
      fx.vagaAberta?.();
      break;
    case 'VACANCY_FILLED':
      fx.vagaPreenchida?.();
      break;
    case 'START_WITHOUT_CODE':
      fx.inicioSemCodigo?.(notif.attendanceId);
      break;
    case 'EARLIER_TURN_OFFERED':
      if (fx.oferecerVezAdiantada) fx.oferecerVezAdiantada(notif.attendanceId, notif.message);
      else fx.alert('Sua vez adiantou', notif.message);
      break;
  }
}
