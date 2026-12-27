import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";

import { marcaDoSegundo, parParaAvisar, type MarcaDoSegundo } from "@domain/attendance/cruzamento";
import { useMeusPedidosDeTroca } from "@hooks/useSwapOffers";
import { useTelaEmFoco } from "@hooks/useTelaEmFoco";
import { cruzamentoService } from "@services/cruzamentoService";
import { useAuthStore } from "@stores/authStore";
import { useCruzamentoStore } from "@stores/cruzamentoStore";

/**
 * cliente-em-duas-lojas (DEC-599, mockup ③, ⑤ e ⑦): em Atendimentos, abre o aviso que o push não trouxe e diz o que o
 * cliente já escolheu para o segundo. Só pergunta com dois ou mais atendimentos (`quantos`). Sem a rota no servidor ou
 * sem rede: nada muda na tela.
 */
export function useCruzamentos(quantos: number): (attendanceId: string) => MarcaDoSegundo | null {
  const accessToken = useAuthStore((s) => s.accessToken);
  const emFoco = useTelaEmFoco();
  const { data: pares } = useQuery({
    queryKey: ["cruzamentos"],
    queryFn: () => cruzamentoService.pares(accessToken!).then(({ data }) => data?.pairs ?? []),
    enabled: !!accessToken && quantos > 1 && emFoco,
    staleTime: 0,
    refetchInterval: 60000,
    retry: false,
  });
  const { data: pedidos } = useMeusPedidosDeTroca(emFoco && !!pares?.length);

  useEffect(() => {
    // Os pedidos de troca vêm depois dos pares: sem eles, o aviso voltaria para quem já pediu a troca.
    if (!emFoco || !pedidos) return;
    const par = parParaAvisar(pares, pedidos);
    const { par: aberto, abrir } = useCruzamentoStore.getState();
    if (par && !aberto) abrir(par);
  }, [emFoco, pares, pedidos]);

  return (attendanceId) => (quantos > 1 ? marcaDoSegundo(pares, pedidos, attendanceId) : null);
}
