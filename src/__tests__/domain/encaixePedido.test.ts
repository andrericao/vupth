import {
  cartaoDoEncaixe,
  horarioDoEncaixe,
  lerValor,
  mensagemDoEncaixe,
  pedidoAberto,
  problemaDoValor,
  SUGESTOES_DO_ENCAIXE,
  VALOR_MINIMO_DO_ENCAIXE,
} from '@domain/encaixe/pedido';
import { PedidoDeEncaixe } from '@services/encaixeService';

// pedir-encaixe (CLI-25, DEC-143): sugestoes R$ 5, 10 e 15, campo livre, minimo R$ 3, sem teto.
const pedido = (over: Partial<PedidoDeEncaixe> = {}): PedidoDeEncaixe => ({
  id: 'f1',
  status: 'PENDING',
  ahead_count: 2,
  desired_time: new Date(2026, 10, 8, 16, 0).toISOString(),
  current_extra: 10,
  ...over,
});

describe('encaixe — o valor', () => {
  it('as regras do André: 5, 10 e 15; mínimo 3', () => {
    expect([...SUGESTOES_DO_ENCAIXE]).toEqual([5, 10, 15]);
    expect(VALOR_MINIMO_DO_ENCAIXE).toBe(3);
  });

  it('lê o que a pessoa digita', () => {
    expect(lerValor('10')).toBe(10);
    expect(lerValor('10,5')).toBe(10.5);
    expect(lerValor('R$ 12,50')).toBe(12.5);
    expect(lerValor('1.234,56')).toBe(1234.56);
    expect(lerValor('')).toBeNull();
    expect(lerValor('abc')).toBeNull();
  });

  it('abaixo do mínimo ou vazio não vale; sem teto', () => {
    expect(problemaDoValor(null)).toBe('Diga quanto você oferece.');
    expect(problemaDoValor(2.99)).toBe('O mínimo é R$ 3,00.');
    expect(problemaDoValor(3)).toBeNull();
    expect(problemaDoValor(500)).toBeNull();
  });
});

describe('encaixe — as recusas do servidor', () => {
  it.each([
    ['FIT_IN_ALREADY_OPEN', 'já tem um pedido'],
    ['FIT_IN_ONLY_TODAY', 'só para a fila de hoje'],
    ['FIT_IN_CLOSED', 'já foi decidido'],
    ['FIT_IN_NOT_YOUR_TURN', 'vez do profissional'],
    ['FIT_IN_DISABLED', 'não está disponível'],
    [undefined, 'Tente de novo'],
  ])('%s', (code, trecho) => {
    expect(mensagemDoEncaixe(code)).toContain(trecho);
  });
});

describe('encaixe — o card em Atendimentos', () => {
  it('só os abertos aparecem', () => {
    expect(pedidoAberto({ status: 'PENDING' })).toBe(true);
    expect(pedidoAberto({ status: 'COUNTERED' })).toBe(true);
    for (const s of ['ACCEPTED', 'DECLINED', 'EXPIRED', 'CANCELLED'] as const) expect(pedidoAberto({ status: s })).toBe(false);
  });

  it('aguardando: o valor e a espera; a vez é do profissional', () => {
    expect(cartaoDoEncaixe(pedido())).toEqual({
      rotulo: 'Aguardando',
      valor: 'R$ 10,00 a mais',
      nota: 'Esperando o profissional responder.',
      vezDoCliente: false,
    });
  });

  it('contraproposta: o valor novo, o que o cliente ofereceu e a vez dele', () => {
    const c = cartaoDoEncaixe(pedido({ status: 'COUNTERED', current_extra: 15 }), 10);
    expect(c.rotulo).toBe('Contraproposta');
    expect(c.valor).toBe('R$ 15,00 a mais (você ofereceu R$ 10,00)');
    expect(c.vezDoCliente).toBe(true);
    expect(cartaoDoEncaixe(pedido({ status: 'COUNTERED', current_extra: 15 })).valor).toBe('R$ 15,00 a mais');
  });

  it('o horário: "hoje, 16:00"', () => {
    expect(horarioDoEncaixe(new Date(2026, 10, 8, 16, 5).toISOString())).toBe('hoje, 16:05');
    expect(horarioDoEncaixe('x')).toBe('hoje');
  });
});
