import { AVISO_CONSIGO_MESMO, ehOProprioProfissional, semOProprio } from '@domain/professional/proprio';

describe('sem-agendar-consigo-mesmo (André, 01/12)', () => {
  const eu = { id: 'u-1', email: 'Ana@Vupth.com' };

  it('mesmo id: é o próprio (o profissional usa o id da conta)', () => {
    expect(ehOProprioProfissional(eu, 'u-1')).toBe(true);
    expect(ehOProprioProfissional(eu, { id: 'u-1' })).toBe(true);
  });

  it('id diferente e mesmo e-mail (sem caixa nem espaço): é o próprio', () => {
    expect(ehOProprioProfissional(eu, { id: 'p-9', email: ' ana@vupth.com ' })).toBe(true);
  });

  it('outro profissional (até da mesma loja) não é o próprio', () => {
    expect(ehOProprioProfissional(eu, { id: 'p-2', email: 'beto@vupth.com' })).toBe(false);
    expect(ehOProprioProfissional(eu, { id: 'p-2' })).toBe(false);
  });

  it('visitante, usuário sem id/e-mail ou profissional ausente: nunca bloqueia', () => {
    expect(ehOProprioProfissional(null, 'u-1')).toBe(false);
    expect(ehOProprioProfissional(undefined, 'u-1')).toBe(false);
    expect(ehOProprioProfissional({}, { id: 'u-1', email: null })).toBe(false);
    expect(ehOProprioProfissional({ id: null, email: null }, { id: '', email: '' })).toBe(false);
    expect(ehOProprioProfissional(eu, null)).toBe(false);
  });

  it('semOProprio tira só o usuário da lista e mantém a ordem', () => {
    const lista = [{ id: 'p-2' }, { id: 'u-1' }, { id: 'p-3' }];
    expect(semOProprio(lista, eu).map((p) => p.id)).toEqual(['p-2', 'p-3']);
  });

  it('semOProprio sem usuário devolve a lista inteira', () => {
    const lista = [{ id: 'u-1' }];
    expect(semOProprio(lista, null)).toBe(lista);
  });

  it('o aviso diz que é você e pede outro profissional', () => {
    expect(AVISO_CONSIGO_MESMO.titulo).toMatch(/você/);
    expect(AVISO_CONSIGO_MESMO.mensagem).toMatch(/outro profissional/);
  });
});
