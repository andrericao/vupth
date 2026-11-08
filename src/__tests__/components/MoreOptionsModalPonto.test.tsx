import { renderWithProviders } from '../utils/renderWithProviders';
import { MoreOptionsModal } from '@components/MoreOptionsModal';

// bolinha-nos-pedidos-de-troca (André, 08/11): a linha com algo novo mostra o ponto de pendência.
jest.setTimeout(90000);

describe('MoreOptionsModal — o ponto da linha', () => {
  it('só a linha com ponto mostra a bolinha', () => {
    const { getByTestId, queryByTestId } = renderWithProviders(
      <MoreOptionsModal
        visible
        title="Opções"
        options={[
          { key: 'ver-trocas', title: 'Pedidos de troca', ponto: true, onPress: jest.fn() },
          { key: 'move-to-end', title: 'Ir para o final da fila', onPress: jest.fn() },
        ]}
        onClose={jest.fn()}
      />,
    );
    expect(getByTestId('more-option-ver-trocas-ponto')).toBeTruthy();
    expect(queryByTestId('more-option-move-to-end-ponto')).toBeNull();
  });
});
