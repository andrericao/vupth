import * as SecureStore from "expo-secure-store";

import { useCienciaStore } from "@stores/cienciaStore";
import { useCodigoDeInicioStore } from "@stores/codigoDeInicioStore";
import { useConviteDeTrocaStore } from "@stores/conviteDeTrocaStore";
import { useEncaixeStore } from "@stores/encaixeStore";
import { useFavoritesStore } from "@stores/favoritesStore";
import { useFeedbackStore } from "@stores/feedbackStore";
import { useLocationStore } from "@stores/locationStore";
import { useMultaStore } from "@stores/multaStore";
import { usePedidoDeCorteStore } from "@stores/pedidoDeCorteStore";
import { usePendenciaStore } from "@stores/pendenciaStore";
import { usePendingSwapStore } from "@stores/pendingSwapStore";
import { useQuedaBruscaStore } from "@stores/quedaBruscaStore";
import { useCruzamentoStore } from "@stores/cruzamentoStore";
import { useQueueStore } from "@stores/queueStore";
import { useRatedStore } from "@stores/ratedStore";
import { useVagaStore } from "@stores/vagaStore";

import { trocarIdentificador } from "./medicao";
import { queryClient } from "./queryClient";
import { limparCacheSalvo } from "./queryPersist";

// limpar-dados-ao-sair (André, 18/12, com prints; DEC-419): depois de sair, o visitante ainda via a fila, o pedido de
// corte e o historico da conta. Tudo o que e da CONTA sai daqui; o que e do APARELHO (tema, tamanho da letra,
// apresentacao vista, permissoes ja pedidas) fica.

/** O que a conta deixa no SecureStore, fora os tokens (esses sao do authStore). */
export const CHAVES_DA_CONTA = [
  "vupth_active_queue",
  "vupth_pedidos_de_corte",
  "vupth_pending_swap_offers",
  "vupth_codigos_de_inicio",
  "vupth_ciencia_atraso",
  "vupth_rated_attendances",
];

async function apagar(chave: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(chave);
  } catch {
    // sem disco: a memoria ja esta limpa
  }
}

/** Fila, pedidos, codigos e caixas abertas: a memoria na hora, e depois o disco. */
export async function limparDadosDaConta(): Promise<void> {
  useQueueStore.setState({ activeQueue: null });
  usePedidoDeCorteStore.setState({ pedidos: [] });
  usePendingSwapStore.setState({ offers: [] });
  useCodigoDeInicioStore.setState({ codigos: {} });
  useCienciaStore.setState({ ids: [] });
  useRatedStore.setState({ ids: [] });
  useEncaixeStore.setState({ lembrancas: {} });
  useConviteDeTrocaStore.setState({ atual: null, jaMostradas: [], naoVistas: [], encerrados: [] });
  usePendenciaStore.setState({ aviso: null, pagando: null, recusado: false });
  useQuedaBruscaStore.setState({ queda: null, opcoes: false });
  useCruzamentoStore.setState({ par: null });
  useVagaStore.setState({ vaga: null, preenchida: false });
  useMultaStore.setState({ aberta: false });
  useFeedbackStore.setState({ aberto: false });
  await Promise.all(CHAVES_DA_CONTA.map(apagar));
}

/**
 * A sessao acabou (saiu, ou o servidor nao renovou): o cache da API vai junto. Ele sai ANTES da fila, no mesmo passo:
 * a aba Atendimentos refaz a fila a partir do historico, e com o historico na memoria a fila apagada voltava.
 */
export async function limparAoEncerrarSessao(): Promise<void> {
  queryClient.clear();
  // posthog-no-app (DEC-493): o codigo aleatorio da medicao nao liga uma conta a outra.
  await Promise.all([limparDadosDaConta(), trocarIdentificador()]);
}

/**
 * Saiu por vontade propria: vao tambem os favoritos (so existem no aparelho), o endereco usado na lista de lojas e o
 * cache salvo. Na sessao que cai sozinha os favoritos ficam, para uma queda de rede nao os apagar.
 */
export async function limparPreferenciasDaConta(): Promise<void> {
  useFavoritesStore.setState({ ids: [] });
  await apagar("vupth_favorite_establishments");
  await useLocationStore.getState().esquecerLocal();
  await limparCacheSalvo();
}
