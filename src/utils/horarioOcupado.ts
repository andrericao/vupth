import { Alert } from "react-native";

import {
  HorarioOcupado,
  OCUPADO_BOTAO,
  OCUPADO_FECHAR,
  OCUPADO_MENSAGEM,
  OCUPADO_TITULO,
} from "@domain/queue/horarioOcupado";
import { abrirLoja } from "@routes/navigationRef";
import { queryClient } from "@services/queryClient";
import { usePedidoDeCorteStore } from "@stores/pedidoDeCorteStore";
import { pedidoRespondido } from "@utils/pedidoRespondido";

const avisados = new Set<string>();

/** O pedido acabou: sai do aparelho e da lista "aguardando" na hora, sem esperar o poll de 30 s. */
async function encerrarPedido(id: string): Promise<void> {
  const store = usePedidoDeCorteStore.getState();
  // O toque pode abrir o app fechado, antes de os pedidos guardados serem lidos: sem ler, nao haveria o que tirar.
  if (store.pedidos.length === 0) await store.restaurar();
  await pedidoRespondido(id, "nao_aceita");
  await queryClient.invalidateQueries({ queryKey: ["cut-requests-mine"] });
}

function destino(ocupado: HorarioOcupado): { loja: string; profissional?: string } | null {
  const guardado = usePedidoDeCorteStore.getState().pedidos.find((p) => p.id === ocupado.cutRequestId);
  const loja = ocupado.establishmentId ?? guardado?.establishmentId;
  if (!loja) return null;
  return { loja, profissional: ocupado.professionalId ?? guardado?.professionalId };
}

/**
 * Com o app aberto (DEC-515): um aviso por pedido, mesmo chegando pelo WebSocket e pelo push, com o caminho para
 * escolher outro horario com o mesmo profissional.
 */
export function avisarHorarioOcupado(ocupado: HorarioOcupado, mensagem?: string | null): void {
  if (avisados.has(ocupado.cutRequestId)) return;
  avisados.add(ocupado.cutRequestId);
  // Antes de encerrar: o destino pode sair do pedido guardado.
  const para = destino(ocupado);
  void encerrarPedido(ocupado.cutRequestId);
  Alert.alert(
    OCUPADO_TITULO,
    mensagem?.trim() || OCUPADO_MENSAGEM,
    para
      ? [
          { text: OCUPADO_FECHAR, style: "cancel" },
          { text: OCUPADO_BOTAO, onPress: () => abrirLoja(para.loja, para.profissional) },
        ]
      : [{ text: "OK" }],
    // horario-ocupado-com-x (DEC-535): o fechar e o X da caixa. O tipo do Alert so conhece o que e do sistema.
    para ? ({ cancelarNoX: true } as never) : undefined,
  );
}

/** O toque na notificacao: a pessoa ja leu o aviso, entao vai direto aos horarios do profissional. */
export function abrirDoHorarioOcupado(ocupado: HorarioOcupado): void {
  avisados.add(ocupado.cutRequestId);
  const para = destino(ocupado);
  void encerrarPedido(ocupado.cutRequestId);
  if (para) abrirLoja(para.loja, para.profissional);
}

/** So para os testes. */
export function esquecerHorariosOcupados(): void {
  avisados.clear();
}
