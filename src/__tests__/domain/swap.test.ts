/**
 * A hora e a da loja, e sem o fuso vale Sao Paulo (DEC-519): estes casos sao com o celular la. O CI roda em UTC.
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Sao_Paulo"}
 */
import {
  acceptOfferErrorMessage,
  acceptOfferText,
  myOfferText,
  outOfQueueOfferErrorMessage,
  isOutOfQueueOffer,
  vanishedPendingOffers,
  findSwapAttendance,
  inQueueOfferErrorMessage,
  PEDIDO_DE_TROCA_JA_ABERTO,
  temPedidoDeTrocaAberto,
  textoDoHorarioDaTroca,
  textoDoHorarioDoMeuPedido,
} from '../../domain/queue/swap';

describe('swap text', () => {
  it('acceptOfferText: EARLIER = alguém passa na frente; LATER = eu subo', () => {
    expect(acceptOfferText('EARLIER')).toMatch(/passar na sua frente/);
    expect(acceptOfferText('LATER')).toMatch(/subir na fila/);
  });

  it('myOfferText: rótulo do próprio pedido', () => {
    expect(myOfferText('EARLIER')).toBe('Pedido para adiantar');
    expect(myOfferText('LATER')).toBe('Pedido para atrasar');
  });

  it('myOfferText: oferta de FORA da fila (fatia 2) é "entrar por troca"', () => {
    expect(myOfferText('EARLIER', true)).toBe('Pedido para entrar por troca');
  });

  describe('outOfQueueOfferErrorMessage', () => {
    it('NOT_ALLOWED de fora = já estou na fila desse profissional', () => {
      expect(outOfQueueOfferErrorMessage('QUEUE_SWAP_OFFER_NOT_ALLOWED')).toMatch(
        /já está na fila desse profissional/,
      );
    });

    it('serviço de outro profissional / inexistente', () => {
      expect(outOfQueueOfferErrorMessage('SERVICE_ITEM_NOT_OF_PROFESSIONAL')).toMatch(
        /não é deste profissional/,
      );
      expect(outOfQueueOfferErrorMessage('SERVICE_ITEM_NOT_FOUND')).toMatch(
        /Serviço não encontrado/,
      );
      expect(outOfQueueOfferErrorMessage('PROFESSIONAL_NOT_FOUND')).toMatch(
        /Profissional não encontrado/,
      );
    });

    it('sem código: 401 pede login; demais caem no genérico', () => {
      expect(outOfQueueOfferErrorMessage(undefined, 401)).toMatch(/Entre na sua conta/);
      expect(outOfQueueOfferErrorMessage(undefined, 500)).toMatch(/Tente novamente/);
      expect(outOfQueueOfferErrorMessage()).toMatch(/Tente novamente/);
    });
  });

  // Detecção do aceite quando o solicitante está FORA da fila: sem WS, o sinal é
  // a oferta sumir do /swap-offers/me (só lista OPEN) + o atendimento aparecer.
  describe('detecção do aceite (fatia 2)', () => {
    it('isOutOfQueueOffer: sem attendance de origem = publicada de fora', () => {
      expect(isOutOfQueueOffer({ requesterAttendanceId: null })).toBe(true);
      expect(isOutOfQueueOffer({ requesterAttendanceId: 'att-1' })).toBe(false);
    });

    it('vanishedPendingOffers: sobra quem não está mais OPEN', () => {
      const pending = [{ offerId: 'a' }, { offerId: 'b' }];
      expect(vanishedPendingOffers(pending, [{ id: 'a' }])).toEqual([{ offerId: 'b' }]);
      expect(vanishedPendingOffers(pending, [{ id: 'a' }, { id: 'b' }])).toEqual([]);
      expect(vanishedPendingOffers(pending, [])).toEqual(pending);
    });

    it('findSwapAttendance: acha o atendimento ativo daquele profissional', () => {
      const history = [
        { id: 'old', professionalId: 'p1', status: 'FINISHED' },
        { id: 'other', professionalId: 'p2', status: 'SCHEDULED' },
        { id: 'novo', professionalId: 'p1', status: 'SCHEDULED' },
      ];
      expect(findSwapAttendance(history, 'p1')?.id).toBe('novo');
      expect(findSwapAttendance(history, 'p3')).toBeUndefined();
    });

    it('findSwapAttendance: LATE também conta (ainda aguardando)', () => {
      expect(
        findSwapAttendance([{ id: 'x', professionalId: 'p1', status: 'LATE' }], 'p1')?.id,
      ).toBe('x');
    });

    it('findSwapAttendance: histórico só com encerrados = nada (cancelada/expirada)', () => {
      const history = [
        { id: 'a', professionalId: 'p1', status: 'CANCELLED' },
        { id: 'b', professionalId: 'p1', status: 'FINISHED' },
      ];
      expect(findSwapAttendance(history, 'p1')).toBeUndefined();
    });
  });
});

// D14 (Backend a69d4e5): troca so entre duracoes parecidas — 422 no aceite.
describe('acceptOfferErrorMessage', () => {
  it('duracao incompativel: diz a regra e que a vez nao mudou', () => {
    expect(acceptOfferErrorMessage('QUEUE_SWAP_DURATION_INCOMPATIBLE')).toMatch(/duração parecida/);
  });
  it('oferta sumida e o caso geral seguem como antes', () => {
    expect(acceptOfferErrorMessage('QUEUE_SWAP_OFFER_NOT_FOUND')).toBe('Essa oferta não está mais disponível.');
    expect(acceptOfferErrorMessage(undefined)).toMatch(/aceita por outra pessoa/);
  });
});

// pedido-de-troca-mostra-horario e nao-reenviar-pedido-de-troca (André, 08/11; Backend 9f873af).
describe('troca: horário do pedido e pedido repetido', () => {
  const hhmm = (iso: string) => {
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  it('o horário do Backend vale primeiro; com a fila em mãos, diz o lugar', () => {
    const iso = '2026-11-08T14:30:00-03:00';
    const vaga = { posicao: 2, horarioMs: new Date('2026-11-08T15:00:00-03:00').getTime() };
    expect(textoDoHorarioDaTroca(iso, vaga)).toBe(`Você vai para o 2º lugar, por volta de ${hhmm(iso)}`);
    expect(textoDoHorarioDaTroca(iso, null)).toBe(`Você passa a ser atendido por volta de ${hhmm(iso)}`);
  });

  it('sem o horário do Backend, usa a conta da fila; sem nada, null', () => {
    const vaga = { posicao: 3, horarioMs: new Date('2026-11-08T15:00:00-03:00').getTime() };
    expect(textoDoHorarioDaTroca(null, vaga)).toMatch(/^Você vai para o 3º lugar, por volta de \d{2}:\d{2}$/);
    expect(textoDoHorarioDaTroca(undefined, null)).toBeNull();
    expect(textoDoHorarioDaTroca('não é data', null)).toBeNull();
  });

  it('o meu pedido diz o horário de quem aceitar', () => {
    const iso = '2026-11-08T16:05:00-03:00';
    expect(textoDoHorarioDoMeuPedido(iso)).toBe(`Quem aceitar fica com o horário de ${hhmm(iso)}`);
    expect(textoDoHorarioDoMeuPedido(null)).toBeNull();
    expect(textoDoHorarioDoMeuPedido('x')).toBeNull();
  });

  it('409 QUEUE_SWAP_OFFER_ALREADY_OPEN tem mensagem clara, de dentro e de fora da fila', () => {
    expect(inQueueOfferErrorMessage('QUEUE_SWAP_OFFER_ALREADY_OPEN')).toBe(PEDIDO_DE_TROCA_JA_ABERTO);
    expect(outOfQueueOfferErrorMessage('QUEUE_SWAP_OFFER_ALREADY_OPEN', 409)).toBe(PEDIDO_DE_TROCA_JA_ABERTO);
    expect(inQueueOfferErrorMessage('QUEUE_SWAP_OFFER_NOT_ALLOWED')).toMatch(/aguardando na fila/);
    expect(inQueueOfferErrorMessage('OUTRO')).toBeNull();
  });

  it('temPedidoDeTrocaAberto: só o OPEN conta', () => {
    expect(temPedidoDeTrocaAberto([{ status: 'OPEN' }])).toBe(true);
    expect(temPedidoDeTrocaAberto([{ status: 'CANCELLED' }])).toBe(false);
    expect(temPedidoDeTrocaAberto([])).toBe(false);
  });
});
