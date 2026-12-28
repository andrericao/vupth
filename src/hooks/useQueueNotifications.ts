import { useEffect } from "react";
import { Alert } from "react-native";

import { assinar } from "@services/stompCompartilhado";
import { useQueueStore } from "@stores/queueStore";
import { useConviteDeTrocaStore } from "@stores/conviteDeTrocaStore";
import { usePendingSwapStore } from "@stores/pendingSwapStore";
import { useVagaStore } from "@stores/vagaStore";
import { mostrarVaga } from "@utils/mostrarVaga";
import { pedidoRespondido } from "@utils/pedidoRespondido";
import { avisarRecusaDoPedido } from "@domain/queue/recusaDoPedido";
import { limparAvisoDaVaga } from "@utils/limparAvisoDaVaga";
import { QueueNotification, AttendanceStatus } from "@domain/queue/types";
import { handleQueueNotification } from "@domain/queue/notifications";
import { oferecerVezAdiantada } from "@utils/vezAdiantada";
import { perguntarInicioSemCodigo } from "@utils/inicioSemCodigo";
import { avisarHorarioOcupado } from "@utils/horarioOcupado";
import { findMyPosition, minhaFrenteMudou, QueueBroadcast } from "@domain/queue/broadcast";

/**
 * Tempo real da fila via STOMP. Assina DOIS destinos, na conexao UNICA do app
 * (`stompCompartilhado`, C17 — antes cada hook abria a sua):
 *
 * 1. `/user/queue/notifications` (pessoal, autenticado) — eventos dirigidos a
 *    mim: `ATTENDANCE_STARTED`/`FINISHED`/`CANCELLED`/`PROMOTED`/`CUT_*`/
 *    `SWAP_OFFER_ACCEPTED`. A reacao vive em `handleQueueNotification`.
 * 2. `/topic/establishment/{id}/queue` (broadcast) — a fila inteira a cada
 *    mudanca. Dai sai a MINHA posicao/espera em tempo real (`findMyPosition`),
 *    que antes so vinha do polling de ate 2min.
 *
 * @param enabled so assina quando ha fila ativa / usuario autenticado.
 */
export function useQueueNotifications(enabled: boolean) {
  const updateQueue = useQueueStore((s) => s.updateQueue);
  const leaveQueue = useQueueStore((s) => s.leaveQueue);
  const establishmentId = useQueueStore((s) => s.activeQueue?.establishmentId);

  useEffect(() => {
    if (!enabled) return;

    const sairPessoal = assinar("/user/queue/notifications", "personal", (message) => {
      try {
        const notif = JSON.parse(message.body) as QueueNotification;
        handleQueueNotification(notif, {
          updateQueue,
          leaveQueue,
          alert: Alert.alert,
          activeAttendanceId: useQueueStore.getState().activeQueue?.attendanceId,
          oferecerVezAdiantada,
          novoPedidoDeTroca: () => useConviteDeTrocaStore.getState().pedirBusca(),
          pedidoDeCorteRespondido: (cutRequestId, resposta) => void pedidoRespondido(cutRequestId, resposta),
          horarioDoPedidoOcupado: avisarHorarioOcupado,
          pedidoDeTrocaEncerrado: (swapId) => {
            useConviteDeTrocaStore.getState().encerrar(swapId);
            void usePendingSwapStore.getState().removePending(swapId);
          },
          pedidoDeTrocaRecusado: (swapId) => void avisarRecusaDoPedido(Alert.alert, swapId),
          vagaAberta: () => void mostrarVaga(null),
          vagaPreenchida: () => {
            useVagaStore.getState().preencher(null);
            void limparAvisoDaVaga(null);
          },
          inicioSemCodigo: perguntarInicioSemCodigo,
        });
      } catch (e) {
        if (__DEV__) console.log("[ws] erro ao processar notificacao", e);
      }
    });

    // A minha frente na ultima mensagem, e de qual atendimento.
    let vista: { attendanceId?: string; frente: string } | null = null;

    // Fila do estabelecimento: reflete posicao/espera sem esperar o poll.
    const sairDaFila = establishmentId
      ? assinar(`/topic/establishment/${establishmentId}/queue`, "personal", (message) => {
          try {
            const payload = JSON.parse(message.body) as QueueBroadcast;
            // ciclo-do-pedido-de-troca (DEC-282, regra final): a fila mudou, e um pedido de troca pode ter
            // morrido (a vez de quem pediu chegou) ou mudado de quem o ve (servico trocado). As listas buscam de novo.
            useConviteDeTrocaStore.getState().pedirBusca();
            const fila = useQueueStore.getState().activeQueue;
            const mine = findMyPosition(payload, fila?.attendanceId);
            // Nao estou na lista: pode ser transicao — quem conclui saida da
            // fila e o poll do /attendances/client/me (le o status real).
            if (!mine) return;
            const anterior = vista && vista.attendanceId === fila?.attendanceId ? vista.frente : null;
            vista = { attendanceId: fila?.attendanceId, frente: mine.frente };
            // posicao-em-tempo-real (DEC-499): alguem saiu, e quem esta depois ve a posicao e a previsao novas na hora.
            // Numa gravacao so: em duas, a segunda partia da fila antiga e podia desfazer a primeira.
            void updateQueue({
              status: mine.status as AttendanceStatus,
              // Como no servidor: 1 = o proximo; quem esta em atendimento nao conta.
              position: mine.peopleAhead + 1,
              // Entrou alguem atras de mim: a espera segue descontando de onde estava (DEC-597).
              ...(minhaFrenteMudou(mine, anterior, fila) ? { enteredAt: Date.now(), estimatedMinutes: mine.minutesAhead } : {}),
            });
          } catch (e) {
            if (__DEV__) console.log("[ws] erro ao processar fila", e);
          }
        })
      : () => {};

    return () => {
      sairPessoal();
      sairDaFila();
    };
  }, [enabled, updateQueue, leaveQueue, establishmentId]);
}
