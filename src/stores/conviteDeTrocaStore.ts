import { create } from 'zustand';

import { SwapOfferResponse } from '@services/swapOfferService';

// O convite de troca na tela (D16). So em memoria: numa sessao nova, rever uma
// oferta que ainda esta aberta uma vez e aceitavel; o que nao pode e o mesmo
// popup voltar a cada poll de 20 s.
//
// bolinha-nos-pedidos-de-troca (André, 08/11, opção A do 2.4): o convite que fechou sem aceite fica
// "nao visto" e acende a bolinha em Opções e em "Pedidos de troca" ate a lista abrir.
interface ConviteDeTrocaState {
  atual: SwapOfferResponse | null;
  jaMostradas: string[];
  naoVistas: string[];
  mostrar: (oferta: SwapOfferResponse) => void;
  fechar: () => void;
  /** A lista de pedidos abriu: a bolinha apaga. */
  marcarVistas: () => void;
  /**
   * adiar-corte-so-popup e troca-de-vez-pedido-nao-aparece (CLI-4/5; Backend 29b3a89): chegou SWAP_OFFER_CREATED
   * (push ou WS). Sobe o contador e a lista de aceitaveis busca na hora, sem esperar o poll de 20 s; o convite abre.
   */
  buscasPedidas: number;
  pedirBusca: () => void;
  /**
   * ciclo-do-pedido-de-troca (DEC-282): o pedido encerrou (SWAP_OFFER_CLOSED / SWAP_REQUEST_CLOSED). Fecha o
   * convite dele, tira da bolinha, esconde das listas ate a proxima busca e pede a busca.
   */
  encerrados: string[];
  encerrar: (swapId: string) => void;
  /**
   * pedido-unico-de-troca (DEC-294): o toque no push do pedido abre a tela da troca de novo, mesmo que ela ja
   * tenha aparecido nesta sessao (quem fechou sem responder). O push nao diz qual pedido (so o atendimento de quem
   * recebe): esquece as ja mostradas e pede a busca, e a primeira que da para aceitar abre.
   */
  reabrir: () => void;
}

export const useConviteDeTrocaStore = create<ConviteDeTrocaState>((set, get) => ({
  atual: null,
  jaMostradas: [],
  naoVistas: [],
  mostrar: (oferta) => {
    if (get().atual) return; // um de cada vez: o proximo vem no proximo poll
    set({ atual: oferta, jaMostradas: [...get().jaMostradas, oferta.id] });
  },
  fechar: () => {
    const { atual, naoVistas } = get();
    set({ atual: null, naoVistas: atual && !naoVistas.includes(atual.id) ? [...naoVistas, atual.id] : naoVistas });
  },
  marcarVistas: () => set({ naoVistas: [] }),
  buscasPedidas: 0,
  pedirBusca: () => set({ buscasPedidas: get().buscasPedidas + 1 }),
  encerrados: [],
  encerrar: (swapId) => {
    const { atual, naoVistas, encerrados, buscasPedidas } = get();
    set({
      atual: atual?.id === swapId ? null : atual,
      naoVistas: naoVistas.filter((id) => id !== swapId),
      encerrados: encerrados.includes(swapId) ? encerrados : [...encerrados, swapId],
      buscasPedidas: buscasPedidas + 1,
    });
  },
  reabrir: () => set({ jaMostradas: [], buscasPedidas: get().buscasPedidas + 1 }),
}));

/** Tira das listas os pedidos que o servidor ja disse que encerraram. */
export function semEncerrados<T extends { id: string }>(lista: T[] | undefined, encerrados: string[]): T[] | undefined {
  if (!lista || encerrados.length === 0) return lista;
  return lista.filter((p) => !encerrados.includes(p.id));
}

/** A bolinha: algum pedido que ainda da para aceitar passou pelo convite e a lista nao abriu desde entao. */
export function temPedidoNaoVisto(aceitaveis: { id: string }[], naoVistas: string[]): boolean {
  return aceitaveis.some((o) => naoVistas.includes(o.id));
}
