import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { vagaService, type PedidoDeGrupo, type PedidoDeMonitoramento } from "@services/vagaService";
import { useAuthStore } from "@stores/authStore";

export const CHAVE_MONITORAMENTOS_DE_VAGA = ["monitoramentos-de-vaga"] as const;

/** vagas-e-monitoramento (CLI-1, DEC-191): os "Avisar se abrir vaga" do cliente (GET /vacancy-watches/me). */
export function useMonitoramentosDeVaga() {
  const accessToken = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: CHAVE_MONITORAMENTOS_DE_VAGA,
    queryFn: () => vagaService.monitoramentos(accessToken!).then((r) => r.data ?? []),
    enabled: !!accessToken,
    staleTime: 30000,
  });
}

/** Pedir e parar um monitoramento; os dois recarregam a lista. */
export function useMudarMonitoramentoDeVaga() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const recarregar = () => queryClient.invalidateQueries({ queryKey: CHAVE_MONITORAMENTOS_DE_VAGA });
  const pedir = useMutation({
    mutationFn: (pedido: PedidoDeMonitoramento) => vagaService.monitorar(pedido, accessToken!),
    onSettled: recarregar,
  });
  const pedirGrupo = useMutation({
    mutationFn: (pedido: PedidoDeGrupo) => vagaService.monitorarGrupo(pedido, accessToken!),
    onSettled: recarregar,
  });
  const parar = useMutation({
    mutationFn: (id: string) => vagaService.pararDeMonitorar(id, accessToken!),
    onSettled: recarregar,
  });
  return { pedir, pedirGrupo, parar };
}
