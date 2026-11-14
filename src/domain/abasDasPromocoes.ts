// campanhas-abas-no-topo (CLI-20, André 14/11, proposta B, igual ao Partner PAR-9): as tres secoes das Promocoes
// (Ativas, Disponiveis e Passadas) viram abas no topo, e so uma aparece por vez.

export type AbaDasPromocoes = "ativas" | "disponiveis" | "passadas";

/** Passadas por pagina ("Carregar mais"). As do cliente vem todas de uma vez; a tela mostra 20 por vez. */
export const PASSADAS_POR_PAGINA = 20;

/** Abre em Ativas; sem nenhuma ativa e com alguma no ar, em Disponiveis. */
export function abaInicial(nAtivas: number, nDisponiveis: number): AbaDasPromocoes {
  return nAtivas === 0 && nDisponiveis > 0 ? "disponiveis" : "ativas";
}

/** O texto da aba vazia. */
export function textoDaAbaVazia(aba: AbaDasPromocoes): string {
  if (aba === "ativas") return "Nenhuma promoção ativa. Veja as Disponíveis.";
  if (aba === "disponiveis") return "Nenhuma promoção disponível agora.";
  return "Nenhuma promoção passada.";
}
