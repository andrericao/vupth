import { temPedidoNaoVisto, useConviteDeTrocaStore } from '@stores/conviteDeTrocaStore';
import { SwapOfferResponse } from '@services/swapOfferService';

// bolinha-nos-pedidos-de-troca (André, 08/11, opção A do 2.4).
const oferta = (id: string) => ({ id }) as SwapOfferResponse;

describe('conviteDeTrocaStore — bolinha dos pedidos de troca', () => {
  beforeEach(() => useConviteDeTrocaStore.setState({ atual: null, jaMostradas: [], naoVistas: [] }));

  it('o convite que fecha sem aceite fica não visto', () => {
    const s = useConviteDeTrocaStore.getState();
    s.mostrar(oferta('a'));
    useConviteDeTrocaStore.getState().fechar();
    expect(useConviteDeTrocaStore.getState().atual).toBeNull();
    expect(useConviteDeTrocaStore.getState().naoVistas).toEqual(['a']);
  });

  it('fechar sem convite na tela não muda nada; o mesmo convite não entra duas vezes', () => {
    useConviteDeTrocaStore.getState().fechar();
    expect(useConviteDeTrocaStore.getState().naoVistas).toEqual([]);
    useConviteDeTrocaStore.setState({ atual: oferta('a'), naoVistas: ['a'] });
    useConviteDeTrocaStore.getState().fechar();
    expect(useConviteDeTrocaStore.getState().naoVistas).toEqual(['a']);
  });

  it('abrir a lista apaga a bolinha', () => {
    useConviteDeTrocaStore.setState({ naoVistas: ['a', 'b'] });
    useConviteDeTrocaStore.getState().marcarVistas();
    expect(useConviteDeTrocaStore.getState().naoVistas).toEqual([]);
  });

  it('a bolinha só acende para pedido que ainda dá para aceitar', () => {
    expect(temPedidoNaoVisto([oferta('a')], ['a'])).toBe(true);
    expect(temPedidoNaoVisto([oferta('b')], ['a'])).toBe(false);
    expect(temPedidoNaoVisto([], ['a'])).toBe(false);
  });
});
