import { useQuery } from '@tanstack/react-query';

import { establishmentService } from '@services/establishmentService';
import type { Fuso } from '@domain/establishment/fusoDaLoja';

/**
 * O fuso da loja (DEC-519), pelo mesmo cache de `useEstablishment`: vindo da loja, nao sai request. Sem resposta, ou
 * com o Backend anterior, e `undefined`, que vale Sao Paulo.
 */
export function useFusoDaLoja(establishmentId: string | null | undefined): Fuso {
  const { data } = useQuery({
    queryKey: ['establishment', establishmentId],
    queryFn: () => establishmentService.getById(establishmentId!).then((res) => res.data),
    enabled: !!establishmentId,
    staleTime: 60000,
  });
  return data?.time_zone;
}
