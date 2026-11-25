import { ESCURO_LIBERADO } from '../../theme/liberacao';

// DEC-241 (25/11): o escuro esta liberado, sem depender de variavel de ambiente.
describe('liberacao do escuro', () => {
  it('o escuro esta liberado (DEC-241)', () => {
    expect(ESCURO_LIBERADO).toBe(true);
  });
});
