import * as SecureStore from 'expo-secure-store';

import { useModoSeguroStore } from '@stores/modoSeguroStore';

// posthog-no-app (DEC-490, 493, 495 e 501): o que sai, o que nunca sai e quando nada sai.
jest.mock('expo-secure-store');
let mockComConta = true;
jest.mock('@stores/authStore', () => ({ useAuthStore: { getState: () => ({ isAuthenticated: mockComConta }) } }));

const ler = SecureStore.getItemAsync as jest.Mock;
const gravar = SecureStore.setItemAsync as jest.Mock;
const apagar = SecureStore.deleteItemAsync as jest.Mock;
const LIGADA = { ligada: 'true', chave: 'phc_teste' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/;

type Medicao = typeof import('@services/medicao');
let m: Medicao;
let disco: Record<string, string>;
let mockFetch: jest.Mock;
const fetchReal = global.fetch;

/** Outra abertura do app: a memoria zera, o aparelho fica. */
function abrirOApp() {
  jest.isolateModules(() => {
    jest.doMock('@stores/modoSeguroStore', () => ({ useModoSeguroStore }));
    jest.doMock('expo-secure-store', () => SecureStore);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    m = require('@services/medicao');
  });
}

const corpo = (i = 0) => JSON.parse(mockFetch.mock.calls[i][1].body);

beforeEach(() => {
  mockComConta = true;
  disco = {};
  ler.mockReset().mockImplementation(async (k: string) => disco[k] ?? null);
  gravar.mockReset().mockImplementation(async (k: string, v: string) => void (disco[k] = v));
  apagar.mockReset().mockImplementation(async (k: string) => void delete disco[k]);
  mockFetch = jest.fn().mockResolvedValue({ ok: true });
  global.fetch = mockFetch as never;
  useModoSeguroStore.setState({ lido: true, seguro: false, quedas: 0 });
  abrirOApp();
});

afterAll(() => {
  global.fetch = fetchReal;
});

describe('a lista aprovada (DEC-501)', () => {
  it('são estes 12 eventos, com estas opções: mudar a lista pede o André', () => {
    expect(m.EVENTOS).toEqual({
      abriu_o_app: {},
      viu_a_loja: { origem: ['busca', 'recentes', 'promocao', 'link', 'outra'], aberta: ['sim', 'nao'] },
      escolheu_servicos: { quantos: ['1', '2', '3_ou_mais'], preco: ['ate_30', '30_a_60', '60_a_100', 'mais_de_100'] },
      entrou_na_fila: { espera: ['ate_30', '30_a_60', 'mais_de_60', 'sem_previsao'], cupom: ['sim', 'nao'] },
      agendou: { antecedencia: ['hoje', 'amanha', '2_a_7', 'mais_de_7'], cupom: ['sim', 'nao'] },
      solicitou: { tipo: ['atendimento', 'agendamento'] },
      recebeu_resposta: { resposta: ['aceita', 'nao_aceita'] },
      foi_recusado: {
        motivo: ['loja_fechada', 'ja_na_fila', 'horario_ocupado', 'fora_do_horario', 'pagamento_pendente', 'multas', 'cupom', 'outro'],
      },
      desistiu: { de: ['fila', 'agendamento'], multa: ['sim', 'nao'] },
      foi_atendido: { avisou_atraso: ['sim', 'nao'] },
      informou_pagamento: {},
      concluiu_cadastro: {},
    });
    expect(Object.keys(m.EVENTOS)).toHaveLength(12);
  });

  it.each([
    ['fora da lista', 'apertou_botao', {}],
    ['nome herdado do objeto', 'toString', {}],
    ['campo a mais', 'abriu_o_app', { email: 'a@b.c' }],
    ['texto livre', 'solicitou', { tipo: 'Maria' }],
    ['campo faltando', 'viu_a_loja', { aberta: 'sim' }],
    ['campo trocado', 'solicitou', { toString: 'atendimento' }],
  ])('%s: não sai', async (_nome, evento, dados) => {
    expect(m.eventoPermitido(evento, dados)).toBe(false);
    await m.medir(evento as never, dados as never, LIGADA);
    expect(mockFetch).not.toHaveBeenCalled();
  });
});

describe('o envio', () => {
  it('no formato combinado com o Partner, só com as opções e o código do aparelho', async () => {
    await m.medir('desistiu', { de: 'fila', multa: 'nao' }, LIGADA);
    const [url, req] = mockFetch.mock.calls[0];
    expect(url).toBe('https://us.i.posthog.com/i/v0/e/');
    expect(req.method).toBe('POST');
    expect(corpo()).toEqual({
      api_key: 'phc_teste',
      event: 'desistiu',
      distinct_id: expect.stringMatching(UUID),
      timestamp: expect.stringMatching(/^\d{4}-\d\d-\d\dT.*Z$/),
      properties: { de: 'fila', multa: 'nao', app: 'client', $process_person_profile: false, $geoip_disable: true },
    });
  });

  it('todo evento diz app "client", e a tela não escolhe', async () => {
    const primeiras = (campos: Record<string, readonly string[]>) =>
      Object.fromEntries(Object.entries(campos).map(([c, opcoes]) => [c, opcoes[0]]));
    const nomes = Object.keys(m.EVENTOS) as (keyof typeof m.EVENTOS)[];
    for (const nome of nomes) await m.medir(nome, primeiras(m.EVENTOS[nome]) as never, LIGADA);
    expect(nomes.map((_n, i) => corpo(i).properties.app)).toEqual(nomes.map(() => 'client'));
    expect(m.eventoPermitido('abriu_o_app', { app: 'partner' })).toBe(false);
  });

  it('o código do aparelho é o mesmo entre eventos e entre aberturas', async () => {
    await Promise.all([m.medir('abriu_o_app', {}, LIGADA), m.medir('concluiu_cadastro', {}, LIGADA)]);
    abrirOApp();
    await m.medir('abriu_o_app', {}, LIGADA);
    expect(new Set([0, 1, 2].map((i) => corpo(i).distinct_id)).size).toBe(1);
  });

  it.each([
    ['sem a chave geral', { chave: 'phc_teste' }],
    ['chave geral diferente de true', { ligada: '1', chave: 'phc_teste' }],
    ['sem a chave do projeto', { ligada: 'true' }],
    ['com a chave secreta no lugar', { ligada: 'true', chave: 'phx_segredo' }],
  ])('%s: não sai nem grava nada', async (_nome, config) => {
    await m.medir('abriu_o_app', {}, config);
    expect(mockFetch).not.toHaveBeenCalled();
    expect(gravar).not.toHaveBeenCalled();
  });

  it('o pacote de hoje não tem as chaves: desligada', async () => {
    expect(m.medicaoDisponivel()).toBe(false);
    await m.medir('abriu_o_app', {});
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('quem usa sem conta não é medido, e nada fica no aparelho (DEC-510)', async () => {
    mockComConta = false;
    await m.medir('abriu_o_app', {}, LIGADA);
    expect(mockFetch).not.toHaveBeenCalled();
    expect(gravar).not.toHaveBeenCalled();
  });

  it('sem rede, ou com o aparelho falhando: não lança', async () => {
    mockFetch.mockRejectedValue(new Error('Network request failed'));
    await expect(m.medir('abriu_o_app', {}, LIGADA)).resolves.toBeUndefined();
    ler.mockRejectedValue(new Error('disco'));
    gravar.mockRejectedValue(new Error('disco'));
    abrirOApp();
    await expect(m.medir('abriu_o_app', {}, LIGADA)).resolves.toBeUndefined();
  });

  it('em modo seguro não sai; antes de saber, espera', async () => {
    useModoSeguroStore.setState({ lido: false });
    const esperando = m.medir('abriu_o_app', {}, LIGADA);
    await Promise.resolve();
    expect(mockFetch).not.toHaveBeenCalled();
    useModoSeguroStore.getState().definir(true, 2);
    await esperando;
    expect(mockFetch).not.toHaveBeenCalled();

    useModoSeguroStore.setState({ lido: false });
    const outro = m.medir('abriu_o_app', {}, LIGADA);
    useModoSeguroStore.getState().definir(false, 0);
    await outro;
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});

describe('a escolha da pessoa e a troca do código (DEC-493)', () => {
  it('vem ligada; desligada, nada sai, nem depois de reabrir; ligada de novo, volta', async () => {
    expect(await m.medicaoLigadaPelaPessoa()).toBe(true);
    expect(await m.ligarMedicao(false)).toBe(true);
    await m.medir('abriu_o_app', {}, LIGADA);
    abrirOApp();
    expect(await m.medicaoLigadaPelaPessoa()).toBe(false);
    await m.medir('abriu_o_app', {}, LIGADA);
    expect(mockFetch).not.toHaveBeenCalled();
    await m.ligarMedicao(true);
    await m.medir('abriu_o_app', {}, LIGADA);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('sem gravar no aparelho, a escolha vale nesta abertura e avisa que não ficou', async () => {
    gravar.mockRejectedValue(new Error('disco'));
    expect(await m.ligarMedicao(false)).toBe(false);
    expect(await m.medicaoLigadaPelaPessoa()).toBe(false);
  });

  it('depois de trocar, o código é outro, também na próxima abertura', async () => {
    await m.medir('abriu_o_app', {}, LIGADA);
    await m.trocarIdentificador();
    await m.medir('abriu_o_app', {}, LIGADA);
    abrirOApp();
    await m.medir('abriu_o_app', {}, LIGADA);
    expect(corpo(1).distinct_id).toMatch(UUID);
    expect(corpo(1).distinct_id).not.toBe(corpo(0).distinct_id);
    expect(corpo(2).distinct_id).toBe(corpo(1).distinct_id);
  });

  it('trocar só apaga: com a medição desligada, nada é gravado', async () => {
    disco[m.CHAVE_DO_ID] = 'antigo';
    await m.trocarIdentificador();
    expect(disco).toEqual({});
    expect(gravar).not.toHaveBeenCalled();
  });

  it('evento logo depois de sair, com o aparelho ainda apagando: já vai com o código novo', async () => {
    disco[m.CHAVE_DO_ID] = 'antigo';
    let apagou!: () => void;
    apagar.mockReturnValueOnce(new Promise<void>((r) => { apagou = () => { delete disco[m.CHAVE_DO_ID]; r(); }; }));
    const trocando = m.trocarIdentificador();
    const medindo = m.medir('abriu_o_app', {}, LIGADA);
    apagou();
    await Promise.all([trocando, medindo]);
    expect(corpo().distinct_id).toMatch(UUID);
  });

  it('o aparelho não apaga: grava outro por cima; se nem grava, o novo vale nesta abertura', async () => {
    disco[m.CHAVE_DO_ID] = 'antigo';
    apagar.mockRejectedValue(new Error('disco'));
    await m.trocarIdentificador();
    expect(disco[m.CHAVE_DO_ID]).toMatch(UUID);
    disco[m.CHAVE_DO_ID] = 'antigo';
    gravar.mockRejectedValue(new Error('disco'));
    await m.trocarIdentificador();
    await m.medir('abriu_o_app', {}, LIGADA);
    expect(corpo().distinct_id).toMatch(UUID);
  });
});

describe('as faixas', () => {
  it('serviços, preço e espera', () => {
    expect([1, 2, 3, 7].map(m.faixaDeServicos)).toEqual(['1', '2', '3_ou_mais', '3_ou_mais']);
    expect([30, 30.01, 60, 60.01, 100, 100.01].map(m.faixaDePreco)).toEqual([
      'ate_30', '30_a_60', '30_a_60', '60_a_100', '60_a_100', 'mais_de_100',
    ]);
    expect([null, undefined, 0, 30, 31, 60, 61].map(m.faixaDeEspera)).toEqual([
      'sem_previsao', 'sem_previsao', 'ate_30', 'ate_30', '30_a_60', '30_a_60', 'mais_de_60',
    ]);
    expect([true, false, null, 'x'].map(m.simNao)).toEqual(['sim', 'nao', 'nao', 'sim']);
  });

  it('antecedência por dia de calendário, também na virada da noite e do ano', () => {
    const agora = new Date(2026, 11, 31, 23, 50);
    const em = (dia: number, h = 0) => m.faixaDeAntecedencia(new Date(2026, 11, dia, h, 10), agora);
    expect([em(31, 23), em(32), em(33), em(38), em(39)]).toEqual(['hoje', 'amanha', '2_a_7', '2_a_7', 'mais_de_7']);
  });

  it('a origem da loja: a da lista vale; link pelo código; texto de fora nunca passa', () => {
    expect(
      [
        { origem: 'busca' }, { origem: 'recentes', ref: 'ABC' }, { ref: 'ABC' }, { profissional: 'p1' },
        { origem: 'Maria da Silva' }, { origem: 'Maria da Silva', ref: 'ABC' }, {},
      ].map(m.origemDaLoja),
    ).toEqual(['busca', 'recentes', 'link', 'link', 'outra', 'link', 'outra']);
  });

  it('o código da recusa vira opção fechada; o desconhecido é "outro"', () => {
    expect(['AGENDA_SLOT_TAKEN', 'PENALTY_LIMIT_REACHED', 'NOVO_CODIGO', 'toString', null, undefined].map(m.motivoDaRecusa)).toEqual([
      'horario_ocupado', 'multas', 'outro', 'outro', 'outro', 'outro',
    ]);
  });
});

describe('medirRecusa', () => {
  const antes = { ligada: process.env.EXPO_PUBLIC_MEDICAO, chave: process.env.EXPO_PUBLIC_POSTHOG_KEY };
  const guardar = (nome: string, valor?: string) => {
    if (valor === undefined) delete process.env[nome];
    else process.env[nome] = valor;
  };
  beforeEach(() => {
    guardar('EXPO_PUBLIC_MEDICAO', LIGADA.ligada);
    guardar('EXPO_PUBLIC_POSTHOG_KEY', LIGADA.chave);
  });
  afterEach(() => {
    guardar('EXPO_PUBLIC_MEDICAO', antes.ligada);
    guardar('EXPO_PUBLIC_POSTHOG_KEY', antes.chave);
  });
  const esperar = () => new Promise((r) => setTimeout(r, 0));

  it('a recusa do servidor (4xx) sai com o motivo, sem o código', async () => {
    m.medirRecusa({ response: { status: 409, data: { code: 'AGENDA_SLOT_TAKEN' } } });
    await esperar();
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(corpo().event).toBe('foi_recusado');
    expect(corpo().properties.motivo).toBe('horario_ocupado');
    expect(JSON.stringify(corpo())).not.toContain('AGENDA_SLOT_TAKEN');
  });

  it('sem rede, erro do servidor (5xx) ou erro nosso não contam como recusa', async () => {
    for (const erro of [new Error('Network Error'), { response: { status: 503 } }, { response: {} }, null, undefined]) m.medirRecusa(erro);
    await esperar();
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
