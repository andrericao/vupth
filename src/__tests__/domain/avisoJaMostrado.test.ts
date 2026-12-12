import { esquecerMostrados, jaMostrado, marcarMostrado } from '@domain/avisoJaMostrado';

beforeEach(esquecerMostrados);

describe('avisoJaMostrado (DEC-305)', () => {
  it('o mesmo data dentro de 2 minutos é repetido; depois, não', () => {
    const data = { type: 'CUT_ACCEPTED', attendanceId: 'a1' };
    marcarMostrado(data, 0);
    expect(jaMostrado({ attendanceId: 'a1', type: 'CUT_ACCEPTED' }, 60_000)).toBe(true);
    expect(jaMostrado(data, 120_000)).toBe(false);
  });

  it('o mesmo tipo de outro atendimento ou de outra vaga passa', () => {
    marcarMostrado({ type: 'VACANCY_OPEN', vacancyId: 'v1' }, 0);
    expect(jaMostrado({ type: 'VACANCY_OPEN', vacancyId: 'v2' }, 1)).toBe(false);
  });

  it('sem type, nunca repetido', () => {
    marcarMostrado({}, 0);
    marcarMostrado(null, 0);
    expect(jaMostrado({}, 1)).toBe(false);
    expect(jaMostrado('x', 1)).toBe(false);
  });

  it('o antigo sai da memória quando chega um novo', () => {
    marcarMostrado({ type: 'A' }, 0);
    marcarMostrado({ type: 'B' }, 200_000);
    expect(jaMostrado({ type: 'A' }, 200_001)).toBe(false);
    expect(jaMostrado({ type: 'B' }, 200_001)).toBe(true);
  });
});
