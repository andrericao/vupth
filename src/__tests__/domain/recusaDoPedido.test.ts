import {
  RECUSA_BOTAO,
  RECUSA_MENSAGEM,
  RECUSA_TITULO,
  avisarRecusaDoPedido,
  esquecerRecusas,
  recusaDoPedido,
} from '../../domain/queue/recusaDoPedido';

// pedido-unico-de-troca (DEC-294, 7): recusaram o meu pedido de troca.
describe('recusaDoPedido', () => {
  beforeEach(() => esquecerRecusas());

  it('lê o id do push (swapOfferId) e do WS (swapId); outro tipo ou sem id é nulo', () => {
    expect(recusaDoPedido({ type: 'SWAP_OFFER_REFUSED', swapOfferId: 'of1' })).toBe('of1');
    expect(recusaDoPedido({ type: 'SWAP_OFFER_REFUSED', swapId: 'of2' })).toBe('of2');
    expect(recusaDoPedido({ type: 'SWAP_OFFER_REFUSED' })).toBeNull();
    expect(recusaDoPedido({ type: 'SWAP_OFFER_CLOSED', swapId: 'of1' })).toBeNull();
    expect(recusaDoPedido(null)).toBeNull();
  });

  it('o aviso sai uma vez por pedido, com o botão de oferecer a qualquer um', () => {
    const alert = jest.fn();
    expect(avisarRecusaDoPedido(alert, 'of1')).toBe(true);
    expect(avisarRecusaDoPedido(alert, 'of1')).toBe(false);
    expect(avisarRecusaDoPedido(alert, 'of2')).toBe(true);
    expect(alert).toHaveBeenCalledTimes(2);
    expect(alert).toHaveBeenCalledWith(RECUSA_TITULO, RECUSA_MENSAGEM, [{ text: RECUSA_BOTAO }]);
    expect(RECUSA_BOTAO).toBe('Oferecer a qualquer um da fila');
  });
});
