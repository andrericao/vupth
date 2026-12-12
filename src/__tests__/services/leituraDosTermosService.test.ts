import { api } from '@services/api';
import { leituraDosTermosService } from '@services/leituraDosTermosService';
import { VERSAO_DOS_TERMOS, ehSemRota, ehVersaoVelha, precisaLer } from '@domain/termos/leituraDosTermos';

// leitura-obrigatoria-dos-termos (CLI-25, DEC-324): o contrato comum com o Partner (DEC-323).

jest.mock('@services/api', () => ({ api: { get: jest.fn(), post: jest.fn() } }));

const get = api.get as jest.Mock;
const post = api.post as jest.Mock;

beforeEach(() => {
  get.mockReset();
  post.mockReset();
});

describe('leituraDosTermosService', () => {
  it('buscar devolve o que o servidor diz', async () => {
    get.mockResolvedValue({ data: { version: VERSAO_DOS_TERMOS, required: true } });
    await expect(leituraDosTermosService.buscar()).resolves.toEqual({ version: VERSAO_DOS_TERMOS, required: true });
    expect(get).toHaveBeenCalledWith('/profile/me/terms-reading');
  });

  it('buscar sem corpo: null', async () => {
    get.mockResolvedValue({ data: undefined });
    await expect(leituraDosTermosService.buscar()).resolves.toBeNull();
  });

  it('o servidor sem a rota (404): nada a ler', async () => {
    get.mockRejectedValue({ response: { status: 404 } });
    await expect(leituraDosTermosService.buscar()).resolves.toBeNull();
  });

  it('outro erro sobe', async () => {
    const erro = { response: { status: 500 } };
    get.mockRejectedValue(erro);
    await expect(leituraDosTermosService.buscar()).rejects.toBe(erro);
  });

  it('registrar manda a versão do app (padrão e a dada)', async () => {
    post.mockResolvedValue({});
    await leituraDosTermosService.registrar();
    expect(post).toHaveBeenCalledWith('/profile/me/terms-reading', { version: VERSAO_DOS_TERMOS });
    await leituraDosTermosService.registrar('2027-01-01');
    expect(post).toHaveBeenLastCalledWith('/profile/me/terms-reading', { version: '2027-01-01' });
  });
});

describe('leituraDosTermos (regras)', () => {
  it('precisaLer só com required true', () => {
    expect(precisaLer({ version: 'v', required: true })).toBe(true);
    expect(precisaLer({ version: 'v', required: false })).toBe(false);
    expect(precisaLer(null)).toBe(false);
    expect(precisaLer(undefined)).toBe(false);
  });

  it('ehVersaoVelha: só o 409 com o código', () => {
    expect(ehVersaoVelha({ response: { status: 409, data: { code: 'TERMS_VERSION_OUTDATED' } } })).toBe(true);
    expect(ehVersaoVelha({ response: { status: 409, data: { code: 'OUTRO' } } })).toBe(false);
    expect(ehVersaoVelha({ response: { status: 400 } })).toBe(false);
    expect(ehVersaoVelha(null)).toBe(false);
  });

  it('ehSemRota: só o 404', () => {
    expect(ehSemRota({ response: { status: 404 } })).toBe(true);
    expect(ehSemRota({ response: { status: 500 } })).toBe(false);
    expect(ehSemRota(undefined)).toBe(false);
  });
});
