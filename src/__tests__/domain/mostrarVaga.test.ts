import { mostrarVaga } from '@utils/mostrarVaga';
import { useAuthStore } from '@stores/authStore';
import { useVagaStore } from '@stores/vagaStore';

// vagas-e-monitoramento (CLI-1, DEC-191): o VACANCY_OPEN busca as vagas oferecidas e abre o convite.
const mockMinhas = jest.fn();
const mockUma = jest.fn();
jest.mock('@services/vagaService', () => ({
  vagaService: { minhas: (...a: unknown[]) => mockMinhas(...a), uma: (...a: unknown[]) => mockUma(...a) },
}));
jest.mock('expo-secure-store');

const vaga = (id: string, h: number) => ({
  id,
  professionalId: 'p1',
  establishmentId: 'e1',
  startsAt: new Date(2026, 10, 8, h).toISOString(),
  endsAt: 'x',
  freeMinutes: 30,
  status: 'OPEN',
  mine: false,
});

beforeEach(() => {
  jest.clearAllMocks();
  useVagaStore.getState().fechar();
  useAuthStore.setState({ accessToken: 'tk' } as never);
});

describe('mostrarVaga', () => {
  it('abre a vaga do aviso; sem id, a primeira aberta', async () => {
    mockMinhas.mockResolvedValue({ data: [vaga('b', 15), vaga('a', 14)] });
    await mostrarVaga('b');
    expect(useVagaStore.getState().vaga?.id).toBe('b');
    useVagaStore.getState().fechar();
    await mostrarVaga(null);
    expect(useVagaStore.getState().vaga?.id).toBe('a');
    expect(mockMinhas).toHaveBeenCalledWith('tk');
  });

  it('sem login, sem vaga ou com erro: nada abre', async () => {
    useAuthStore.setState({ accessToken: null } as never);
    await mostrarVaga('a');
    expect(mockMinhas).not.toHaveBeenCalled();
    useAuthStore.setState({ accessToken: 'tk' } as never);
    mockMinhas.mockResolvedValue({ data: null });
    await mostrarVaga(null);
    mockMinhas.mockRejectedValue(new Error('x'));
    await mostrarVaga(null);
    expect(useVagaStore.getState().vaga).toBeNull();
  });

  // vaga-preenchida-limpa-bandeja: o toque numa notificação antiga abre "Vaga preenchida".
  it('vaga do aviso já preenchida: abre como preenchida; a minha ou sumida não abre', async () => {
    mockMinhas.mockResolvedValue({ data: [] });
    mockUma.mockResolvedValue({ data: { ...vaga('x', 14), status: 'FILLED' } });
    await mostrarVaga('x');
    expect(mockUma).toHaveBeenCalledWith('x', 'tk');
    expect(useVagaStore.getState().vaga?.id).toBe('x');
    expect(useVagaStore.getState().preenchida).toBe(true);
    useVagaStore.getState().fechar();
    mockUma.mockResolvedValue({ data: { ...vaga('x', 14), status: 'FILLED', mine: true } });
    await mostrarVaga('x');
    expect(useVagaStore.getState().vaga).toBeNull();
    mockUma.mockRejectedValue({ response: { status: 404 } });
    await mostrarVaga('x');
    expect(useVagaStore.getState().vaga).toBeNull();
  });
});
