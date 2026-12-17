import { readFileSync } from 'fs';
import { join } from 'path';
import { fireEvent, render } from '@testing-library/react-native';

import { LimparBusca } from '@components/LimparBusca';

// limpar-a-busca (DEC-369): a busca de estabelecimento da tela inicial ganha um X que limpa o texto.
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

describe('LimparBusca', () => {
  it('sem texto, o X não aparece', () => {
    const { queryByTestId } = render(<LimparBusca texto="" aoLimpar={jest.fn()} />);
    expect(queryByTestId('limpar-busca')).toBeNull();
  });

  it('com texto, o X aparece e limpa num toque', () => {
    const aoLimpar = jest.fn();
    const { getByLabelText } = render(<LimparBusca texto="barba" aoLimpar={aoLimpar} />);
    fireEvent.press(getByLabelText('Limpar a busca'));
    expect(aoLimpar).toHaveBeenCalledTimes(1);
  });

  it('a Home usa o X na busca, e o toque vale com o teclado aberto', () => {
    const home = readFileSync(join(__dirname, '../../screens/Home.tsx'), 'utf8');
    expect(home).toContain('<LimparBusca texto={search} aoLimpar={() => setSearch("")} />');
    expect(home).toContain('keyboardShouldPersistTaps="handled"');
  });
});
