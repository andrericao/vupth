import { useEffect, useRef } from "react";

import { atendimentoAtivo, filaDoAtendimento } from "@domain/queue/reconciliar";
import { filaEncerrada } from "@domain/queue/types";
import { attendanceService } from "@services/attendanceService";
import { useAuthStore } from "@stores/authStore";
import { useQueueStore } from "@stores/queueStore";

// Se o SERVIDOR diz que ha atendimento ativo e o aparelho nao sabe, quem esta
// errado e o aparelho.
//
// Roda uma vez por sessao autenticada, depois do `restoreQueue` ter lido o
// disco. Sem isto, o cliente que entrou por ACEITE DE PEDIDO DE CORTE nunca ve
// a propria fila: o estado local nasce so quando ele mesmo entra pela tela, e
// esse caminho nao passou por la.
//
// ⚠️ So preenche quando o local esta VAZIO. Nunca sobrescreve uma fila que o
// aparelho ja tem: o estado local carrega coisas que o historico nao sabe
// (`initialPosition`, a ancora do progresso), e sobrescrever apagaria o
// "voce ja passou N pessoas" a cada abertura.
//
// fila-nova-com-a-antiga-guardada (etapa 42, 20/12): uma fila ENCERRADA no aparelho nao e fila (a mesma regra do
// `shouldCreateAttendance`). O app abria com a do atendimento anterior, descobria que ela terminou e nao perguntava
// pela nova: o Inicio ficava sem a fila ate alguem abrir Atendimentos. Agora pergunta quando a local acaba.
function haFilaNoAparelho(): boolean {
  const fila = useQueueStore.getState().activeQueue;
  return !!fila && !filaEncerrada(fila.status);
}

export function useReconciliarFila() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const accessToken = useAuthStore((s) => s.accessToken);
  const temFila = useQueueStore((s) => !!s.activeQueue && !filaEncerrada(s.activeQueue.status));
  const jaTentou = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) return;
    // O local manda enquanto vale; quando esta fila acabar, pergunta de novo.
    if (temFila) {
      jaTentou.current = false;
      return;
    }
    if (jaTentou.current) return;
    let cancelado = false;

    (async () => {
      try {
        const { data } = await attendanceService.listClientHistory(accessToken);
        if (cancelado) return;

        const ativo = atendimentoAtivo(data ?? []);
        // Relê o estado: a busca leva tempo, e nesse intervalo o cliente pode
        // ter entrado numa fila pela tela. O que ele acabou de fazer ganha.
        if (ativo && !haFilaNoAparelho()) {
          await useQueueStore.getState().joinQueue(filaDoAtendimento(ativo));
        }
        jaTentou.current = true;
      } catch {
        // Best-effort: sem rede, o app segue com o que tem no disco. Nao
        // marca `jaTentou` — a proxima sessao tenta de novo.
      }
    })();

    return () => {
      cancelado = true;
    };
  }, [isAuthenticated, accessToken, temFila]);

  // Sessao nova pode ser outro usuario: permite reconciliar de novo.
  useEffect(() => {
    if (!isAuthenticated) jaTentou.current = false;
  }, [isAuthenticated]);
}
