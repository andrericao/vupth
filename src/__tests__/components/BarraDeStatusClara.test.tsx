import { render } from '@testing-library/react-native';

import { BarraDeStatusClara, useBarraDeStatusClaraNaTela } from '@components/BarraDeStatusClara';

// status-bar-visivel (CLI-6): sobre o topo forest (Perfil com conta, abertura e o Ajuste a foto), a
// hora, a bateria e as notificacoes ficam claras; ao sair da tela, volta o padrao do tema.
const mockSetStyle = jest.fn();
let mockFoco: (() => void | (() => void)) | null = null;

jest.mock('expo-status-bar', () => ({
  StatusBar: (props: { style: string }) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Text } = require('react-native');
    return <Text testID="barra">{props.style}</Text>;
  },
  setStatusBarStyle: (...a: unknown[]) => mockSetStyle(...a),
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (cb: () => void | (() => void)) => {
    mockFoco = cb;
  },
}));
let mockEscuro = false;
jest.mock('@components/TemaDoApp', () => ({
  useBarraDeStatus: () => ({ style: mockEscuro ? 'light' : 'dark', fundo: '#fff' }),
}));

function Tela({ ligada }: { ligada?: boolean }) {
  useBarraDeStatusClaraNaTela(ligada);
  return null;
}

beforeEach(() => {
  mockSetStyle.mockClear();
  mockFoco = null;
  mockEscuro = false;
});

describe('BarraDeStatusClara', () => {
  it('fora da navegação, pede ícones claros enquanto montada', () => {
    const { getByTestId } = render(<BarraDeStatusClara />);
    expect(getByTestId('barra').props.children).toBe('light');
  });
});

describe('useBarraDeStatusClaraNaTela', () => {
  it('no foco, ícones claros; ao perder o foco, volta o padrão do tema claro (escuros)', () => {
    render(<Tela />);
    const sair = mockFoco!();
    expect(mockSetStyle).toHaveBeenLastCalledWith('light', true);
    (sair as () => void)();
    expect(mockSetStyle).toHaveBeenLastCalledWith('dark', true);
  });

  it('no tema escuro, ao perder o foco volta ao padrão dele (claros)', () => {
    mockEscuro = true;
    render(<Tela />);
    const sair = mockFoco!() as () => void;
    sair();
    expect(mockSetStyle).toHaveBeenLastCalledWith('light', true);
  });

  it('desligada (Perfil de visitante, topo claro), não mexe na barra', () => {
    render(<Tela ligada={false} />);
    expect(mockFoco!()).toBeUndefined();
    expect(mockSetStyle).not.toHaveBeenCalled();
  });
});
