import { useEffect, useRef, useState } from "react";
import { alertaTipado } from "@utils/alertaTipado";

import { avisoDeAtraso, precisaAvisarAtraso } from "@domain/queue/ciencia";
import { useCienciaStore } from "@stores/cienciaStore";
import { useQueueStore } from "@stores/queueStore";
import { abrirMudarMinhaVez } from "@routes/navigationRef";

/**
 * O cliente foi chamado e nao chegou: avisa, e espera o toque.
 *
 * "Nao podemos agir na surdina" (Andre, 18/09). O atraso avisa MESMO SEM MULTA,
 * porque e a contagem que torna a terceira vez justa — quem chega na 3a sem
 * nunca ter sido avisado e punido por uma regra que nao viu.
 *
 * Vive no App, e nao na tela da fila, porque o atraso acontece justamente
 * quando a pessoa NAO esta olhando o app: o status chega pelo poll do
 * `useQueueCountdown` (ou pela reconciliacao) em qualquer tela.
 *
 * A CONTAGEM ("este e o seu 1o/2o atraso") vem do `lateCount` do wait-time
 * (Backend e328629). Sem ela, o aviso diz o que sabe e nao inventa ordinal. O 3o
 * atraso manda o cliente para o fim da fila (status volta a SCHEDULED) — esse
 * chega pelo push LATE_MARKED do servidor, com o texto dele.
 *
 * Bateria 2026-11-13_141220 (21.0B): ao reabrir o app, o LATE chegava pela
 * reconciliacao ANTES do poll do wait-time trazer o `lateCount`, e o aviso saia
 * sem a contagem ("Sem multa por enquanto"). Agora, LATE sem contagem espera uma
 * volta do poll (35 s) pela contagem; so depois avisa sem ela.
 */
export const ESPERA_DA_CONTAGEM_MS = 35_000;

export function useAvisoDeAtraso() {
  const activeQueue = useQueueStore((s) => s.activeQueue);
  const jaAvisados = useCienciaStore((s) => s.ids);
  const registrarCiencia = useCienciaStore((s) => s.registrarCiencia);
  // O aviso deste atendimento ja esta na tela: nao abre outro por cima quando a contagem muda.
  const abertoPara = useRef<string | null>(null);
  // Atendimento cuja espera pela contagem acabou: avisa mesmo sem ela.
  const [semContagemPara, setSemContagemPara] = useState<string | null>(null);

  useEffect(() => {
    const attendanceId = activeQueue?.attendanceId ?? null;
    if (!precisaAvisarAtraso({ status: activeQueue?.status, attendanceId, jaAvisados })) return;
    if (abertoPara.current === attendanceId) return;

    const temContagem = typeof activeQueue?.lateCount === "number" && activeQueue.lateCount > 0;
    if (!temContagem && semContagemPara !== attendanceId) {
      const t = setTimeout(() => setSemContagemPara(attendanceId), ESPERA_DA_CONTAGEM_MS);
      return () => clearTimeout(t);
    }
    abertoPara.current = attendanceId;

    const aviso = avisoDeAtraso({ contagem: activeQueue?.lateCount });
    // Lida na hora do toque: a fila mais recente, sem fazer o aviso reabrir a cada poll.
    const fila = () => useQueueStore.getState().activeQueue;
    alertaTipado(aviso.titulo, aviso.mensagem, [
      // Adiar tambem registra a ciencia: o toque, qualquer um, e o "eu soube".
      ...(aviso.oferecerAdiar
        ? [{
            text: "Adiar",
            onPress: () => {
              registrarCiencia(attendanceId!);
              const f = fila();
              if (f) abrirMudarMinhaVez(f);
            },
          }]
        : []),
      // O toque E o registro. Sem `cancelable`, tambem nao da pra sair por fora
      // no Android — clicar ao lado nao pode valer por "eu soube".
      { text: aviso.botao, onPress: () => registrarCiencia(attendanceId!) },
    // modais-de-alerta (CLI-24): o 3o atraso gera multa (dinheiro, selo Multa); antes dele e atencao.
    ], aviso.oferecerAdiar ? { cancelable: false, tipo: "atencao" } : { cancelable: false, tipo: "dinheiro", selo: "Multa" });
  }, [activeQueue?.attendanceId, activeQueue?.status, activeQueue?.lateCount, jaAvisados, registrarCiencia, semContagemPara]);
}
