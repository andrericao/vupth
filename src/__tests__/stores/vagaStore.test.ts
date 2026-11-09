import { useVagaStore } from '@stores/vagaStore';

// vagas-e-monitoramento (CLI-1, DEC-191): o convite na tela e o "vaga preenchida".
const vaga = { id: 'v1', professionalId: 'p1', establishmentId: 'e1', startsAt: 'x', endsAt: 'x', freeMinutes: 30, status: 'OPEN', mine: false };

describe('vagaStore', () => {
  beforeEach(() => useVagaStore.getState().fechar());

  it('abrir, preencher a mesma vaga e fechar', () => {
    useVagaStore.getState().abrir(vaga);
    useVagaStore.getState().preencher('outra');
    expect(useVagaStore.getState().preenchida).toBe(false);
    useVagaStore.getState().preencher('v1');
    expect(useVagaStore.getState().preenchida).toBe(true);
    useVagaStore.getState().fechar();
    expect(useVagaStore.getState().vaga).toBeNull();
  });

  it('sem vaga na tela, o preenchida não faz nada; sem id, vale para a da tela', () => {
    useVagaStore.getState().preencher(null);
    expect(useVagaStore.getState().preenchida).toBe(false);
    useVagaStore.getState().abrir(vaga);
    useVagaStore.getState().preencher(null);
    expect(useVagaStore.getState().preenchida).toBe(true);
  });
});
