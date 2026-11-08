import {
  JANELA_DA_TROCA_MS,
  TROCA_FEITA_MENSAGEM,
  TROCA_FEITA_TITULO,
  avisarTrocaAceitaAqui,
  avisarTrocaFeitaDoServidor,
  esquecerTrocaFeita,
} from '../../domain/queue/trocaFeita';

// troca-um-modal-so (André, 08/11): ao aceitar a troca, um aviso só.
describe('trocaFeita', () => {
  beforeEach(() => esquecerTrocaFeita());

  it('o texto do app tem acento', () => {
    expect(TROCA_FEITA_TITULO).toBe('Troca feita');
    expect(TROCA_FEITA_MENSAGEM).toBe('Sua posição na fila foi atualizada.');
  });

  it('quem aceitou no app vê o aviso; o do servidor, logo depois, não repete', () => {
    const alert = jest.fn();
    avisarTrocaAceitaAqui(alert, 1000);
    expect(avisarTrocaFeitaDoServidor(alert, 1000 + 5000)).toBe(false);
    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledWith(TROCA_FEITA_TITULO, TROCA_FEITA_MENSAGEM);
  });

  it('o outro lado: WS e push chegam juntos e sai um aviso só', () => {
    const alert = jest.fn();
    expect(avisarTrocaFeitaDoServidor(alert, 0)).toBe(true);
    expect(avisarTrocaFeitaDoServidor(alert, 300)).toBe(false);
    expect(alert).toHaveBeenCalledTimes(1);
  });

  it('passada a janela, uma troca nova avisa de novo', () => {
    const alert = jest.fn();
    avisarTrocaFeitaDoServidor(alert, 0);
    expect(avisarTrocaFeitaDoServidor(alert, JANELA_DA_TROCA_MS)).toBe(true);
    expect(alert).toHaveBeenCalledTimes(2);
  });

  it('o aceite no app sempre avisa, mesmo logo depois de outro aviso', () => {
    const alert = jest.fn();
    avisarTrocaFeitaDoServidor(alert, 0);
    avisarTrocaAceitaAqui(alert, 10);
    expect(alert).toHaveBeenCalledTimes(2);
  });

  it('sem hora passada usa o relógio', () => {
    const alert = jest.fn();
    expect(avisarTrocaFeitaDoServidor(alert)).toBe(true);
    avisarTrocaAceitaAqui(alert);
    expect(alert).toHaveBeenCalledTimes(2);
  });
});
