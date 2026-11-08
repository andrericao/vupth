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
}));

/** A bolinha: algum pedido que ainda da para aceitar passou pelo convite e a lista nao abriu desde entao. */
export function temPedidoNaoVisto(aceitaveis: { id: string }[], naoVistas: string[]): boolean {
  return aceitaveis.some((o) => naoVistas.includes(o.id));
}
