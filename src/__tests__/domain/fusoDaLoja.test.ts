import { horaDaLojaNoAparelho, instanteDaLoja, MINUTOS_DE_BRASILIA } from '@domain/establishment/fusoDaLoja';

// DEC-518: o horario da loja e o de Brasilia. Os casos com o celular em outro fuso estao em fusoManaus.
describe('instanteDaLoja', () => {
  it('09:00 da loja e 12:00 em UTC, em qualquer aparelho; vira o dia e o mes', () => {
    const dia = new Date(2026, 11, 31);
    expect(instanteDaLoja(dia, '09:00')).toBe(Date.parse('2026-12-31T12:00:00Z'));
    expect(instanteDaLoja(dia, '09:00:00')).toBe(Date.parse('2026-12-31T12:00:00Z'));
    expect(instanteDaLoja(dia, '02:00', 1)).toBe(Date.parse('2027-01-01T05:00:00Z'));
  });

  it('hora ausente ou estragada nao vira horario inventado', () => {
    for (const h of [null, undefined, '', 'xx', '9']) expect(instanteDaLoja(new Date(2026, 0, 1), h)).toBeNull();
    expect(horaDaLojaNoAparelho(new Date(2026, 0, 1), 'xx')).toBe('xx');
  });

  // Se o horario de verao voltar, o deslocamento fixo fica errado e isto avisa.
  it('Brasilia segue em -03:00 o ano todo, neste ano e no proximo', () => {
    const hora = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hour12: false });
    const ano = new Date().getUTCFullYear();
    for (let mes = 0; mes < 24; mes++) {
      expect(Number(hora.format(new Date(Date.UTC(ano, mes, 15, 12))))).toBe(12 + MINUTOS_DE_BRASILIA / 60);
    }
  });
});
