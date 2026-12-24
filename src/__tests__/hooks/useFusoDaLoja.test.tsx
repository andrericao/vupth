import { Text } from 'react-native';
import { waitFor } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { useFusoDaLoja } from '@hooks/useFusoDaLoja';
import { establishmentService } from '@services/establishmentService';

jest.mock('@services/establishmentService', () => ({ establishmentService: { getById: jest.fn() } }));
const buscar = establishmentService.getById as jest.Mock;

function Tela({ id }: { id?: string | null }) {
  return <Text testID="fuso">{String(useFusoDaLoja(id))}</Text>;
}

describe('useFusoDaLoja (DEC-519)', () => {
  beforeEach(() => buscar.mockReset());

  it('traz o time_zone da loja', async () => {
    buscar.mockResolvedValue({ data: { id: 'e1', time_zone: 'America/Manaus' } });
    const { getByTestId } = renderWithProviders(<Tela id="e1" />);
    await waitFor(() => expect(getByTestId('fuso')).toHaveTextContent('America/Manaus'));
    expect(buscar).toHaveBeenCalledWith('e1');
  });

  it('sem a loja, não busca; Backend anterior, undefined', async () => {
    const { getByTestId, rerender } = renderWithProviders(<Tela id={null} />);
    expect(buscar).not.toHaveBeenCalled();
    buscar.mockResolvedValue({ data: { id: 'e2' } });
    rerender(<Tela id="e2" />);
    await waitFor(() => expect(buscar).toHaveBeenCalledTimes(1));
    expect(getByTestId('fuso')).toHaveTextContent('undefined');
  });
});
