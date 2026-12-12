import { useCallback, useEffect, useRef, useState } from "react";

import { FaltasDoCliente, penaltyService } from "@services/penaltyService";
import { useAuthStore } from "@stores/authStore";

/**
 * As faltas do cliente em 90 dias (GET /clients/me/absences); só com conta. perfil-em-menus (CLI-12).
 * Como o useMultasPendentes: uma leitura ao abrir e `refetch` ao voltar; falha de rede deixa `null`.
 */
export function useFaltas(): { data: FaltasDoCliente | null; refetch: () => void } {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [data, setData] = useState<FaltasDoCliente | null>(null);
  const vivo = useRef(true);
  const refetch = useCallback(() => {
    if (!accessToken) return;
    penaltyService
      .absences(accessToken)
      .then((r) => {
        if (vivo.current) setData(r.data);
      })
      .catch(() => {});
  }, [accessToken]);
  useEffect(() => {
    vivo.current = true;
    refetch();
    return () => {
      vivo.current = false;
    };
  }, [refetch]);
  return { data, refetch };
}
