import { useQuery } from '@tanstack/react-query';

import { CHAVE_DO_ENCAIXE, pedidoAberto } from '@domain/encaixe/pedido';
import { encaixeService } from '@services/encaixeService';
import { useAuthStore } from '@stores/authStore';
import { useRecurso } from '@hooks/useRecursos';

export const CHAVE_DOS_ENCAIXES = ['encaixes'] as const;

/**
 * Os MEUS pedidos de encaixe ainda abertos (pedir-encaixe, DEC-143: acompanha so em Atendimentos). Com a chave
 * desligada nao busca nada. Poll de 20 s enquanto houver pedido aberto: a resposta do profissional chega por push,
 * mas o card nao depende dele.
 */
export function useEncaixesAbertos() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const meuId = useAuthStore((s) => s.user?.id);
  const ligado = useRecurso(CHAVE_DO_ENCAIXE);
  const q = useQuery({
    queryKey: CHAVE_DOS_ENCAIXES,
    queryFn: () => encaixeService.listar(accessToken!).then((r) => r.data ?? []),
    enabled: ligado && !!accessToken,
    staleTime: 20_000,
    refetchInterval: (query) => ((query.state.data ?? []).some(pedidoAberto) ? 20_000 : false),
  });
  const abertos = ligado
    ? (q.data ?? []).filter((p) => pedidoAberto(p) && (!meuId || !p.client_id || p.client_id === meuId))
    : [];
  return { ...q, abertos };
}
