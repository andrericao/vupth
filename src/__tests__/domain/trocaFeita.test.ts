/**
 * A hora e a da loja, e sem o fuso vale Sao Paulo (DEC-519): estes casos sao com o celular la. O CI roda em UTC.
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Sao_Paulo"}
 */
import {
  JANELA_DA_TROCA_MS,
  TROCA_FEITA_MENSAGEM,
  TROCA_FEITA_TITULO,
  avisarTrocaAceitaAqui,
  avisoDeChegada,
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

// pedido-unico-de-troca (DEC-294, 6 e 8): o aviso da hora de estar na loja.
describe('avisoDeChegada', () => {
  const iso = '2026-12-02T14:30:00Z';
  it('com N do Backend: a hora e os minutos, no singular e no plural', () => {
    expect(avisoDeChegada({ offeredTime: iso, arrivalNoticeMinutes: 12 })).toMatch(
      /^Seu atendimento iniciará às \d{2}:\d{2}\. Esteja na loja em 12 minutos\.$/,
    );
    expect(avisoDeChegada({ offeredTime: iso, arrivalNoticeMinutes: 1 })).toMatch(/em 1 minuto\.$/);
  });

  it('N <= 0: esteja na loja agora', () => {
    expect(avisoDeChegada({ offeredTime: iso, arrivalNoticeMinutes: 0 })).toMatch(/Esteja na loja agora\.$/);
    expect(avisoDeChegada({ offeredTime: iso, arrivalNoticeMinutes: -3 })).toMatch(/Esteja na loja agora\.$/);
  });

  it('o N da resposta do aceite vale primeiro; a hora vem da oferta ou da resposta', () => {
    expect(avisoDeChegada({ offeredTime: iso, arrivalNoticeMinutes: 30 }, { arrivalNoticeMinutes: 8 })).toMatch(/em 8 minutos/);
    expect(avisoDeChegada(null, { offeredTime: iso, arrivalNoticeMinutes: 8 })).toMatch(/em 8 minutos/);
  });

  it('sem N, sem hora ou com hora inválida: nada', () => {
    expect(avisoDeChegada({ offeredTime: iso, arrivalNoticeMinutes: null })).toBeNull();
    expect(avisoDeChegada({ offeredTime: null, arrivalNoticeMinutes: 5 })).toBeNull();
    expect(avisoDeChegada({ offeredTime: 'lixo', arrivalNoticeMinutes: 5 })).toBeNull();
    expect(avisoDeChegada(undefined)).toBeNull();
  });

  it('o aviso de quem aceitou usa o aviso de chegada quando há; senão o de sempre', () => {
    const alert = jest.fn();
    avisarTrocaAceitaAqui(alert, 1, { offeredTime: iso, arrivalNoticeMinutes: 10 });
    expect(alert).toHaveBeenLastCalledWith('Troca feita', expect.stringMatching(/Esteja na loja em 10 minutos\.$/));
    avisarTrocaAceitaAqui(alert, 2, { offeredTime: iso, arrivalNoticeMinutes: null });
    expect(alert).toHaveBeenLastCalledWith('Troca feita', 'Sua posição na fila foi atualizada.');
  });
});
