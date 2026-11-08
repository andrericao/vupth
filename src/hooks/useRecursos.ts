import { useQuery } from '@tanstack/react-query';

import { recursosService } from '@services/recursosService';
import { useAuthStore } from '@stores/authStore';

/**
 * A chave do Recursos esta ligada para quem esta logado? (DEC-190). Na falha, sem login ou enquanto carrega: desligada.
 * Cache de 5 min: ligar a chave no Painel chega ao app na proxima busca.
 */
export function useRecurso(chave: string): boolean {
  const accessToken = useAuthStore((s) => s.accessToken);
  const { data } = useQuery({
    queryKey: ['recursos-me'],
    queryFn: () => recursosService.meus(accessToken!).then((r) => r.data?.enabled ?? []),
    enabled: !!accessToken,
    staleTime: 5 * 60_000,
    retry: false,
  });
  return !!accessToken && (data ?? []).includes(chave);
}
