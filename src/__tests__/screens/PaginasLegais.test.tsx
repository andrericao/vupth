import { fireEvent } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { PRIVACIDADE, Privacy, TERMOS, Terms, VERSAO_DO_TEXTO } from '@screens/Terms';
import { ExcluirConta } from '@screens/ExcluirConta';
import { VERSAO_DOS_TERMOS } from '@domain/termos/leituraDosTermos';

// paginas-legais (Evolucao, Degrau 1, 08/10): /privacidade, /termos e
// /excluir-conta na web — as URLs que a Play Store pede.

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack, canGoBack: () => true }),
  useRoute: () => ({ params: undefined }),
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));

describe('páginas legais', () => {
  beforeEach(() => mockNavigate.mockClear());

  // termos-telas-no-app (CLI-2, DEC-205, André 14/11): as telas do app ficam, com o texto de suporte.vupth.com.
  it('Termos abre nos Termos de Uso, só a parte do cliente (DEC-207)', () => {
    const { getByText, queryByText } = renderWithProviders(<Terms />);
    expect(getByText('1. Aceitação')).toBeTruthy();
    expect(getByText('Cliente (app Vupth)')).toBeTruthy();
    expect(queryByText('Profissional e dono')).toBeNull();
    expect(queryByText('6. Preços e recebimento')).toBeNull();
    expect(getByText(/multa de R\$ 3,00/)).toBeTruthy();
    // DEC-211: R$ 3,00 com 1 hora ou menos; R$ 5,00 com 30 minutos ou menos; e a multa por atraso.
    expect(getByText(/1 hora ou menos.*R\$ 5,00/s)).toBeTruthy();
    expect(queryByText('1. Quem somos')).toBeNull();
    expect(getByText(VERSAO_DO_TEXTO)).toBeTruthy();
    expect(queryByText(/Rascunho de 8 de outubro/)).toBeNull();
    // termos-texto-novo (Suporte #13, DEC-351, 13/12): o pagamento pelo Asaas, com o preço total e a multa na mesma cobrança.
    expect(getByText('6. Pagamento')).toBeTruthy();
    expect(getByText(/pelo gateway Asaas, que divide o valor entre o profissional e o Vupth/)).toBeTruthy();
  });

  it('/privacidade abre já na Privacidade, com quem responde, o contato e a retenção', () => {
    const { getByText, getAllByText, queryByText } = renderWithProviders(<Privacy />);
    expect(getByText('1. Quem somos')).toBeTruthy();
    expect(getByText('4. Por quanto tempo guardamos')).toBeTruthy();
    expect(getByText(/apagamos os seus dados pessoais em até 30 dias, exceto/)).toBeTruthy();
    // DEC-215/217: guarda por categoria (7 anos, provisório até o advogado); o atendimento fica sem identificar quem saiu.
    expect(getByText(/7 anos da coleta/)).toBeTruthy();
    expect(getByText(/Prazos provisórios, até a revisão de um advogado/)).toBeTruthy();
    // DEC-219 (Suporte c705b5b): os dados pessoais viram um texto aleatório, parecido com um código, e a foto é apagada.
    expect(getByText(/trocados por um texto aleatório, parecido com um código/)).toBeTruthy();
    expect(getByText(/A foto é apagada/)).toBeTruthy();
    // DEC-221 (Suporte af18ca6): os pedidos por e-mail são respondidos em até 15 dias.
    expect(getByText(/respondemos em até 15 dias/)).toBeTruthy();
    // Suporte #13 (DEC-351): o Asaas entra em “Com quem compartilhamos”, quando o pagamento pelo app estiver ligado.
    expect(getByText(/o gateway de pagamento Asaas, que processa o pagamento/)).toBeTruthy();
    // DEC-352 (André, 12/12): o responsável é a pessoa física, só pelo nome (sem CPF); sai a empresa Os Paulo's.
    expect(getByText(/André Henrique de Oliveira Paulo, pessoa física/)).toBeTruthy();
    expect(queryByText(/Os Paulo's/)).toBeNull();
    expect(getAllByText(/contato@vupth.com/).length).toBeGreaterThan(0);
    expect(getByText('7. O que o estabelecimento vê')).toBeTruthy();
    expect(queryByText('10. O que coletamos')).toBeNull();
  });

  it('a aba troca para os Termos', () => {
    const { getByTestId, getByText } = renderWithProviders(<Privacy />);
    fireEvent.press(getByTestId('tab-uso'));
    expect(getByText('1. Aceitação')).toBeTruthy();
  });

  it('o texto é o mesmo do site do Suporte: nada de e-mail pessoal nem prazo antigo', () => {
    const tudo = JSON.stringify([TERMOS, PRIVACIDADE]);
    expect(tudo).not.toMatch(/gmail/);
    expect(tudo).not.toMatch(/35 dias/);
    expect(tudo).not.toMatch(/não são apagados|Depois de 5 anos/);
  });

  // privacidade-do-posthog (DEC-493 e 495): o mesmo texto do Suporte (PR #24 de la).
  it('a Privacidade diz o que a medição de uso leva, para onde, por quanto tempo e como desligar', () => {
    const tudo = JSON.stringify(PRIVACIDADE);
    expect(tudo).toContain('PostHog, com servidor nos Estados Unidos');
    expect(tudo).toContain('esses dados são transferidos para outro país. (Ponto provisório, até a revisão de um advogado.)');
    expect(tudo).toContain('O envio leva também o endereço IP do aparelho');
    expect(tudo).toContain('Medição de uso: 12 meses.');
    expect(tudo).toContain('desligar a medição de uso quando quiser, no app (Perfil, Medição de uso);');
    expect(tudo).not.toContain('União Europeia');
  });

  // Em 13/12 a data do app diferente da exigida travou os dois apps: a do texto e a enviada mudam juntas.
  it('a data do texto é a mesma que o "Concordar" manda ao servidor', () => {
    const [ano, mes, dia] = VERSAO_DOS_TERMOS.split('-').map(Number);
    const meses = 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ');
    expect(VERSAO_DO_TEXTO).toContain(`Versão de ${dia} de ${meses[mes - 1]} de ${ano} `);
  });

  it('/excluir-conta diz como excluir nos dois apps e na web, e o que é apagado', () => {
    const { getByText, getAllByText, queryByText } = renderWithProviders(<ExcluirConta />);
    expect(getByText('No app do cliente')).toBeTruthy();
    expect(getByText('No app do profissional (VUPTH Parceiros)')).toBeTruthy();
    expect(getByText('Pela web, sem o app')).toBeTruthy();
    expect(getByText('Esqueceu a senha')).toBeTruthy();
    expect(getByText('O que é apagado')).toBeTruthy();
    // Guia de texto 4.7: o caminho escrito usa o nome do link do Perfil (no app e na web).
    expect(getAllByText(/Perfil → Dados cadastrais → Excluir conta/)).toHaveLength(1);
    expect(getByText(/mandamos um link e, nele, você confirma com a senha/)).toBeTruthy();
    expect(getByText(/Conta → Excluir,/)).toBeTruthy();
    expect(queryByText(/Deletar/)).toBeNull();
  });

  it('"Ir para o Perfil" volta ao Perfil (Entrar ou Excluir conta)', () => {
    const { getByTestId } = renderWithProviders(<ExcluirConta />);
    fireEvent.press(getByTestId('ir-para-o-perfil'));
    expect(mockNavigate).toHaveBeenCalledWith('settings', undefined, { pop: true });
  });
});
