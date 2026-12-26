import { FUSO_PADRAO, horaNaLoja, instanteDaLoja, MINUTOS_DO_FUSO } from '@domain/establishment/fusoDaLoja';

// fuso-da-loja (DEC-519). Os casos com o celular em cada fuso estao em fuso{SaoPaulo,Manaus,RioBranco,Noronha}.
describe('fusoDaLoja', () => {
  it('09:00 da loja vira o instante certo, em qualquer aparelho; vira o dia e o ano', () => {
    const dia = new Date(2026, 11, 31);
    expect(instanteDaLoja(dia, '09:00', FUSO_PADRAO)).toBe(Date.parse('2026-12-31T12:00:00Z'));
    expect(instanteDaLoja(dia, '09:00:00', 'America/Manaus')).toBe(Date.parse('2026-12-31T13:00:00Z'));
    expect(instanteDaLoja(dia, '02:00', 'America/Noronha', 1)).toBe(Date.parse('2027-01-01T04:00:00Z'));
  });

  it('hora ausente ou estragada nao vira horario inventado', () => {
    for (const h of [null, undefined, '', 'xx', '9']) expect(instanteDaLoja(new Date(2026, 0, 1), h, null)).toBeNull();
  });

  // Se o horario de verao voltar, a tabela fica errada e isto avisa.
  it.each(Object.keys(MINUTOS_DO_FUSO))('%s bate com o Intl o ano todo, neste ano e no proximo', (timeZone) => {
    const f = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const ano = new Date().getUTCFullYear();
    for (let mes = 0; mes < 24; mes++) {
      const ms = Date.UTC(ano, mes, 15, 12);
      expect(horaNaLoja(ms, timeZone)).toBe(f.format(new Date(ms)));
    }
  });
});
