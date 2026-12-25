import { fimDoAgindo, quantoFaltaAgir } from '@domain/queue/agindo';

const AGORA = 1_800_000_000_000;

describe('deixar-agindo: o tempo que falta (DEC-559)', () => {
  it('lê o fim que o servidor manda; sem ele, ou ilegível, não está agindo', () => {
    expect(fimDoAgindo(new Date(AGORA).toISOString())).toBe(AGORA);
    for (const v of [undefined, null, '', 'xx']) expect(fimDoAgindo(v)).toBeNull();
  });

  it.each([
    [45 * 60000, 'Faltam cerca de 45 min.'],
    [44 * 60000 + 1, 'Faltam cerca de 45 min.'],
    [30000, 'Falta cerca de 1 min.'],
    [80 * 60000, 'Faltam cerca de 1h 20min.'],
    [0, null],
    [-60000, null],
  ])('faltando %d ms: %s', (ms, texto) => {
    expect(quantoFaltaAgir(AGORA + ms, AGORA)).toBe(texto);
  });
});
