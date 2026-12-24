import { Text } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react-native';

import { useFusoDaLoja } from '@hooks/useFusoDaLoja';
import { establishmentService } from '@services/establishmentService';

jest.mock('@services/establishmentService', () => ({ establishmentService: { getById: jest.fn() } }));
const buscar = establishmentService.getById as jest.Mock;

function Tela({ id }: { id?: string | null }) {
  return <Text testID="fuso">{String(useFusoDaLoja(id))}</Text>;
}

const comCache = (id: string | null, cliente = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })) => (
  <QueryClientProvider client={cliente}>
    <Tela id={id} />
  </QueryClientProvider>
);

describe('useFusoDaLoja (DEC-519)', () => {
  beforeEach(() => buscar.mockReset());

  it('traz o time_zone da loja', async () => {
    buscar.mockResolvedValue({ data: { id: 'e1', time_zone: 'America/Manaus' } });
    const { getByTestId } = render(comCache('e1'));
    await waitFor(() => expect(getByTestId('fuso')).toHaveTextContent('America/Manaus'));
    expect(buscar).toHaveBeenCalledWith('e1');
  });

  it('sem a loja, não busca; Backend anterior, undefined', async () => {
    const { getByTestId, rerender } = render(comCache(null));
    expect(buscar).not.toHaveBeenCalled();
    buscar.mockResolvedValue({ data: { id: 'e2' } });
    rerender(comCache('e2'));
    await waitFor(() => expect(buscar).toHaveBeenCalledTimes(1));
    expect(getByTestId('fuso')).toHaveTextContent('undefined');
  });
});
