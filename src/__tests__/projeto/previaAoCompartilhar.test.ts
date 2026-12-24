import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

// vislumbre-ao-compartilhar (DEC-259, 28/11): a prévia (capa e frase) dos links do app vem no HTML que o
// servidor entrega — o WhatsApp não roda JavaScript. functions/_middleware.js (Pages do app) escreve as
// metatags; no /loja/<id>, nome e foto da loja. Nada de dado pessoal.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const mw = require('../../../functions/_middleware.js');

const raiz = path.join(__dirname, '../../..');
const LOJA = '16b63198-5c1f-4d8e-9a10-1305f558c35e';
const INDEX = '<!DOCTYPE html><html lang="pt-BR"><head><title>Vupth</title></head><body><div id="root"></div></body></html>';
const realFetch = global.fetch;
afterEach(() => { global.fetch = realFetch; jest.useRealTimers(); });

function meta(html: string, nome: string): string | undefined {
  const re = new RegExp(`<meta (?:property|name)="${nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}" content="([^"]*)">`);
  return re.exec(html)?.[1];
}

async function rodar(url: string, opts: { api?: (u: string) => Promise<Response>; tipo?: string; status?: number; metodo?: string } = {}) {
  const chamadas: string[] = [];
  global.fetch = jest.fn(async (u: string) => {
    chamadas.push(u);
    return opts.api ? opts.api(u) : new Response('{}', { status: 404 });
  }) as unknown as typeof fetch;
  const next = async () => new Response(INDEX, { status: opts.status ?? 200, headers: { 'content-type': opts.tipo ?? 'text/html; charset=utf-8', 'content-length': '999' } });
  const r: Response = await mw.onRequest({ request: new Request(url, { method: opts.metodo ?? 'GET' }), next, env: {} });
  return { r, html: await r.text(), chamadas };
}

const versao = (f: string) =>
  crypto.createHash('sha256').update(fs.readFileSync(path.join(raiz, f))).digest('hex').slice(0, 8);

describe('prévia ao compartilhar (DEC-259)', () => {
  it('app-web-rapido: a meta description sai em toda página; na loja, a frase da loja', async () => {
    const { html } = await rodar('https://app.vupth.com/');
    expect(meta(html, 'description')).toBe(mw.DESCRICAO);
    const loja = await rodar(`https://app.vupth.com/loja/${LOJA}`, {
      api: async () => new Response(JSON.stringify({ name: 'Barbearia X' }), { status: 200 }),
    });
    expect(meta(loja.html, 'description')).toBe(`${mw.FRASE} Garanta sua vez pelo Vupth.`);
  });

  it('app-web-rapido: /robots.txt é um arquivo de verdade, fora da função e do fallback do SPA', () => {
    const robots = fs.readFileSync(path.join(raiz, 'public/robots.txt'), 'utf8');
    const linhas = robots.split('\n').filter((l) => l.trim() && !l.startsWith('#'));
    expect(linhas).toEqual(['User-agent: *', 'Allow: /']);
    const rotas = JSON.parse(fs.readFileSync(path.join(raiz, 'public/_routes.json'), 'utf8'));
    expect(rotas.exclude).toContain('/robots.txt');
  });

  it('frase da prévia (DEC-268): "de onde estiver"', () => {
    expect(mw.DESCRICAO).toBe('Garanta sua vez de onde estiver. O app avisa quando está quase na hora, e você chega sem esperar.');
  });

  it('toda página do app sai com a capa padrão, a frase e as metatags pedidas', async () => {
    const { html, r } = await rodar('https://app.vupth.com/i/ABC123?c=9');
    expect(meta(html, 'og:title')).toBe('Vupth — Tempo sem fila. Tempo pra vida.');
    expect(meta(html, 'og:description')).toBe(mw.DESCRICAO);
    expect(meta(html, 'og:image')).toBe(`https://app.vupth.com/og.png?v=${versao('public/og.png')}`);
    expect(meta(html, 'og:image:width')).toBe('1200');
    expect(meta(html, 'og:image:height')).toBe('630');
    expect(meta(html, 'og:url')).toBe('https://app.vupth.com/i/ABC123');
    expect(meta(html, 'og:site_name')).toBe('Vupth');
    expect(meta(html, 'og:locale')).toBe('pt_BR');
    expect(meta(html, 'twitter:card')).toBe('summary_large_image');
    expect(html.indexOf('og:title')).toBeLessThan(html.indexOf('</head>'));
    expect(r.headers.get('content-length')).toBeNull();
  });

  it('link de loja: nome e foto da loja, sem o profissional nem o ref', async () => {
    const { html, chamadas } = await rodar(`https://app.vupth.com/loja/${LOJA}?profissional=Jo%C3%A3o&ref=XYZ`, {
      api: async () => new Response(JSON.stringify({ name: 'Rei <Do> Corte', urlImage: 'https://fotos.vupth.com/l.jpg', phone: '11999998888', ownerId: 'x' }), { status: 200 }),
    });
    expect(chamadas).toEqual([`https://api.vupth.com/establishment/id/${LOJA}`]);
    expect(meta(html, 'og:title')).toBe('Rei &lt;Do&gt; Corte no Vupth');
    expect(meta(html, 'og:image')).toBe('https://fotos.vupth.com/l.jpg');
    expect(meta(html, 'og:image:width')).toBeUndefined();
    expect(meta(html, 'og:url')).toBe(`https://app.vupth.com/loja/${LOJA}`);
    expect(html).toContain('<title>Rei &lt;Do&gt; Corte no Vupth</title>');
    expect(html).not.toMatch(/Jo[aã]o|XYZ|11999998888/);
  });

  it('loja sem foto: a capa padrão; o dev fala com o staging', async () => {
    const { html, chamadas } = await rodar(`https://dev.vupth.pages.dev/loja/${LOJA}`, {
      api: async () => new Response(JSON.stringify({ name: 'Rei Do Corte', urlImage: null }), { status: 200 }),
    });
    expect(chamadas[0]).toBe(`https://vupth-backend-ia.onrender.com/establishment/id/${LOJA}`);
    expect(meta(html, 'og:title')).toBe('Rei Do Corte no Vupth');
    expect(meta(html, 'og:image')).toBe(`https://dev.vupth.pages.dev/og.png?v=${versao('public/og.png')}`);
  });

  it('API fora ou lenta: a capa padrão, sem quebrar a página', async () => {
    const { html } = await rodar(`https://app.vupth.com/loja/${LOJA}`, { api: async () => { throw new Error('dormindo'); } });
    expect(meta(html, 'og:title')).toBe(mw.TITULO_PADRAO);
    const r404 = await rodar(`https://app.vupth.com/loja/${LOJA}`, { api: async () => new Response('', { status: 404 }) });
    expect(meta(r404.html, 'og:title')).toBe(mw.TITULO_PADRAO);
  });

  it('previa-da-loja-igual: o link exato que o app compartilha (loja, profissional, ref) casa a rota da prévia', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { linkParaCompartilhar, raizDoSite } = require('../../routes/linking');
    for (const link of [
      linkParaCompartilhar(raizDoSite('prod'), LOJA),
      linkParaCompartilhar(raizDoSite('prod'), LOJA, 'prof-1'),
      linkParaCompartilhar(raizDoSite('prod'), LOJA, 'prof-1', 'REF9'),
    ]) {
      expect(link.startsWith(`https://app.vupth.com/loja/${LOJA}`)).toBe(true);
      const { html, r } = await rodar(link, {
        api: async () => new Response(JSON.stringify({ name: 'Rei Do Corte' }), { status: 200 }),
      });
      expect(meta(html, 'og:title')).toBe('Rei Do Corte no Vupth');
      expect(r.headers.get('x-vupth-previa')).toBe('loja:api');
    }
  });

  it('previa-da-loja-igual: o cabeçalho de depuração diz por que caiu na capa padrão', async () => {
    expect((await rodar('https://app.vupth.com/')).r.headers.get('x-vupth-previa')).toBe('padrao');
    const r429 = await rodar(`https://app.vupth.com/loja/${LOJA}`, { api: async () => new Response('', { status: 429 }) });
    expect(r429.r.headers.get('x-vupth-previa')).toBe('capa-padrao:api-429');
    const fora = await rodar(`https://app.vupth.com/loja/${LOJA}`, { api: async () => { throw new Error('x'); } });
    expect(fora.r.headers.get('x-vupth-previa')).toBe('capa-padrao:erro');
    const semNome = await rodar(`https://app.vupth.com/loja/${LOJA}`, { api: async () => new Response('{}', { status: 200 }) });
    expect(semNome.r.headers.get('x-vupth-previa')).toBe('capa-padrao:sem-nome');
    const abortada = Object.assign(new Error('abort'), { name: 'AbortError' });
    const lenta = await rodar(`https://app.vupth.com/loja/${LOJA}`, { api: async () => { throw abortada; } });
    expect(lenta.r.headers.get('x-vupth-previa')).toBe('capa-padrao:tempo');
  });

  it('previa-da-loja-igual: a loja achada fica 1 h na borda; o segundo compartilhamento não chama a API', async () => {
    const guardado = new Map<string, Response>();
    const cache = {
      match: jest.fn(async (k: string) => guardado.get(k)?.clone()),
      put: jest.fn(async (k: string, r: Response) => { guardado.set(k, r); }),
    };
    let chamadas = 0;
    global.fetch = jest.fn(async () => { chamadas++; return new Response(JSON.stringify({ name: 'Rei Do Corte', urlImage: null }), { status: 200 }); }) as unknown as typeof fetch;
    const api = 'https://api.vupth.com';
    expect(await mw.buscarLoja(api, LOJA, cache)).toEqual({ loja: { name: 'Rei Do Corte', urlImage: null }, motivo: 'api' });
    expect(cache.put.mock.calls[0][1].headers.get('cache-control')).toBe('max-age=3600');
    expect(await mw.buscarLoja(api, LOJA, cache)).toEqual({ loja: { name: 'Rei Do Corte', urlImage: null }, motivo: 'cache' });
    expect(chamadas).toBe(1);
    // Cache quebrado não derruba a prévia.
    const quebrado = { match: async () => { throw new Error('x'); }, put: async () => { throw new Error('x'); } };
    expect((await mw.buscarLoja(api, LOJA, quebrado)).motivo).toBe('api');
    // Erro da API não vai para o cache.
    global.fetch = jest.fn(async () => new Response('', { status: 503 })) as unknown as typeof fetch;
    const vazio = { match: jest.fn(async () => undefined), put: jest.fn() };
    expect((await mw.buscarLoja(api, LOJA, vazio)).motivo).toBe('api-503');
    expect(vazio.put).not.toHaveBeenCalled();
  });

  it('id que não é de loja não chama a API', async () => {
    const { chamadas } = await rodar('https://app.vupth.com/loja/../../admin');
    expect(chamadas).toEqual([]);
    expect(mw.idDaLoja('/loja/nao-e-uuid')).toBeNull();
    expect(mw.idDaLoja(`/loja/${LOJA}/`)).toBe(LOJA);
  });

  it('não mexe no que não é HTML 200 de GET', async () => {
    for (const o of [{ tipo: 'application/javascript' }, { status: 404 }, { metodo: 'HEAD' }]) {
      const { html } = await rodar('https://app.vupth.com/', o);
      expect(html).toBe(INDEX); // volta como veio, sem metatags
    }
  });

  it('API_BASE do projeto troca a API', () => {
    expect(mw.apiDoHost('app.vupth.com', { API_BASE: 'https://x.dev/' })).toBe('https://x.dev');
  });

  it('a capa padrão existe: 1200×630 e abaixo de 300 KB; e os arquivos estáticos não passam pela função', () => {
    const capa = fs.readFileSync(path.join(raiz, 'public/og.png'));
    expect(capa.length).toBeLessThan(300 * 1024);
    expect(capa.readUInt32BE(16)).toBe(1200);
    expect(capa.readUInt32BE(20)).toBe(630);
    const rotas = JSON.parse(fs.readFileSync(path.join(raiz, 'public/_routes.json'), 'utf8'));
    expect(rotas.include).toEqual(['/*']);
    for (const p of ['/_expo/*', '/assets/*', '/og.png', '/.well-known/*']) expect(rotas.exclude).toContain(p);
  });

  it('a apresentação (apresentacao.vupth.com/clientes) também tem a prévia completa', () => {
    const html = fs.readFileSync(path.join(raiz, 'site/public/clientes/index.html'), 'utf8');
    for (const p of ['og:title', 'og:description', 'og:url', 'og:site_name', 'og:locale']) expect(html).toContain(`property="${p}"`);
    // DEC-268: o ?v= é o hash da capa — capa nova, endereço novo, e o WhatsApp busca de novo
    expect(html).toContain(`<meta property="og:image" content="https://apresentacao.vupth.com/clientes/assets/marca/og-landing.png?v=${versao('site/public/clientes/assets/marca/og-landing.png')}">`);
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
    const capa = fs.readFileSync(path.join(raiz, 'site/public/clientes/assets/marca/og-landing.png'));
    expect(capa.length).toBeLessThan(300 * 1024);
    expect([capa.readUInt32BE(16), capa.readUInt32BE(20)]).toEqual([1200, 630]);
  });
});
