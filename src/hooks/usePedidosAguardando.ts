import { useQuery } from "@tanstack/react-query";

import { cutRequestService } from "@services/cutRequestService";
import { useAuthStore } from "@stores/authStore";
import { useTelaEmFoco } from "@hooks/useTelaEmFoco";

/**
 * Os pedidos do cliente que esperam resposta do profissional ("aguardando",
 * DEC-302): GET /attendances/cut-requests/mine. Poll de 30 s com a tela em foco,
 * como os agendamentos: a recusa, o aceite e o vencimento tiram o pedido da lista.
 */
export function usePedidosAguardando() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const emFoco = useTelaEmFoco();

  return useQuery({
    queryKey: ["cut-requests-mine"],
    queryFn: () => cutRequestService.listarMeus(accessToken!).then((res) => res.data),
    enabled: !!accessToken,
    staleTime: 30000,
    refetchInterval: emFoco ? 30000 : false,
  });
}
