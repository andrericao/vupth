import { useEffect } from 'react';

import { codigoDeInicioService } from '@services/codigoDeInicioService';
import { useAuthStore } from '@stores/authStore';
import { useCodigoDeInicioStore } from '@stores/codigoDeInicioStore';

/**
 * O codigo de inicio do atendimento (DEC-303): o guardado no aparelho ou, sem
 * ele, o do servidor (e entao guardado). Sem atendimento ou sem login, null.
 */
export function useCodigoDeInicio(attendanceId: string | null | undefined): string | null {
  const accessToken = useAuthStore((s) => s.accessToken);
  const codigo = useCodigoDeInicioStore((s) => (attendanceId ? s.codigos[attendanceId] : undefined));

  useEffect(() => {
    if (!attendanceId || !accessToken || codigo) return;
    let vivo = true;
    (async () => {
      await useCodigoDeInicioStore.getState().restaurar();
      if (!vivo || useCodigoDeInicioStore.getState().codigos[attendanceId]) return;
      try {
        const { data } = await codigoDeInicioService.buscar(attendanceId, accessToken);
        if (vivo && data?.code) await useCodigoDeInicioStore.getState().guardar(attendanceId, data.code);
      } catch {
        // Backend sem o codigo (antes do BAK-2) ou sem rede: a linha nao aparece.
      }
    })();
    return () => {
      vivo = false;
    };
  }, [attendanceId, accessToken, codigo]);

  return codigo ?? null;
}
