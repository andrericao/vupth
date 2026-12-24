import { Platform } from 'react-native';

import {
  editarFoto,
  enviarFoto,
  escolherFoto,
  mensagemDoErroDaFoto,
  recorteDoCentro,
  removerFoto,
  ROTA_DO_PERFIL,
  trocarFotoDePerfil,
} from '@services/fotoDePerfil';
import { api } from '@services/api';
import { carregarImageManipulator, carregarImagePicker, SEM_MODULO } from '@domain/foto/modulosNativos';

// foto-de-perfil (CLI-2, André 15/11): a lógica da foto do cliente, igual à do Partner.
jest.mock('@services/api', () => ({ api: { put: jest.fn(), delete: jest.fn() } }));
jest.mock('@domain/foto/modulosNativos', () => ({
  ...jest.requireActual('@domain/foto/modulosNativos'),
  carregarImagePicker: jest.fn(),
  carregarImageManipulator: jest.fn(),
}));
const moduloDeEscolha = carregarImagePicker as jest.Mock;
const moduloDeReducao = carregarImageManipulator as jest.Mock;

const picker = (extra: Record<string, unknown> = {}) =>
  ({
    requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
    requestCameraPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
    launchImageLibraryAsync: jest.fn().mockResolvedValue({ canceled: false, assets: [{ uri: 'file://a.jpg', width: 400, height: 200 }] }),
    launchCameraAsync: jest.fn().mockResolvedValue({ canceled: false, assets: [{ uri: 'file://c.jpg' }] }),
    ...extra,
  }) as never;

describe('fotoDePerfil — mensagens do erro', () => {
  it('503, 404/405, foto inválida e o resto', () => {
    expect(mensagemDoErroDaFoto({ response: { status: 503 } })).toMatch(/indisponível/);
    expect(mensagemDoErroDaFoto({ response: { status: 404 } })).toMatch(/ainda não pode/);
    expect(mensagemDoErroDaFoto({ response: { data: { code: 'INVALID_PROFILE_PHOTO' } } })).toMatch(/JPG, PNG ou WebP de até 2 MB/);
    expect(mensagemDoErroDaFoto({})).toMatch(/Não foi possível salvar a foto/);
  });
});

describe('fotoDePerfil — recorte e escolha', () => {
  it('recorteDoCentro: o quadrado do meio; sem tamanho, nada', () => {
    expect(recorteDoCentro({ uri: 'x', width: 400, height: 200 })).toEqual({ originX: 100, originY: 0, width: 200, height: 200 });
    expect(recorteDoCentro({ uri: 'x' })).toBeUndefined();
  });

  it('escolhe da galeria, enquadra e reduz', async () => {
    const reduzir = jest.fn().mockResolvedValue({ uri: 'file://reduzida.jpg' });
    const r = await escolherFoto({ picker: picker(), reduzir });
    expect(r).toEqual({ uri: 'file://reduzida.jpg' });
    expect(reduzir).toHaveBeenCalledWith('file://a.jpg', { originX: 100, originY: 0, width: 200, height: 200 });
  });

  it('câmera: pede a permissão da câmera; negada, avisa; cancelar devolve null', async () => {
    const negada = picker({ requestCameraPermissionsAsync: jest.fn().mockResolvedValue({ granted: false }) });
    await expect(escolherFoto({ origem: 'camera', picker: negada })).rejects.toThrow(/câmera/);
    const galeriaNegada = picker({ requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ granted: false }) });
    await expect(escolherFoto({ picker: galeriaNegada })).rejects.toThrow(/galeria/);
    const cancelada = picker({ launchImageLibraryAsync: jest.fn().mockResolvedValue({ canceled: true }) });
    expect(await escolherFoto({ picker: cancelada })).toBeNull();
  });

  it('o "Ajuste a foto" cancelado devolve null; usado, o recorte dele vai à redução', async () => {
    const reduzir = jest.fn().mockResolvedValue({ uri: 'r' });
    expect(await escolherFoto({ picker: picker(), reduzir, enquadrar: async () => null })).toBeNull();
    const recorte = { originX: 1, originY: 2, width: 3, height: 3 };
    await escolherFoto({ picker: picker(), reduzir, enquadrar: async () => ({ recorte }) });
    expect(reduzir).toHaveBeenCalledWith('file://a.jpg', recorte);
  });
});

describe('fotoDePerfil — enviar e remover', () => {
  beforeEach(() => jest.clearAllMocks());

  it('PUT multipart em /profile/me/photo e devolve a URL nova', async () => {
    (api.put as jest.Mock).mockResolvedValue({ data: { profile_image_url: 'https://r2/foto.jpg' } });
    expect(await enviarFoto('file://r.jpg', { plataforma: 'android' as typeof Platform.OS })).toBe('https://r2/foto.jpg');
    expect((api.put as jest.Mock).mock.calls[0][0]).toBe(ROTA_DO_PERFIL);
    expect((api.put as jest.Mock).mock.calls[0][2]).toEqual({ headers: { 'Content-Type': 'multipart/form-data' } });
  });

  it('remover: DELETE na rota', async () => {
    await removerFoto();
    expect(api.delete).toHaveBeenCalledWith('/profile/me/photo');
  });
});

describe('fotoDePerfil — trocarFotoDePerfil', () => {
  const deps = (extra: Record<string, unknown> = {}) => ({
    perguntar: jest.fn().mockResolvedValue('galeria'),
    escolher: jest.fn().mockResolvedValue({ uri: 'file://r.jpg' }),
    enviar: jest.fn().mockResolvedValue('https://r2/nova.jpg'),
    remover: jest.fn().mockResolvedValue(undefined),
    aoMudar: jest.fn(),
    avisar: jest.fn().mockResolvedValue(undefined),
    ...extra,
  });

  it('escolhe, sobe e avisa a tela da URL nova', async () => {
    const d = deps();
    await trocarFotoDePerfil(false, d as never);
    expect(d.aoMudar).toHaveBeenCalledWith('https://r2/nova.jpg');
  });

  it('remover: apaga e a tela fica sem foto; desistir não faz nada', async () => {
    const d = deps({ perguntar: jest.fn().mockResolvedValue('remover') });
    await trocarFotoDePerfil(true, d as never);
    expect(d.remover).toHaveBeenCalled();
    expect(d.aoMudar).toHaveBeenCalledWith(null);
    const nada = deps({ perguntar: jest.fn().mockResolvedValue(null) });
    await trocarFotoDePerfil(true, nada as never);
    expect(nada.aoMudar).not.toHaveBeenCalled();
  });

  it('o erro vira UMA frase: do servidor, de rede ou o nosso', async () => {
    const servidor = deps({ enviar: jest.fn().mockRejectedValue({ response: { status: 503 } }) });
    await trocarFotoDePerfil(false, servidor as never);
    expect(servidor.avisar).toHaveBeenCalledWith(expect.stringMatching(/indisponível/));
    const nosso = deps({ escolher: jest.fn().mockRejectedValue(new Error('Permita o acesso à galeria para escolher a foto.')) });
    await trocarFotoDePerfil(false, nosso as never);
    expect(nosso.avisar).toHaveBeenCalledWith('Permita o acesso à galeria para escolher a foto.');
    const sem = deps({ escolher: jest.fn().mockRejectedValue({}) });
    await trocarFotoDePerfil(false, sem as never);
    expect(sem.avisar).toHaveBeenCalledWith(expect.stringMatching(/preparar a foto/));
  });
});

// faltas-de-teste, lote 4 (DEC-488): o app sem o módulo nativo, a redução de verdade e o envio pela web.
describe('fotoDePerfil — módulos nativos', () => {
  beforeEach(() => jest.clearAllMocks());

  it('app instalado sem o módulo da galeria: diz isso, em vez de quebrar', async () => {
    moduloDeEscolha.mockReturnValue(null);
    await expect(escolherFoto()).rejects.toThrow(SEM_MODULO);
  });

  it('reduz para 800 de largura em JPEG, com o recorte antes', async () => {
    const manipulateAsync = jest.fn().mockResolvedValue({ uri: 'file://menor.jpg', width: 800 });
    moduloDeReducao.mockReturnValue({ manipulateAsync, SaveFormat: { JPEG: 'jpeg' } });
    expect(await escolherFoto({ picker: picker() })).toEqual({ uri: 'file://menor.jpg' });
    expect(manipulateAsync).toHaveBeenCalledWith(
      'file://a.jpg',
      [{ crop: { originX: 100, originY: 0, width: 200, height: 200 } }, { resize: { width: 800 } }],
      { compress: 0.8, format: 'jpeg' },
    );
  });

  it('foto sem tamanho conhecido: só reduz, sem recortar', async () => {
    const manipulateAsync = jest.fn().mockResolvedValue({ uri: 'file://menor.jpg' });
    moduloDeReducao.mockReturnValue({ manipulateAsync, SaveFormat: { JPEG: 'jpeg' } });
    await escolherFoto({ origem: 'camera', picker: picker() });
    expect(manipulateAsync.mock.calls[0][1]).toEqual([{ resize: { width: 800 } }]);
  });

  it('sem o módulo de redução, ou se ela falha: segue com a foto original', async () => {
    moduloDeReducao.mockReturnValue(null);
    expect(await escolherFoto({ picker: picker() })).toEqual({ uri: 'file://a.jpg' });
    moduloDeReducao.mockReturnValue({ manipulateAsync: jest.fn().mockRejectedValue(new Error('canvas')), SaveFormat: { JPEG: 'jpeg' } });
    expect(await escolherFoto({ picker: picker() })).toEqual({ uri: 'file://a.jpg' });
  });
});

describe('fotoDePerfil — o que vai no envio', () => {
  let juntar: jest.SpyInstance;
  const fetchDeAntes = global.fetch;
  beforeEach(() => {
    jest.clearAllMocks();
    juntar = jest.spyOn(FormData.prototype, 'append').mockImplementation(() => undefined);
  });
  afterEach(() => {
    juntar.mockRestore();
    global.fetch = fetchDeAntes;
  });

  it('na web lê o blob do navegador e manda o arquivo; aceita a URL no campo da loja e a rota pedida', async () => {
    const blob = { size: 3 };
    global.fetch = jest.fn().mockResolvedValue({ blob: async () => blob }) as never;
    (api.put as jest.Mock).mockResolvedValue({ data: { url_image: 'https://r2/loja.jpg' } });
    expect(await enviarFoto('blob:abc', { plataforma: 'web', rota: '/outra' })).toBe('https://r2/loja.jpg');
    expect(global.fetch).toHaveBeenCalledWith('blob:abc');
    expect(juntar).toHaveBeenCalledWith('file', blob, 'foto.jpg');
    expect((api.put as jest.Mock).mock.calls[0][0]).toBe('/outra');
  });

  it('no celular manda o caminho do arquivo, com nome e tipo', async () => {
    (api.put as jest.Mock).mockResolvedValue({ data: { profile_image_url: 'u' } });
    await enviarFoto('file://r.jpg', { plataforma: 'android' });
    expect(juntar).toHaveBeenCalledWith('file', { uri: 'file://r.jpg', name: 'foto.jpg', type: 'image/jpeg' });
  });
});

describe('fotoDePerfil — editarFoto', () => {
  const pedido = (extra: Record<string, unknown> = {}) => ({
    temFoto: false,
    rota: ROTA_DO_PERFIL,
    aoMudar: jest.fn(),
    perguntar: jest.fn().mockResolvedValue(null),
    avisar: jest.fn().mockResolvedValue(undefined),
    ...extra,
  });
  beforeEach(() => jest.clearAllMocks());

  it('"Remover foto" só aparece para quem já tem foto', async () => {
    const sem = pedido();
    await editarFoto(sem as never);
    expect(sem.perguntar.mock.calls[0][0].opcoes.map((o: { valor: string }) => o.valor)).toEqual(['galeria', 'camera']);
    const com = pedido({ temFoto: true, perguntar: jest.fn().mockResolvedValue('remover') });
    await editarFoto(com as never);
    expect(com.perguntar.mock.calls[0][0].opcoes[0]).toEqual({ texto: 'Remover foto', valor: 'remover', destrutivo: true });
    expect(api.delete).toHaveBeenCalledWith(ROTA_DO_PERFIL);
    expect(com.aoMudar).toHaveBeenCalledWith(null);
  });

  it('da câmera até a tela: escolhe, reduz, envia e troca a foto', async () => {
    moduloDeEscolha.mockReturnValue(picker());
    moduloDeReducao.mockReturnValue(null);
    (api.put as jest.Mock).mockResolvedValue({ data: { profile_image_url: 'https://r2/nova.jpg' } });
    const p = pedido({ perguntar: jest.fn().mockResolvedValue('camera') });
    await editarFoto(p as never);
    expect(p.aoMudar).toHaveBeenCalledWith('https://r2/nova.jpg');
    expect(p.avisar).not.toHaveBeenCalled();
  });

  it('servidor recusa: avisa com o título da caixa e a foto da tela não muda', async () => {
    moduloDeEscolha.mockReturnValue(picker());
    moduloDeReducao.mockReturnValue(null);
    (api.put as jest.Mock).mockRejectedValue({ response: { status: 400, data: { code: 'INVALID_PROFILE_PHOTO' } } });
    const p = pedido({ perguntar: jest.fn().mockResolvedValue('galeria') });
    await editarFoto(p as never);
    expect(p.avisar).toHaveBeenCalledWith({ titulo: 'Foto de perfil', mensagem: 'Use uma foto JPG, PNG ou WebP de até 2 MB.' });
    expect(p.aoMudar).not.toHaveBeenCalled();
  });
});
