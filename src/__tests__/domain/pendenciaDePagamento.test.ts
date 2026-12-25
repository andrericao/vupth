import {
  mensagemDaContestacao,
  podeContestarNaoRecebi,
  avisoDaPendencia,
  pendenciasDoErro,
  podeAvisarQuePagou,
  precisaConfirmarRecebi,
  chavePixLegivel,
  pixDoPagamento,
  reais,
  textoDoStatus,
} from '@domain/pagamento/pendencia';

// pendencia-de-pagamento (CLI-30).

describe('pendência de pagamento — domínio', () => {
  it('reais aceita número, texto (BigDecimal) e falta', () => {
    expect(reais(45)).toBe('R$ 45,00');
    expect(reais('12.5')).toBe('R$ 12,50');
    expect(reais(null)).toBe('R$ 0,00');
    expect(reais('x')).toBe('R$ 0,00');
  });

  it('o status em uma linha', () => {
    expect(textoDoStatus('PAID')).toBe('Pago');
    expect(textoDoStatus('AWAITING_CONFIRMATION')).toBe('Aguardando o profissional confirmar');
    expect(textoDoStatus('PENDING')).toBe('Pagamento pendente');
    expect(textoDoStatus(null)).toBe('Pagamento pendente');
  });

  it('"Já paguei" só do pendente', () => {
    expect(podeAvisarQuePagou('PENDING')).toBe(true);
    expect(podeAvisarQuePagou('AWAITING_CONFIRMATION')).toBe(false);
    expect(podeAvisarQuePagou(undefined)).toBe(false);
  });

  it('o 409 PAYMENT_PENDING traz os itens; outro erro não é pendência', () => {
    const itens = [{ attendance_id: 'a1', status: 'PENDING', amount: 45 }];
    expect(pendenciasDoErro({ response: { status: 409, data: { code: 'PAYMENT_PENDING', items: itens } } })).toEqual(itens);
    expect(pendenciasDoErro({ response: { status: 409, data: { code: 'PAYMENT_PENDING' } } })).toEqual([]);
    expect(pendenciasDoErro({ response: { status: 409, data: { code: 'OUTRO' } } })).toBeNull();
    expect(pendenciasDoErro(null)).toBeNull();
  });

  it('o aviso soma o que falta e diz com quem, quando é um só', () => {
    expect(avisoDaPendencia([{ attendance_id: 'a1', status: 'PENDING', amount: '45', professional_name: 'Carlos' }])).toEqual({
      titulo: 'Pagamento pendente',
      mensagem: 'R$ 45,00 com Carlos.',
    });
    expect(
      avisoDaPendencia([
        { attendance_id: 'a1', status: 'PENDING', amount: 10 },
        { attendance_id: 'a2', status: 'AWAITING_CONFIRMATION', amount: 'x', professional_name: 'Ana' },
      ]).mensagem,
    ).toBe('R$ 10,00.');
    expect(avisoDaPendencia([]).mensagem).toBe('Há um pagamento pendente. Pague para marcar de novo.');
  });
});

// pagamento-pelo-asaas (DEC-119): o Pix vem do gateway quando ele existe.
describe('pixDoPagamento', () => {
  it('sem gateway: o Pix do profissional, nada de teste', () => {
    expect(pixDoPagamento({ status: 'PENDING', amount: 10, pix_copy_paste: 'p' })).toEqual({
      codigo: 'p', qrImagem: null, viaAsaas: false, teste: false,
    });
  });

  it('com gateway: o do Asaas vence; sandbox é teste, real não', () => {
    const base = { status: 'PENDING' as const, amount: 10, pix_copy_paste: 'prof' };
    expect(pixDoPagamento({ ...base, gateway: { provider: 'ASAAS', mode: 'SANDBOX', pix_copy_paste: 'asaas', pix_qr_image: 'img' } })).toEqual({
      codigo: 'asaas', qrImagem: 'img', viaAsaas: true, teste: true,
    });
    // DEC-337: com gateway sem codigo, o do profissional NAO entra no lugar.
    expect(pixDoPagamento({ ...base, gateway: { provider: 'ASAAS', mode: 'REAL' } })).toMatchObject({ codigo: null, teste: false, viaAsaas: true });
  });

  it('sem pagamento: vazio', () => {
    expect(pixDoPagamento(null)).toEqual({ codigo: null, qrImagem: null, viaAsaas: false, teste: false });
  });
});

describe('chavePixLegivel (DEC-438)', () => {
  it('o telefone aparece com a máscara; as outras chaves, iguais; sem chave, nada', () => {
    expect(chavePixLegivel('+5511111111111', 'PHONE')).toBe('(11) 11111-1111');
    expect(chavePixLegivel('+551133334444', 'PHONE')).toBe('(11) 3333-4444');
    expect(chavePixLegivel('+1555', 'PHONE')).toBe('+1555');
    expect(chavePixLegivel('a@b.com', 'EMAIL')).toBe('a@b.com');
    expect(chavePixLegivel(null, 'PHONE')).toBeNull();
  });
});

describe('precisaConfirmarRecebi (F4)', () => {
  it('só o pago declarado pelo profissional espera o cliente', () => {
    expect(precisaConfirmarRecebi({ status: 'PAID', amount: 1, declared: true })).toBe(true);
    expect(precisaConfirmarRecebi({ status: 'PAID', amount: 1, declared: false })).toBe(false);
    expect(precisaConfirmarRecebi({ status: 'PENDING', amount: 1, declared: true })).toBe(false);
    expect(precisaConfirmarRecebi(null)).toBe(false);
  });
});

describe('contestar-nao-recebi (DEC-304)', () => {
  const pendente = { status: 'PENDING' as const, amount: 10 };
  it('só com o pagamento pendente, ainda sem contestação, depois da recusa ou do "Já paguei"', () => {
    expect(podeContestarNaoRecebi(pendente, true)).toBe(true);
    expect(podeContestarNaoRecebi({ ...pendente, claimed_at: '2026-12-09T10:00:00Z' }, false)).toBe(true);
    expect(podeContestarNaoRecebi(pendente, false)).toBe(false);
    expect(podeContestarNaoRecebi({ ...pendente, contested: true }, true)).toBe(false);
    expect(podeContestarNaoRecebi({ status: 'PAID', amount: 10 }, true)).toBe(false);
    expect(podeContestarNaoRecebi(null, true)).toBe(false);
  });

  it('as frases do erro', () => {
    expect(mensagemDaContestacao({ response: { data: { code: 'PAYMENT_RECEIPT_INVALID' } } })).toMatch(/10 MB/);
    expect(mensagemDaContestacao({ response: { data: { code: 'PAYMENT_INVALID_STATUS' } } })).toMatch(/não pode mais/);
    expect(mensagemDaContestacao(new Error('rede'))).toBe('Não foi possível enviar agora. Tente de novo.');
  });
});
