import { waitFor } from '@testing-library/react-native';

import { TEMAS, estilo, fundoDe, icones, montar } from '../utils/lerTema';
import { Settings } from '@screens/Settings';
import { DadosCadastrais } from '@screens/DadosCadastrais';
import { Sistema } from '@screens/Sistema';
import { EditAddress } from '@screens/EditAddress';
import { addressService } from '@services/addressService';
import { useDeviceLocation } from '@hooks/useDeviceLocation';
import { coresDoTema } from '@domain/tema';
import { contraste } from '@domain/contrast';

// Perfil e conta no escuro. Antes: os icones das linhas (Dados cadastrais, Tema, Cupom, Suporte, Versao), os da lista
// de enderecos, o botao de atualizar e a inicial do avatar eram #163300/#454745/$forest sobre o grafite (1,29:1), e o
// perfil ficava com a lista desigual (so o "Enviar feedback" aparecia). Cada tela e renderizada nos dois temas e o teste
// le a cor RESOLVIDA.

jest.mock('expo-secure-store');
jest.mock('lucide-react-native', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  return new Proxy({}, { get: (_alvo, nome) => (props: object) => React.createElement('Icone', { ...props, nome: String(nome) }) });
});
jest.mock('@theme/liberacao', () => ({ ESCURO_LIBERADO: true }));
jest.mock('expo-updates', () => ({
  checkForUpdateAsync: jest.fn(),
  fetchUpdateAsync: jest.fn(),
  reloadAsync: jest.fn(),
  runtimeVersion: '1.0.3',
  channel: 'preview',
  updateId: 'abcdef1234567890',
  createdAt: new Date('2026-10-08T12:00:00Z'),
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true, getParent: () => ({ navigate: jest.fn() }) }),
  useRoute: () => ({ params: {} }),
  useFocusEffect: (efeito: () => void | (() => void)) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { useEffect } = require('react');
    useEffect(() => {
      efeito();
    }, [efeito]);
  },
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('@components/AvisosDeHoje', () => ({ AvisosDeHoje: () => null }));
jest.mock('@components/AvisosDeVaga', () => ({ AvisosDeVaga: () => null }));
jest.mock('@components/WsDiagnostics', () => ({ WsDiagnostics: () => null }));
jest.mock('@components/PushDiagnostics', () => ({ PushDiagnostics: () => null }));
// tema-e-texto-que-cabe: sem isto, uma chamada real ao servidor (a renovação da sessão) terminava depois do fim do
// teste e o jest saía com erro ("import after the Jest environment has been torn down"), mesmo com tudo verde.
jest.mock('@services/api', () => {
  const pendente = () => new Promise(() => {});
  return {
    API_ENV: 'dev',
    API_BASE_URL: 'http://localhost',
    WS_URL: 'ws://localhost',
    registerAuthStore: jest.fn(),
    renovarSessao: pendente,
    api: { get: pendente, post: pendente, put: pendente, patch: pendente, delete: pendente, interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } } },
  };
});
jest.mock('@services/addressService', () => ({
  addressService: { getMain: jest.fn(), list: jest.fn(), create: jest.fn(), update: jest.fn(), remove: jest.fn(), setMain: jest.fn() },
}));
jest.mock('@hooks/useDeviceLocation', () => ({ useDeviceLocation: jest.fn() }));
jest.mock('@stores/authStore', () => ({
  useAuthStore: (sel: (s: unknown) => unknown) =>
    sel({
      user: { first_name: 'Alexia', last_name: 'Souza', email: 'a@b.com' },
      accessToken: 'tk',
      isAuthenticated: true,
      logout: jest.fn(),
    }),
}));
jest.mock('@stores/comingSoonStore', () => ({
  useComingSoonStore: (sel: (s: unknown) => unknown) => sel({ counts: {} }),
}));

jest.setTimeout(90000); // o primeiro mount do Gluestack e caro sob o jest

const ENDERECOS = [
  { userAddressId: 'a1', street: 'Rua A', number: '10', neighborhood: 'Centro', city: 'Campinas', state: 'SP', zipCode: '13000-000', isMain: true },
  { userAddressId: 'a2', street: 'Rua B', number: '20', neighborhood: 'Taquaral', city: 'Campinas', state: 'SP', zipCode: '13010-000', isMain: false },
];

describe.each(TEMAS)('perfil e conta no tema %s', (tema) => {
  const c = coresDoTema(tema);
  const legivel = (cor: string | undefined, fundo: string, minimo = 4.5) => expect(contraste(cor as string, fundo)).toBeGreaterThanOrEqual(minimo);

  beforeEach(() => {
    jest.clearAllMocks();
    (addressService.getMain as jest.Mock).mockResolvedValue({ data: { street: 'Rua A', number: '10', neighborhood: 'Centro' } });
    (addressService.list as jest.Mock).mockResolvedValue({ data: ENDERECOS });
    (useDeviceLocation as jest.Mock).mockReturnValue({ captureDeviceAddress: jest.fn(), requestDeviceLocation: jest.fn() });
  });

  it('Perfil: a inicial le onGreen sobre o green do avatar e os icones das linhas leem textPrimary', () => {
    const tela = montar(tema, <Settings />);
    const inicial = tela.getByText('AS');
    expect(estilo(inicial).color).toBe(c.onGreen);
    expect(fundoDe(inicial)).toBe(c.green);
    legivel(c.onGreen, c.green);
    let achados = 0;
    for (const nome of ['User', 'History', 'Palette', 'Ticket', 'LifeBuoy', 'Smartphone']) {
      for (const icone of icones(tela, nome)) {
        achados += 1;
        expect([nome, icone.props.color]).toEqual([nome, c.textPrimary]);
      }
    }
    expect(achados).toBeGreaterThanOrEqual(2);
    // icone-recentes-no-escuro (print da 36, 18/12): era forest, quase sumia no grafite.
    expect(icones(tela, 'History')).toHaveLength(1);
    legivel(c.textPrimary, c.surface, 3);
  });

  it('Dados cadastrais: os quatro icones das linhas leem textPrimary', () => {
    const tela = montar(tema, <DadosCadastrais />);
    for (const nome of ['User', 'Mail', 'Lock', 'MapPin']) expect([nome, icones(tela, nome)[0].props.color]).toEqual([nome, c.textPrimary]);
  });

  it('Sistema: o botao de atualizar le textPrimary no icone e no texto, sobre a surface', () => {
    const tela = montar(tema, <Sistema />);
    expect(icones(tela, 'RefreshCw')[0].props.color).toBe(c.textPrimary);
    const rotulo = tela.getByText('Verificar atualização');
    expect(estilo(rotulo).color).toBe(c.textPrimary);
    expect(fundoDe(rotulo)).toBe(c.surface);
    legivel(c.textPrimary, c.surface);
  });

  it('Enderecos: estrela, lapis, lixeira e o marcador "Principal" leem o tema', async () => {
    const tela = montar(tema, <EditAddress />);
    const principal = await tela.findByText('Principal');
    expect(estilo(principal).color).toBe(c.textPrimary);
    await waitFor(() => expect(icones(tela, 'Pencil').length).toBe(2));
    for (const icone of icones(tela, 'Pencil')) expect(icone.props.color).toBe(c.textPrimary);
    for (const icone of icones(tela, 'Trash2')) expect(icone.props.color).toBe(c.danger);
    // a estrela do endereco principal e cheia (o estado nao depende so da cor); a da outra e o texto secundario
    const estrelas = icones(tela, 'Star').map((n) => n.props.color);
    expect(estrelas).toContain(c.textPrimary);
    expect(estrelas).toContain(c.textSecondary);
    legivel(c.danger, c.surface, 3);
  });
});
