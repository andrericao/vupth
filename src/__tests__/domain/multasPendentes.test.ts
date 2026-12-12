import { origemDaMulta, contaComMultas, lembreteDaMulta, partesDasMultas, reais } from '@domain/queue/multasPendentes';
import type { PendingPenalty } from '@services/penaltyService';

// Andre, 25/09: as multas pendentes entram na conta, separadas do serviço, e
// cada uma diz de onde veio (Backend 389a152).

const multa = (over: Partial<PendingPenalty> = {}): PendingPenalty => ({
  penaltyId: 'm1', type: 'LATE_CANCEL', amount: 5,
  originDate: '2026-09-25T15:00:00', originProfessionalName: 'Carlos', originEstablishmentName: 'Barbearia Premium',
  ...over,
});

describe('de onde veio a multa', () => {
  it('motivo, quem e quando', () => {
    expect(origemDaMulta(multa())).toBe('Saiu da fila · Carlos, Barbearia Premium · 25/09');
    expect(origemDaMulta(multa({ type: 'NO_SHOW' }))).toMatch(/^Não compareceu/);
    expect(origemDaMulta(multa({ type: 'LATE_ARRIVAL' }))).toMatch(/^3º atraso/);
  });

  it('o que falta some sem deixar lacuna; tipo desconhecido vira "Multa"', () => {
    expect(origemDaMulta(multa({ type: 'X', originProfessionalName: null, originEstablishmentName: null, originDate: null }))).toBe('Multa');
    expect(origemDaMulta(multa({ originEstablishmentName: null, originDate: 'lixo' }))).toBe('Saiu da fila · Carlos');
  });
});

describe('a conta do próximo atendimento', () => {
  it('serviço + multas', () => {
    expect(contaComMultas(30, [multa(), multa({ penaltyId: 'm2', amount: 3 })])).toEqual({ servico: 30, desconto: 0, servicoComCupom: 30, totalMultas: 8, total: 38 });
    expect(contaComMultas(30, [])).toEqual({ servico: 30, desconto: 0, servicoComCupom: 30, totalMultas: 0, total: 30 });
  });

  // cupom-abate-no-resumo (André, 24/10): o cupom abate so os servicos; a multa nunca entra no desconto.
  it('com cupom: servicos - cupom + multas (a multa fica inteira)', () => {
    expect(contaComMultas(75, [multa({ amount: 5 })], 10)).toEqual({ servico: 75, desconto: 10, servicoComCupom: 65, totalMultas: 5, total: 70 });
    // desconto maior que os servicos nunca deixa o servico negativo
    expect(contaComMultas(8, [multa({ amount: 5 })], 10).total).toBe(5);
  });

  it('valor que veio como texto ainda soma; lixo conta zero', () => {
    expect(contaComMultas(10, [multa({ amount: '5.00' as never }), multa({ amount: 'x' as never })]).total).toBe(15);
  });

  it('em reais', () => {
    expect(reais(38)).toBe('R$ 38,00');
  });
});

// lembrar-multa-pendente-ao-entrar-na-fila (André, 24/10)
describe('o lembrete da multa ao entrar na fila', () => {
  const multa = (amount: number | string, id = 'm1'): PendingPenalty => ({ penaltyId: id, type: 'LATE_CANCEL', amount, originProfessionalName: 'Carlos' } as PendingPenalty);

  it('sem multa pendente, não há lembrete', () => {
    expect(lembreteDaMulta([])).toBeNull();
  });

  it('com multa, diz o valor somado e que ela entra neste corte', () => {
    const l = lembreteDaMulta([multa(5), multa(5, 'm2')])!;
    expect(l.titulo).toBe('Multa pendente');
    expect(l.mensagem).toBe('Você tem R$ 10,00 em multa. Ela entra no valor deste atendimento.');
    expect([l.cancelar, l.continuar]).toEqual(['Cancelar', 'Continuar']);
  });
});

// multas-teste-x-app (DEC-175): teste × app só quando as duas partes existem.
describe('as duas partes das multas', () => {
  it('teste e app maiores que zero: as duas partes', () => {
    expect(partesDasMultas({ testTotal: 5, appTotal: 10 })).toBe('Do período de teste R$ 5,00 · Cobradas pelo app R$ 10,00');
  });
  it('uma parte zero, ausente ou resposta antiga: nada', () => {
    expect(partesDasMultas({ testTotal: 5, appTotal: 0 })).toBeNull();
    expect(partesDasMultas({ testTotal: 0, appTotal: 5 })).toBeNull();
    expect(partesDasMultas({})).toBeNull();
    expect(partesDasMultas(null)).toBeNull();
    expect(partesDasMultas(undefined)).toBeNull();
  });
});
