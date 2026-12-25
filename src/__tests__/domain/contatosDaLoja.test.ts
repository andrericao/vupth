import { arrobaDoInstagram, contatosDaLoja } from '@domain/establishment/contatos';

// contatos-na-loja (DEC-405): telefone e Instagram da loja, só quando preenchidos.
describe('contatosDaLoja', () => {
  it('preenchidos: o telefone como a loja escreveu e o Instagram com @', () => {
    expect(contatosDaLoja({ phone: ' (11) 98888-7777 ', instagram: 'barbeariamodelo' })).toEqual({
      telefone: '(11) 98888-7777',
      instagram: '@barbeariamodelo',
    });
  });

  it('vazios, nulos ou ausentes: nada aparece', () => {
    expect(contatosDaLoja({ phone: '  ', instagram: '@' })).toEqual({ telefone: null, instagram: null });
    expect(contatosDaLoja({ phone: null, instagram: null })).toEqual({ telefone: null, instagram: null });
    expect(contatosDaLoja({})).toEqual({ telefone: null, instagram: null });
  });
});

describe('arrobaDoInstagram', () => {
  it.each([
    ['@loja', '@loja'],
    ['@@loja', '@loja'],
    ['loja', '@loja'],
    ['https://www.instagram.com/loja/', '@loja'],
    ['instagram.com/loja?igsh=abc', '@loja'],
  ])('%s vira %s', (bruto, esperado) => {
    expect(arrobaDoInstagram(bruto)).toBe(esperado);
  });
});
