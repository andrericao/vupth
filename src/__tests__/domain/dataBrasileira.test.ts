import { brParaIsoNascimento, dataHoraBr, isoParaBr } from '@domain/data/dataBrasileira';

// data-no-formato-brasileiro (28/11): dd/mm/aaaa na tela, AAAA-MM-DD na API, sem trocar dia e mês.
const HOJE = new Date(2026, 10, 28); // 28/11/2026, hora local

describe('data brasileira', () => {
  it('ISO → tela sem trocar dia e mês', () => {
    expect(isoParaBr('1990-03-05')).toBe('05/03/1990');
    expect(isoParaBr('1990-12-25')).toBe('25/12/1990');
    expect(isoParaBr('1990-12-25T00:00:00Z')).toBe('25/12/1990'); // o fuso não muda o dia
    expect(isoParaBr(null)).toBe('');
    expect(isoParaBr(undefined)).toBe('');
    expect(isoParaBr('25/12/1990')).toBe('');
  });

  it('tela → ISO, e ida e volta dão a mesma data', () => {
    for (const br of ['05/03/1990', '25/12/1990', '29/02/2000', '28/11/2026']) {
      const iso = brParaIsoNascimento(br, HOJE);
      expect(iso).not.toBeNull();
      expect(isoParaBr(iso)).toBe(br);
    }
    expect(brParaIsoNascimento('05/03/1990', HOJE)).toBe('1990-03-05');
    expect(brParaIsoNascimento(' 25/12/1990 ', HOJE)).toBe('1990-12-25');
  });

  it('recusa data incompleta, inexistente, muito antiga ou futura', () => {
    for (const br of ['', '05/03', '5/3/1990', '31/02/1990', '29/02/2001', '29/02/1900', '00/01/1990', '10/13/1990', '12/31/1990', '01/01/1899', '29/11/2026']) {
      expect(brParaIsoNascimento(br, HOJE)).toBeNull();
    }
  });

  it('sem "hoje", usa o relógio do aparelho', () => {
    expect(brParaIsoNascimento('01/01/2000')).toBe('2000-01-01');
  });

  it('data e hora no formato brasileiro, qualquer que seja o idioma do celular', () => {
    expect(dataHoraBr(new Date(2026, 2, 5, 14, 7))).toBe('05/03/2026 14:07');
  });
});
