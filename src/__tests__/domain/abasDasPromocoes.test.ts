import { abaInicial, textoDaAbaVazia, PASSADAS_POR_PAGINA } from '@domain/abasDasPromocoes';

// campanhas-abas-no-topo (CLI-20, André 14/11): a aba que abre e o texto da aba vazia.
describe('abasDasPromocoes', () => {
  it('abre em Ativas; sem ativa e com alguma no ar, em Disponíveis', () => {
    expect(abaInicial(1, 3)).toBe('ativas');
    expect(abaInicial(0, 2)).toBe('disponiveis');
    expect(abaInicial(0, 0)).toBe('ativas');
  });

  it('cada aba vazia tem a sua frase', () => {
    expect(textoDaAbaVazia('ativas')).toMatch(/Disponíveis/);
    expect(textoDaAbaVazia('disponiveis')).toBe('Nenhuma promoção disponível agora.');
    expect(textoDaAbaVazia('passadas')).toBe('Nenhuma promoção passada.');
  });

  it('20 por página, como o Partner', () => {
    expect(PASSADAS_POR_PAGINA).toBe(20);
  });
});
