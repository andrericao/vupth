import { fireEvent } from '@testing-library/react-native';

import { TEMAS, estilo, fundoDe, fundosDa, icones, montar } from '../utils/lerTema';
import { Login } from '@screens/Login';
import { SignUp } from '@screens/SignUp';
import { ForgotPassword } from '@screens/ForgotPassword';
import { TermosEPrivacidade } from '@screens/Terms';
import { PushPermission } from '@screens/PushPermission';
import { CompleteProfile } from '@screens/CompleteProfile';
import { coresDoTema } from '@domain/tema';
import { contraste } from '@domain/contrast';

// Telas de entrada no escuro. Antes: Login e Cadastro eram uma pagina BRANCA fixa (#FFFFFF) no meio do app
// escuro, e o titulo de "Esqueci a senha", o do Completar perfil e os icones eram `$forest`/#163300, que vale
// o mesmo nos dois temas: forest sobre o fundo escuro da 1,39:1 e o titulo quase some. Cada tela e renderizada
// nos dois temas e o teste le a cor RESOLVIDA, no mesmo molde do componentesNoEscuro.

let mockParams: Record<string, unknown> = {};

jest.mock('expo-secure-store');
jest.mock('lucide-react-native', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  return new Proxy({}, { get: (_alvo, nome) => (props: object) => React.createElement('Icone', { ...props, nome: String(nome) }) });
});
jest.mock('@theme/liberacao', () => ({ ESCURO_LIBERADO: true }));
jest.mock('expo-notifications', () => ({ getPermissionsAsync: jest.fn() }));
jest.mock('expo-device', () => ({ isDevice: true }));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: (efeito: () => void) => jest.requireActual('react').useEffect(efeito, []),
  useNavigation: () => ({ navigate: jest.fn(), reset: jest.fn(), replace: jest.fn(), goBack: jest.fn() }),
  useRoute: () => ({ params: mockParams }),
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('@stores/authStore', () => ({
  useAuthStore: (seletor: (s: unknown) => unknown) =>
    seletor({ login: jest.fn(), register: jest.fn(), accessToken: 'token-de-teste', updateUser: jest.fn() }),
}));

jest.setTimeout(90000); // render com GluestackUIProvider e pesado sob o jest

describe.each(TEMAS)('telas de entrada no tema %s', (tema) => {
  const c = coresDoTema(tema);
  beforeEach(() => {
    mockParams = {};
  });

  const textoSobre = (tela: ReturnType<typeof montar>, texto: string, cor: string, fundo: string) => {
    const no = tela.getAllByText(texto)[0];
    expect([texto, estilo(no).color]).toEqual([texto, cor]);
    expect([texto, contraste(cor, fundo) >= 4.5]).toEqual([texto, true]);
  };

  it('Login: a pagina e o background do tema (nao branco fixo) e o titulo e o link leem textPrimary', () => {
    const tela = montar(tema, <Login />);
    const fundos = fundosDa(tela.toJSON());
    expect(fundos).toContain(c.background);
    if (tema === 'escuro') expect(fundos).not.toContain('#FFFFFF');
    textoSobre(tela, 'OLÁ DE NOVO', c.textPrimary, c.background);
    textoSobre(tela, 'Criar conta', c.textPrimary, c.background);
    textoSobre(tela, 'Entre para acompanhar sua fila.', c.textSecondary, c.background);
  });

  it('Cadastro: a pagina e o background do tema; titulo, link e a confirmacao das senhas leem o tema', () => {
    const tela = montar(tema, <SignUp />);
    const fundos = fundosDa(tela.toJSON());
    expect(fundos).toContain(c.background);
    if (tema === 'escuro') expect(fundos).not.toContain('#FFFFFF');
    fireEvent.changeText(tela.getByPlaceholderText('Crie uma senha'), 'Senha@123');
    fireEvent.changeText(tela.getByPlaceholderText('Confirmar senha'), 'Senha@123');
    textoSobre(tela, 'CRIAR CONTA', c.textPrimary, c.background);
    textoSobre(tela, 'Entrar', c.textPrimary, c.background);
    textoSobre(tela, 'Senhas conferem', c.textPrimary, c.background);
    expect(icones(tela, 'Check')[0].props.color).toBe(c.textPrimary);
    expect(contraste(c.textPrimary, c.background)).toBeGreaterThanOrEqual(3);
  });

  it('Cadastro: senhas que nao conferem usam o danger do tema, a 3:1 ou mais para o icone', () => {
    const tela = montar(tema, <SignUp />);
    fireEvent.changeText(tela.getByPlaceholderText('Crie uma senha'), 'Senha@123');
    fireEvent.changeText(tela.getByPlaceholderText('Confirmar senha'), 'Outra@123');
    expect(icones(tela, 'X')[0].props.color).toBe(c.danger);
    expect(contraste(c.danger, c.background)).toBeGreaterThanOrEqual(3);
  });

  it('Cadastro vindo da fila: o aviso e o icone leem textPrimary sobre o surfaceAlt', () => {
    mockParams = { professionalId: 'p1', professionalName: 'Rafael' };
    const tela = montar(tema, <SignUp />);
    const aviso = tela.getByText('ENTRANDO NA FILA · RAFAEL');
    expect(estilo(aviso).color).toBe(c.textPrimary);
    expect(fundoDe(aviso)).toBe(c.surfaceAlt);
    expect(contraste(c.textPrimary, c.surfaceAlt)).toBeGreaterThanOrEqual(4.5);
    expect(icones(tela, 'TriangleAlert')[0].props.color).toBe(c.textPrimary);
  });

  it('Esqueci a senha: o titulo le textPrimary, nao o forest que some no escuro', () => {
    const tela = montar(tema, <ForgotPassword />);
    textoSobre(tela, 'ESQUECEU A SENHA?', c.textPrimary, c.background);
  });

  it('Termos: a aba marcada e o par selecionado/onSelecionado e a outra e o texto secundario sobre a surface', () => {
    const tela = montar(tema, <TermosEPrivacidade />);
    const marcada = tela.getByText('Termos de Uso');
    expect(estilo(marcada).color).toBe(c.onSelecionado);
    expect(fundoDe(marcada)).toBe(c.selecionado);
    expect(contraste(c.onSelecionado, c.selecionado)).toBeGreaterThanOrEqual(4.5);
    const outra = tela.getByText('Privacidade');
    expect(estilo(outra).color).toBe(c.textSecondary);
    expect(fundoDe(outra)).toBe(c.surface);
    expect(contraste(c.textSecondary, c.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it('Permissao de push: titulo e marcas leem textPrimary e o sino le onGreenTint sobre o greenTint', () => {
    const tela = montar(tema, <PushPermission />);
    textoSobre(tela, 'PODE FECHAR O APP', c.textPrimary, c.background);
    expect(icones(tela, 'BellRing')[0].props.color).toBe(c.onGreenTint);
    expect(contraste(c.onGreenTint, c.greenTint)).toBeGreaterThanOrEqual(3);
    for (const marca of icones(tela, 'Check')) expect(marca.props.color).toBe(c.textPrimary);
    expect(icones(tela, 'Check')).toHaveLength(3);
  });

  it('Completar perfil: o selo e o par onGreenTint sobre o greenTint e o titulo le textPrimary', () => {
    const tela = montar(tema, <CompleteProfile />);
    const selo = tela.getByText('CONTA CRIADA');
    expect(estilo(selo).color).toBe(c.onGreenTint);
    expect(fundoDe(selo)).toBe(c.greenTint);
    expect(contraste(c.onGreenTint, c.greenTint)).toBeGreaterThanOrEqual(4.5);
    expect(icones(tela, 'UserRound')[0].props.color).toBe(c.onGreenTint);
    textoSobre(tela, 'QUASE LÁ', c.textPrimary, c.background);
  });
});
