import { useEffect } from "react";

import { medir, simNao } from "@services/medicao";
import { useCienciaStore } from "@stores/cienciaStore";
import { useQueueStore } from "@stores/queueStore";

/**
 * `foi_atendido` (DEC-490): a fila do aparelho virou FINISHED. Fica no estado da fila, e nao em cada caminho, porque o
 * fim chega pelo aviso ao vivo, pela fila da loja ou pela consulta; conta uma vez por atendimento.
 * `avisou_atraso`: o app mostrou o aviso de atraso deste atendimento e a pessoa tocou nele.
 */
export function useMedirAtendimento() {
  useEffect(() => {
    let contado: string | null = null;
    return useQueueStore.subscribe(({ activeQueue: fila }, { activeQueue: antes }) => {
      const id = fila?.attendanceId;
      if (!id || fila.status !== "FINISHED" || id === contado) return;
      // Aberto ja terminado (restaurado do disco): o app nao viu terminar agora.
      if (antes?.attendanceId !== id || antes.status === "FINISHED") return;
      contado = id;
      void medir("foi_atendido", { avisou_atraso: simNao(useCienciaStore.getState().ids.includes(id)) });
    });
  }, []);
}
