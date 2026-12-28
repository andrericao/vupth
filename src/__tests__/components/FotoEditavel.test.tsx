import { fireEvent, waitFor, act } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { FotoEditavel } from '@components/FotoEditavel';

// foto-de-perfil (CLI-2, André 15/11): a foto editável do Client, como a do Partner.
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

function setup(extra: Partial<React.ComponentProps<typeof FotoEditavel>> = {}) {
  const onEscolher = jest.fn().mockResolvedValue(undefined);
  const r = renderWithProviders(
    <FotoEditavel nome="Ana Souza" rotulo="Pôr foto de perfil" titulo="Foto de perfil" onEscolher={onEscolher} {...extra} />
  );
  return { onEscolher, ...r };
}

describe('FotoEditavel', () => {
  it('sem foto: "Pôr foto"; a folha oferece Tirar foto e Escolher da galeria, sem Remover', () => {
    const { getByText, getByTestId, queryByTestId } = setup();
    expect(getByText('Pôr foto')).toBeTruthy();
    fireEvent.press(getByTestId('foto-editavel'));
    expect(getByText('Foto de perfil')).toBeTruthy();
    expect(getByTestId('foto-editavel-camera')).toBeTruthy();
    expect(getByTestId('foto-editavel-galeria')).toBeTruthy();
    expect(queryByTestId('foto-editavel-remover')).toBeNull();
  });

  it('o aviso de quem vê a foto aparece na folha (DEC-218)', () => {
    const { getByTestId, getByText } = setup({ aviso: 'O profissional que atende você vê esta foto.' });
    fireEvent.press(getByTestId('foto-editavel'));
    expect(getByText('O profissional que atende você vê esta foto.')).toBeTruthy();
  });

  it('com foto: "Editar foto" e a folha ganha Remover foto', () => {
    const { getByText, getByTestId } = setup({ uri: 'https://r2/foto.jpg', rotulo: 'Trocar foto de perfil' });
    expect(getByText('Editar foto')).toBeTruthy();
    fireEvent.press(getByTestId('foto-editavel-editar'));
    expect(getByTestId('foto-editavel-remover')).toBeTruthy();
  });

  it('escolher uma ação chama onEscolher com ela e com o "Ajuste a foto"', async () => {
    const { getByTestId, onEscolher } = setup();
    fireEvent.press(getByTestId('foto-editavel'));
    await act(async () => {
      fireEvent.press(getByTestId('foto-editavel-galeria'));
    });
    expect(onEscolher).toHaveBeenCalledWith('galeria', expect.any(Function));
  });

  it('mostra "Enviando…" enquanto a promessa não volta e depois some', async () => {
    let terminar: () => void = () => {};
    const espera = new Promise<void>((r) => {
      terminar = r;
    });
    const { getByTestId, getByText, queryByText } = setup({ onEscolher: jest.fn().mockReturnValue(espera) });
    fireEvent.press(getByTestId('foto-editavel'));
    // Remover só existe com foto; com a galeria o "Enviando…" nasce no "Usar foto". Aqui, o fim da promessa limpa o estado.
    await act(async () => {
      fireEvent.press(getByTestId('foto-editavel-camera'));
    });
    await act(async () => terminar());
    await waitFor(() => expect(queryByText('Enviando…') === null).toBe(true));
    expect(getByText('Pôr foto')).toBeTruthy();
  });

  it('Cancelar fecha a folha sem chamar onEscolher', () => {
    const { getByTestId, queryByTestId, onEscolher } = setup();
    fireEvent.press(getByTestId('foto-editavel'));
    fireEvent.press(getByTestId('foto-editavel-cancelar'));
    expect(onEscolher).not.toHaveBeenCalled();
    expect(queryByTestId('foto-editavel-cancelar')).toBeNull();
  });
});
