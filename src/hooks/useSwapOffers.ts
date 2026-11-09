import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";

import { swapOfferService } from "@services/swapOfferService";
import { useAuthStore } from "@stores/authStore";
import { useConviteDeTrocaStore } from "@stores/conviteDeTrocaStore";

/**
 * Ofertas de troca (C13) que o cliente PODE aceitar naquele profissional — alimenta
 * o dot do botão "Trocar" e a lista de aceitar. Poll de 20s (WS instável no device).
 * Só busca quando há profissional + token + `enabled` (cliente aguardando na fila).
 */
export function useSwapOffers(professionalId: string | undefined, enabled: boolean) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const buscasPedidas = useConviteDeTrocaStore((s) => s.buscasPedidas);
  const ativo = enabled && !!professionalId && !!accessToken;

  const consulta = useQuery({
    queryKey: ["swap-offers-acceptable", professionalId],
    queryFn: () =>
      swapOfferService.listAcceptable(professionalId!, accessToken!).then((r) => r.data),
    enabled: ativo,
    staleTime: 20000,
    refetchInterval: 20000,
  });

  // SWAP_OFFER_CREATED (push ou WS): o pedido novo aparece na hora, sem esperar o poll.
  const { refetch } = consulta;
  useEffect(() => {
    if (buscasPedidas > 0 && ativo) void refetch();
  }, [buscasPedidas, ativo, refetch]);

  return consulta;
}

/**
 * nao-reenviar-pedido-de-troca (André, 08/11): os MEUS pedidos abertos (`/swap-offers/me`). A mesma chave do
 * `useOutOfQueueSwap`, para o cache ser um so. Poll de 20 s enquanto `enabled` (aguardando na fila).
 */
export function useMeusPedidosDeTroca(enabled: boolean) {
  const accessToken = useAuthStore((s) => s.accessToken);

  return useQuery({
    queryKey: ["swap-offers-mine"],
    queryFn: () => swapOfferService.listMine(accessToken!).then((r) => r.data),
    enabled: enabled && !!accessToken,
    staleTime: 20000,
    refetchInterval: 20000,
  });
}
