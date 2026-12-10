import { fireEvent, waitFor } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { ExcluirPorLink } from '@components/ExcluirPorLink';
import { authService } from '@services/authService';
import { AVISO_DO_LINK_ENVIADO, LINK_INVALIDO, emailValido, mensagemDaExclusaoPorLink } from '@domain/conta/exclusaoPorLink';

// excluir-pela-web (CLI-16): e-mail → link → senha, sem o app.

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@services/authService', () => ({
  authService: { pedirLinkDeExclusao: jest.fn(), conferirLinkDeExclusao: jest.fn(), confirmarExclusao: jest.fn() },
}));
const pedir = authService.pedirLinkDeExclusao as jest.Mock;
const conferir = authService.conferirLinkDeExclusao as jest.Mock;
const confirmar = authService.confirmarExclusao as jest.Mock;

beforeEach(() => jest.clearAllMocks());

describe('ExcluirPorLink', () => {
  it('sem token: e-mail inválido avisa; válido manda o link e diz que, se houver conta, ele chega', async () => {
    pedir.mockResolvedValue({});
    const tela = renderWithProviders(<ExcluirPorLink />);
    fireEvent.press(tela.getByTestId('exclusao-enviar-link'));
    expect(tela.getByText('Digite um e-mail válido.')).toBeTruthy();
    fireEvent.changeText(tela.getByTestId('exclusao-email'), ' ana@x.com ');
    fireEvent.press(tela.getByTestId('exclusao-enviar-link'));
    expect(await tela.findByText(AVISO_DO_LINK_ENVIADO)).toBeTruthy();
    expect(pedir).toHaveBeenCalledWith(' ana@x.com ');
  });

  it('falha ao mandar: pede para tentar de novo', async () => {
    pedir.mockRejectedValue(new Error('x'));
    const tela = renderWithProviders(<ExcluirPorLink />);
    fireEvent.changeText(tela.getByTestId('exclusao-email'), 'ana@x.com');
    fireEvent.press(tela.getByTestId('exclusao-enviar-link'));
    expect(await tela.findByText('Não foi possível enviar agora. Tente de novo.')).toBeTruthy();
  });

  it('com token: mostra a conta, pede a senha e exclui', async () => {
    conferir.mockResolvedValue({ data: { email: 'an***@x.com', expiresAt: '' } });
    confirmar.mockResolvedValue({});
    const tela = renderWithProviders(<ExcluirPorLink token="tk" />);
    expect(await tela.findByText('Conta: an***@x.com. Digite a senha para confirmar.')).toBeTruthy();
    fireEvent.changeText(tela.getByTestId('exclusao-senha'), 'Senha@1');
    fireEvent.press(tela.getByTestId('exclusao-confirmar'));
    expect(await tela.findByTestId('exclusao-concluida')).toBeTruthy();
    expect(confirmar).toHaveBeenCalledWith('tk', 'Senha@1');
  });

  it('senha errada avisa e deixa tentar; link vencido volta ao pedir outro', async () => {
    conferir.mockResolvedValue({ data: { email: 'an***@x.com', expiresAt: '' } });
    confirmar.mockRejectedValueOnce({ response: { status: 401 } }).mockRejectedValueOnce({ response: { status: 410 } });
    const tela = renderWithProviders(<ExcluirPorLink token="tk" />);
    await tela.findByText(/Conta: an/);
    fireEvent.changeText(tela.getByTestId('exclusao-senha'), 'errada');
    fireEvent.press(tela.getByTestId('exclusao-confirmar'));
    expect(await tela.findByText('Senha incorreta. Tente de novo.')).toBeTruthy();
    fireEvent.press(tela.getByTestId('exclusao-confirmar'));
    await waitFor(() => expect(tela.getByTestId('exclusao-link-ruim')).toBeTruthy());
    expect(tela.getByTestId('exclusao-enviar-link')).toBeTruthy();
  });

  it('link que não vale mais já na abertura: pede outro', async () => {
    conferir.mockRejectedValue({ response: { status: 410 } });
    const tela = renderWithProviders(<ExcluirPorLink token="velho" />);
    expect(await tela.findByText(LINK_INVALIDO)).toBeTruthy();
  });
});

describe('exclusaoPorLink', () => {
  it('as mensagens e o e-mail', () => {
    expect(mensagemDaExclusaoPorLink({ response: { status: 409, data: { message: 'Você está numa fila.' } } })).toBe('Você está numa fila.');
    expect(mensagemDaExclusaoPorLink(null)).toBe('Não foi possível excluir a conta. Tente de novo.');
    expect(emailValido('a@b.co')).toBe(true);
    expect(emailValido('a@b')).toBe(false);
  });
});
