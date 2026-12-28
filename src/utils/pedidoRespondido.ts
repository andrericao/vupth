import { DadosDoEvento, medir } from "@services/medicao";
import { usePedidoDeCorteStore } from "@stores/pedidoDeCorteStore";

/**
 * A solicitacao teve resposta: sai do aparelho e conta uma vez so. A resposta chega por dois caminhos (o aviso ao vivo
 * e a consulta de 15 s); quem chega depois ja nao acha a solicitacao guardada. Cancelar nao passa por aqui.
 */
export async function pedidoRespondido(
  id: string,
  resposta: DadosDoEvento<"recebeu_resposta">["resposta"],
): Promise<void> {
  const { pedidos, remover } = usePedidoDeCorteStore.getState();
  if (pedidos.some((p) => p.id === id)) void medir("recebeu_resposta", { resposta });
  await remover(id);
}
