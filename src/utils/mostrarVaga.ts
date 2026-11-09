import { vagaParaMostrar } from "@domain/vaga/vaga";
import { vagaService } from "@services/vagaService";
import { useAuthStore } from "@stores/authStore";
import { useVagaStore } from "@stores/vagaStore";

/**
 * vagas-e-monitoramento (CLI-1, DEC-191): chegou VACANCY_OPEN (WS ou push). Busca as vagas oferecidas a mim e abre o
 * convite com a do aviso (ou a primeira aberta, quando o WS nao traz o id). Ja preenchida ou sumida: nada abre.
 */
export async function mostrarVaga(vacancyId: string | null): Promise<void> {
  const accessToken = useAuthStore.getState().accessToken;
  if (!accessToken) return;
  try {
    const { data } = await vagaService.minhas(accessToken);
    const vaga = vagaParaMostrar(Array.isArray(data) ? data : [], vacancyId);
    if (vaga) {
      useVagaStore.getState().abrir(vaga);
      return;
    }
    // vaga-preenchida-limpa-bandeja: o toque numa notificacao antiga, de vaga que ja foi preenchida ou fechou, abre
    // "Vaga preenchida" em vez de nada.
    if (!vacancyId) return;
    const { data: uma } = await vagaService.uma(vacancyId, accessToken);
    if (uma && uma.status !== "OPEN" && !uma.mine) {
      useVagaStore.getState().abrir(uma);
      useVagaStore.getState().preencher(uma.id);
    }
  } catch {
    // sem a lista, o push do sistema ja avisou; o proximo aviso tenta de novo.
  }
}
