import { usePedidoDeCorteStore } from '@stores/pedidoDeCorteStore';
import { pedidoRespondido } from '@utils/pedidoRespondido';

jest.mock('expo-secure-store');
const mockMedir = jest.fn();
jest.mock('@services/medicao', () => ({ medir: (...a: unknown[]) => mockMedir(...a) }));

const guardar = (...ids: string[]) =>
  usePedidoDeCorteStore.setState({ pedidos: ids.map((id) => ({ id, professionalId: `p-${id}` })) as never });

beforeEach(() => jest.clearAllMocks());

// posthog-no-app (DEC-490): a resposta chega pelo aviso ao vivo e pela consulta, às vezes pelos dois.
describe('pedidoRespondido', () => {
  it('os dois caminhos ao mesmo tempo: conta uma vez e tira só a respondida', async () => {
    guardar('c1', 'c2');
    await Promise.all([pedidoRespondido('c1', 'aceita'), pedidoRespondido('c1', 'aceita')]);
    expect(mockMedir.mock.calls).toEqual([['recebeu_resposta', { resposta: 'aceita' }]]);
    expect(usePedidoDeCorteStore.getState().pedidos.map((p) => p.id)).toEqual(['c2']);
  });

  it('já cancelada pelo cliente, a resposta não conta', async () => {
    guardar('c2');
    await pedidoRespondido('c1', 'nao_aceita');
    expect(mockMedir).not.toHaveBeenCalled();
  });
});
