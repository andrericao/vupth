import { Alert } from 'react-native';
import { act, fireEvent } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { renderWithProviders } from '../utils/renderWithProviders';
import { EditAddress } from '@screens/EditAddress';
import { EditCpf } from '@screens/EditCpf';
import { EditEmail } from '@screens/EditEmail';
import { EditPassword } from '@screens/EditPassword';
import { EditProfile } from '@screens/EditProfile';
import { addressService } from '@services/addressService';
import { useAuthStore } from '@stores/authStore';

// Formulario abandonado (Andre, 09/09): a tela fica MONTADA quando se vai a outra; o que foi digitado e nao salvo nao
// pode continuar nela. Aqui a tela perde o foco de verdade e volta; a varredura do `limparAoSair.test.ts` so ve se uma
// tela nova chama o hook.

const mockAoSair: (() => void)[] = [];

jest.mock('expo-secure-store');
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true, addListener: () => () => {} }),
  useRoute: () => ({ params: {} }),
  // Como o do React Navigation: roda ao ganhar o foco e guarda a limpeza para quando a tela o perde.
  useFocusEffect: (efeito: () => void | (() => void)) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { useEffect } = require('react');
    useEffect(() => {
      const limpar = efeito();
      if (limpar) mockAoSair.push(limpar);
    }, [efeito]);
  },
}));
jest.mock('@services/addressService', () => ({ addressService: { list: jest.fn() } }));
jest.mock('@hooks/useDeviceLocation', () => ({
  useDeviceLocation: () => ({ captureDeviceAddress: jest.fn(), requestDeviceLocation: jest.fn() }),
}));
jest.setTimeout(60000);

const USUARIO = {
  id: 'u1',
  email: 'ana@teste.com',
  first_name: 'Ana',
  last_name: 'Lima',
  phone: '11999998888',
  birth_date: '1990-03-05',
  gender: 'FEMALE',
};

const perderOFoco = () => act(async () => mockAoSair.forEach((limpar) => limpar()));

type Tela = ReturnType<typeof renderWithProviders>;
const valor = (tela: Tela, placeholder: string) => tela.getByPlaceholderText(placeholder).props.value;

beforeEach(() => {
  mockAoSair.length = 0;
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  (addressService.list as jest.Mock).mockResolvedValue({ data: [] });
  useAuthStore.setState({ accessToken: 'tk', user: USUARIO as never });
});

/** Digita em cada campo, confere que ficou, sai da tela e confere o que sobrou. */
async function abandonar(ui: ReactElement, digitado: Record<string, string>, depois: Record<string, string>) {
  const tela = renderWithProviders(ui);
  Object.entries(digitado).forEach(([campo, texto]) => fireEvent.changeText(tela.getByPlaceholderText(campo), texto));
  Object.entries(digitado).forEach(([campo, texto]) => expect(valor(tela, campo)).toBe(texto));
  await perderOFoco();
  Object.entries(depois).forEach(([campo, texto]) => expect(valor(tela, campo)).toBe(texto));
  return tela;
}

describe('sair da tela sem salvar', () => {
  it('Alterar senha: as três senhas somem', async () => {
    await abandonar(
      <EditPassword />,
      { 'Senha atual': 'Antiga@123', 'Nova senha': 'Nova@1234', 'Confirmar nova senha': 'Nova@1234' },
      { 'Senha atual': '', 'Nova senha': '', 'Confirmar nova senha': '' },
    );
  });

  it('Alterar e-mail: volta ao e-mail da conta, e não a vazio', async () => {
    await abandonar(<EditEmail />, { 'novo@email.com': 'outra@teste.com' }, { 'novo@email.com': 'ana@teste.com' });
  });

  it('Dados pessoais: volta aos dados da conta', async () => {
    await abandonar(
      <EditProfile />,
      { Nome: 'Bia', Sobrenome: 'Reis', '11999998888': '11888887777', 'dd/mm/aaaa': '25/12/1991' },
      { Nome: 'Ana', Sobrenome: 'Lima', '11999998888': '11999998888', 'dd/mm/aaaa': '05/03/1990' },
    );
  });

  it('CPF: o número e o erro somem', async () => {
    const tela = renderWithProviders(<EditCpf />);
    fireEvent.changeText(tela.getByTestId('campo-cpf'), '11111111111');
    await act(async () => {
      fireEvent.press(tela.getByTestId('salvar-cpf'));
    });
    expect(tela.getByTestId('erro-cpf')).toBeTruthy();
    await perderOFoco();
    expect(tela.getByTestId('campo-cpf').props.value).toBe('');
    expect(tela.queryByTestId('erro-cpf')).toBeNull();
  });

  it('Endereço: volta para a lista, e o próximo endereço novo começa vazio', async () => {
    const tela = renderWithProviders(<EditAddress />);
    fireEvent.press(await tela.findByText('Adicionar endereço'));
    fireEvent.changeText(tela.getByPlaceholderText('Rua das Flores'), 'Rua de Teste');
    expect(valor(tela, 'Rua das Flores')).toBe('Rua de Teste');
    await perderOFoco();
    expect(tela.queryByPlaceholderText('Rua das Flores')).toBeNull();
    fireEvent.press(await tela.findByText('Adicionar endereço'));
    expect(valor(tela, 'Rua das Flores')).toBe('');
  });
});
