import { useInfiniteQuery } from "@tanstack/react-query";

import { attendanceService, ClientAttendanceFilters } from "@services/attendanceService";
import { useAuthStore } from "@stores/authStore";
import { useTelaEmFoco } from "@hooks/useTelaEmFoco";
import {
  HISTORICO_POR_PAGINA,
  comoPaginaDoHistorico,
  juntarHistorico,
  proximaPaginaDoHistorico,
} from "@domain/attendance/paginacaoDoHistorico";

/**
 * Historico de atendimentos do cliente logado (GET /attendances/client/me).
 * O clientId vem do JWT. Filtros opcionais: status, dateFrom, dateTo.
 *
 * Em paginas (teto-de-busca-12-meses, CLI-18): a primeira ao abrir (25, ou `porPagina`), a proxima com
 * `fetchNextPage` enquanto `hasNextPage`. `data` segue sendo a lista, do mais novo para o mais antigo; o poll
 * rele as paginas ja carregadas. Com o servidor sem o contrato, vem tudo numa pagina so.
 */
export function useClientAttendances(filters?: ClientAttendanceFilters, porPagina: number = HISTORICO_POR_PAGINA) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const emFoco = useTelaEmFoco();

  const query = useInfiniteQuery({
    queryKey: ["client-attendances", filters ?? null, porPagina],
    queryFn: ({ pageParam }) =>
      attendanceService
        .listClientHistoryPage(accessToken!, pageParam, porPagina, filters)
        .then((res) => comoPaginaDoHistorico(res.data, pageParam)),
    initialPageParam: 0,
    getNextPageParam: proximaPaginaDoHistorico,
    enabled: !!accessToken,
    staleTime: 30000,
    // WS fora do ar → atualiza sozinho enquanto a tela está aberta.
    // so com a tela em foco (estudo-desempenho, proposta 4)
    refetchInterval: emFoco ? 30000 : false,
  });

  const data = query.data ? juntarHistorico(query.data.pages) : undefined;
  return { ...query, data };
}
