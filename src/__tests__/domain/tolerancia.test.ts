import { OPCOES_DE_TOLERANCIA_MIN, TOLERANCIA_PADRAO_MIN, rotuloDaTolerancia } from '@domain/schedule/tolerancia';

// tolerancia-do-agendamento (DEC-313).
describe('tolerância do agendamento', () => {
  it('30 min por padrão, entre as opções', () => {
    expect(TOLERANCIA_PADRAO_MIN).toBe(30);
    expect(OPCOES_DE_TOLERANCIA_MIN).toContain(TOLERANCIA_PADRAO_MIN);
    expect(OPCOES_DE_TOLERANCIA_MIN.every((m) => m >= 0 && m <= 180)).toBe(true);
  });

  it('o rótulo em minutos ou horas', () => {
    expect(rotuloDaTolerancia(15)).toBe('15 min depois');
    expect(rotuloDaTolerancia(30)).toBe('30 min depois');
    expect(rotuloDaTolerancia(60)).toBe('1 h depois');
    expect(rotuloDaTolerancia(90)).toBe('90 min depois');
  });
});
