import { parDoAviso } from '@domain/attendance/cruzamento';
import { cruzamentoService } from '@services/cruzamentoService';
import { useAuthStore } from '@stores/authStore';
import { useCruzamentoStore } from '@stores/cruzamentoStore';

/** O aviso só traz os ids: busca o par na hora. Já não cruza, já decidido ou sem rede: nada abre. */
export async function mostrarCruzamento(ids: string[]): Promise<void> {
  const { accessToken } = useAuthStore.getState();
  if (!accessToken) return;
  try {
    const { data } = await cruzamentoService.pares(accessToken);
    const par = parDoAviso(data?.pairs, ids);
    if (par) useCruzamentoStore.getState().abrir(par);
  } catch {
    // O aviso volta na próxima mudança de previsão; aqui não há o que o cliente possa fazer.
  }
}
