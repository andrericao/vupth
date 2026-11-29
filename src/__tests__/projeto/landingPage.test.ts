import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import vm from 'vm';

// landing-page (CLI, 28/11): a landing estática do cliente, fiel ao mockup da Design. DEC-257: mora em site/, o projeto
// do Pages do apresentacao.vupth.com (DEC-260; host que nenhum app captura), e não no public/ do app — assim nunca abre dentro do app.
const raiz = path.join(__dirname, '../../..');
const site = path.join(raiz, 'site');
const pasta = path.join(site, 'public/clientes');
const ler = (f: string) => fs.readFileSync(path.join(pasta, f), 'utf8');
const html = ler('index.html');
const css = ler('landing.css');
const js = ler('landing.js');
const config = ler('config.js');
const tokens = JSON.parse(fs.readFileSync(path.join(raiz, 'src/theme/tokens.json'), 'utf8'));

const claro = (nome: string): string => tokens.cor[nome].claro.toUpperCase();
const textoVisivel = html
  .replace(/<head>[\s\S]*?<\/head>/, '')
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<[^>]+>/g, ' ');

function luminancia(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contraste(a: string, b: string): number {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

describe('landing page do cliente (CLI landing-page)', () => {
  it('toda cor é do tokens.json (tema claro), nada de hex solto', () => {
    const permitidas = new Set(Object.keys(tokens.cor).map(claro));
    const usadas = `${html}\n${css}\n${js}`.match(/#[0-9A-Fa-f]{6}\b/g) ?? [];
    expect(usadas.length).toBeGreaterThan(0);
    for (const hex of usadas) expect(permitidas).toContain(hex.toUpperCase());
  });

  it('as variáveis do CSS batem com o token do mesmo nome', () => {
    const vars = [...css.matchAll(/--(\w+):\s*(#[0-9A-Fa-f]{6});/g)];
    expect(vars.length).toBeGreaterThanOrEqual(8);
    for (const [, nome, hex] of vars) expect(hex.toUpperCase()).toBe(claro(nome));
  });

  it('os pares de texto e fundo da página passam de 4,5', () => {
    const pares: [string, string][] = [
      ['background', 'forest'], // títulos e marca sobre o forest
      ['green', 'forest'], // "vida", link do parceiro, botão forest
      ['greenTint', 'forest'], // subtítulo e rodapé
      ['onGreen', 'green'], // botão verde, chamada final, celular
      ['textSecondary', 'surface'],
      ['textSecondary', 'background'],
      ['textPrimary', 'greenTint'], // selo e chip
    ];
    for (const [t, f] of pares) expect(contraste(claro(t), claro(f))).toBeGreaterThanOrEqual(4.5);
  });

  it('botões, bordas e ícones passam de 3 (DEC-258)', () => {
    const pares: [string, string][] = [
      ['background', 'forest'], // link "Usar no navegador" no hero
      ['forest', 'green'], // link "Usar no navegador" e foco na chamada final
      ['forest', 'background'], // ícones dos cards
      ['forest', 'surface'], // foco visível nas seções claras
    ];
    for (const [a, b] of pares) expect(contraste(claro(a), claro(b))).toBeGreaterThanOrEqual(3);
    // foco: forest nas seções claras, green só nas escuras (topo, hero, rodapé)
    expect(css).toMatch(/a:focus-visible \{ outline: 3px solid var\(--forest\)/);
    expect(css).toMatch(/\.topo a:focus-visible, \.hero a:focus-visible, \.rodape a:focus-visible \{ outline-color: var\(--green\); \}/);
  });

  it('hierarquia: um h1, h2 por seção, h3 nos cards, sem pular nível (DEC-258)', () => {
    const niveis = [...html.matchAll(/<h([1-6])[ >]/g)].map((m) => Number(m[1]));
    expect(niveis.filter((n) => n === 1)).toHaveLength(1);
    expect(niveis[0]).toBe(1);
    for (let i = 1; i < niveis.length; i++) expect(niveis[i] - niveis[i - 1]).toBeLessThanOrEqual(1);
    expect(niveis.filter((n) => n === 2)).toHaveLength(3);
  });

  it('no celular, texto a partir de 16 px e alvos de toque a partir de 48 px (DEC-258)', () => {
    const celular = /@media \(max-width: 600px\) \{([\s\S]*?)\n\}/.exec(css)![1];
    const pequenos = [...css.split('@media')[0].matchAll(/([^{}]+)\{[^}]*font-size: (1[0-5])px/g)]
      .map((m) => m[1].trim().replace(/^\/\*[\s\S]*?\*\/\s*/, ''))
      .filter((sel) => !sel.startsWith('.celular') && sel !== '.mono');
    expect(pequenos.length).toBeGreaterThan(0);
    const ajustados = /([^{}\n]+)\{ font-size: 16px; \}/.exec(celular)![1];
    for (const sel of pequenos) expect(ajustados).toContain(sel);
    for (const sel of ['.link-navegador', '.selo-play', '.topo__parceiro', '.rodape__links a', '.marca']) {
      expect(css).toMatch(new RegExp(`${sel.replace('.', '\\.')} \\{[^}]*min-height: (4[89]|5\\d)px`));
    }
  });

  it('nunca texto green sobre fundo claro', () => {
    const regras = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{}]+\{[^}]*\}/g) ?? [];
    for (const r of regras) {
      if (!/(^|[^-])color:\s*var\(--green\)/.test(r)) continue;
      const seletor = r.split('{')[0];
      // green como cor de texto só no forest: topo, hero, botão forest, rodapé, celular__botao.
      expect(seletor).toMatch(/topo|hero|realce|forest|rodape|celular__botao|aviso-iphone|ios/);
    }
  });

  it('textos: "fila" só na frase de efeito; sem multa ou punição; "loja", nunca "estabelecimento"', () => {
    const filas = textoVisivel.match(/fila/gi) ?? [];
    expect(filas).toHaveLength(1);
    expect(textoVisivel).toMatch(/Tempo sem fila\.\s*Tempo pra\s+vida\s*\./);
    expect(html).toMatch(/Tempo pra <span class="realce">vida<\/span>\./);
    expect(html.toLowerCase()).not.toMatch(/estabelecimento|multa|puni[cç][aã]o|bloquei/);
    expect(textoVisivel).toContain('Grátis para baixar e usar.');
  });

  it('"Usar no navegador" é só a frase sublinhada, sem pílula (DEC-267); iPhone tem o aviso; sem o botão do APK (DEC-266)', () => {
    expect(html).not.toMatch(/Baixar para Android|js-baixar|href="\/baixar"/);
    expect(config).not.toMatch(/linkBaixarApk/);
    expect(html.match(/<a href="https:\/\/app\.vupth\.com" class="link-navegador[^"]*js-navegador"[^>]*>Usar no navegador</g)).toHaveLength(2);
    expect(html).not.toMatch(/class="botao/);
    const link = /\.link-navegador \{([^}]*)\}/.exec(css)![1];
    expect(link).toMatch(/text-decoration: underline/);
    expect(link).not.toMatch(/border|background:/);
    expect(css).not.toMatch(/\.ios [^{]*js-navegador \{[^}]*(background|border)/); // nem no iPhone vira pílula
    expect(css).toMatch(/@media \(max-width: 600px\)[\s\S]*\.link-navegador \{ align-self: center; \}/);
    expect(html).toContain('No iPhone, use o Vupth pelo navegador.');
  });

  it('sem selo no iPhone (DEC-269): ficam a frase do navegador e o aviso', () => {
    expect(css).toMatch(/\.ios \.selo-play \{ display: none; \}/);
    expect(css).toMatch(/\.ios \.aviso-iphone \{ display: block; \}/);
    expect(css).not.toMatch(/\.ios [^{]*js-navegador \{[^}]*display: none/);
  });

  it('celular-no-centro: sozinho na linha (tela estreita), o desenho do celular fica no meio', () => {
    // margens automáticas: centralizam quando ele cai abaixo do texto; ao lado do texto (que cresce) valem zero
    expect(css).toMatch(/\.hero__celular \{[^}]*margin-inline: auto/);
    expect(css).toMatch(/\.hero__texto \{ flex: 1 1 /);
  });

  it('o topo não quebra a linha com a troca da fonte (CLS, lighthouse-clientes)', () => {
    expect(css).toMatch(/\.topo__linha \{[^}]*flex-wrap: nowrap/);
    expect(css).toMatch(/\.marca \{[^}]*flex-shrink: 0/);
    expect(css).toMatch(/\.topo__parceiro \{[^}]*min-height: 48px[^}]*min-width: 0/);
    expect(html).toContain('<link rel="preload" href="fonts/inter-600.woff2" as="font" type="font/woff2" crossorigin>');
  });

  it('frases aprovadas pelo André (DEC-262, DEC-268)', () => {
    expect(textoVisivel).toContain('Garanta sua vez de onde estiver. O app avisa quando está quase na hora, e você chega sem esperar.');
    expect(html).toContain('<h3>Encontre a loja</h3>');
    expect(html).toContain('<h3>Receba o aviso</h3>'); // o André mandou manter
    expect(textoVisivel).toContain('Grátis para baixar e usar. No Android e no navegador.');
    expect(html).not.toMatch(/Garanta sua vez na loja, de casa|de casa ou do trabalho|Disponível para Android e no navegador|quase na hora e você/);
  });

  it('só o selo do Google Play (DEC-266): o oficial, nos dois pontos, já com o link da loja, sempre visível', () => {
    const play = 'https://play.google.com/store/apps/details?id=com.vupth.client';
    const selos = html.match(/<a href="([^"]+)" class="selo-play js-play" data-evento="clique_baixar_android"><img src="google-play-pt-br\.png" alt="Disponível no Google Play" width="207" height="80"><\/a>/g);
    expect(selos).toHaveLength(2);
    expect(selos!.every((s) => s.includes(`href="${play}"`))).toBe(true);
    expect(config).toContain(`linkPlay: '${play}'`);
    const png = fs.readFileSync(path.join(pasta, 'google-play-pt-br.png'));
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([646, 250]); // o arquivo do Google, sem recorte
    expect(css).toMatch(/\.selo-play \{ display: inline-flex;[^}]*min-height: 56px/);
    // nada esconde o selo fora do iPhone (DEC-269), nem depende da config (com-play)
    const escondem = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]*selo-play[^{]*)\{[^}]*display: none/g)].map((m) => m[1].trim());
    expect(escondem).toEqual(['.ios .selo-play']);
    expect(css).not.toMatch(/com-play/);
    expect(config).not.toMatch(/com-play/);
  });

  it('cache (DEC-266): css, js e config com ?v=<hash do conteúdo> — quem já visitou nunca junta HTML novo e arquivo velho', () => {
    for (const f of ['landing.css', 'config.js', 'landing.js']) {
      const v = crypto.createHash('sha256').update(fs.readFileSync(path.join(pasta, f))).digest('hex').slice(0, 8);
      const refs = html.match(new RegExp(`(?:href|src)="${f.replace('.', '\\.')}[^"]*"`, 'g'));
      // se falhar: mudou o arquivo, atualize o ?v= no index.html para o hash abaixo
      expect(refs).toEqual([expect.stringContaining(`${f}?v=${v}"`)]);
    }
  });

  it('porta aberta (DEC-256/267): sem "App Store — em breve", de loja só a Play; nada que feche a porta', () => {
    expect(html).not.toMatch(/App Store|selo-loja|em-breve/);
    expect(css).not.toMatch(/selo-loja/);
    expect(textoVisivel.toLowerCase()).not.toMatch(/indispon[ií]vel|só (no |para )?android|somente android/);
  });

  it('o parceiro está numa constante, relativo ao host (funciona no preview), em /parceiros/ (DEC-260)', () => {
    expect(config).toContain("linkParceiro: '/parceiros/'");
    expect(html.match(/href="\/parceiros\/" class="[^"]*js-parceiro"/g)).toHaveLength(2);
  });

  describe('apresentacao.vupth.com (DEC-257/260): a apresentação só no navegador', () => {
    it('o app não serve a apresentação (o App Link cobre app.vupth.com inteiro)', () => {
      expect(fs.existsSync(path.join(raiz, 'public/apresentacao'))).toBe(false);
      expect(fs.existsSync(path.join(raiz, 'public/landing'))).toBe(false);
      const appConfig = fs.readFileSync(path.join(raiz, 'app.config.js'), 'utf8');
      expect(appConfig).not.toMatch(/host:\s*["']vupth\.com["']/);
    });

    it('a raiz leva a /clientes/, os endereços antigos aos novos, e o /baixar ao APK, como no app', () => {
      const redir = fs.readFileSync(path.join(site, 'public/_redirects'), 'utf8');
      const doApp = fs.readFileSync(path.join(raiz, 'public/_redirects'), 'utf8');
      expect(redir).toMatch(/^\/\s+\/clientes\/\s+302$/m);
      expect(redir).toMatch(/^\/apresentacao\s+\/clientes\/\s+301$/m);
      expect(redir).toMatch(/^\/apresentacao\/\*\s+\/clientes\/:splat\s+301$/m);
      expect(redir).toMatch(/^\/apresentacao\/parceiros\s+\/parceiros\/\s+301$/m);
      expect(redir).toMatch(/^\/apresentacao\/parceiros\/\*\s+\/parceiros\/:splat\s+301$/m);
      // o mais específico vem antes: senão /apresentacao/* engoliria o /apresentacao/parceiros
      expect(redir.indexOf('/apresentacao/parceiros/*')).toBeLessThan(redir.indexOf('/apresentacao/*'));
      const apk = (t: string) => /^\/baixar\s+(\S+)\s+302$/m.exec(t)?.[1];
      expect(apk(redir)).toBeDefined();
      expect(apk(redir)).toBe(apk(doApp));
      expect(redir).not.toMatch(/^\/\*/m);
    });

    it('CSP só da própria origem e sem estilo inline na página', () => {
      const headers = fs.readFileSync(path.join(site, 'public/_headers'), 'utf8');
      // o beacon do Cloudflare Web Analytics (injetado pelo Pages) é o único de fora
      expect(headers).toMatch(/script-src 'self' https:\/\/static\.cloudflareinsights\.com;/);
      expect(headers).toMatch(/connect-src 'self' https:\/\/cloudflareinsights\.com;/);
      // cada arquivo com um Cache-Control só (o Pages junta os blocos que casam na mesma URL)
      const blocos = headers.split(/\n(?=\/)/).filter((b) => b.startsWith('/'));
      const caminhos = blocos.map((b) => b.split('\n')[0].trim());
      expect(new Set(caminhos).size).toBe(caminhos.length);
      expect(blocos.find((b) => b.startsWith('/*'))).not.toMatch(/Cache-Control/);
      expect(headers).toMatch(/\/clientes\/landing\.css\n  Cache-Control: public, max-age=86400/);
      expect(headers).toMatch(/style-src 'self';/);
      expect(headers).toMatch(/frame-ancestors 'none'/);
      expect(html).not.toMatch(/ style="/);
    });

    it('os ícones que a página pede existem no site', () => {
      for (const f of ['favicon.svg', 'favicon-32.png', 'apple-touch-icon-180.png']) {
        expect(html).toContain(`href="/${f}"`);
        expect(fs.existsSync(path.join(site, 'public', f))).toBe(true);
      }
    });

    describe('prévia da Design (DEC-261): só no preview da dev', () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const previa = require('../../../site/functions/previa/[[rota]].js');
      const next = async () => new Response('<html>prévia</html>', { status: 200, headers: { 'content-type': 'text/html' } });
      const pedir = (url: string) => previa.onRequest({ request: new Request(url), next, env: {} }) as Promise<Response>;

      it('404 na produção, mesmo depois do merge na main', async () => {
        for (const u of [
          'https://apresentacao.vupth.com/previa/clientes/',
          'https://vupth-site.pages.dev/previa/parceiros/',
          'https://328c819d.vupth-site.pages.dev/previa/clientes/',
        ]) {
          const r = await pedir(u);
          expect(r.status).toBe(404);
          expect(r.headers.get('x-robots-tag')).toBe('noindex, nofollow');
        }
      });

      it('no preview da dev serve a página, com noindex e sem cache', async () => {
        const r = await pedir('https://dev.vupth-site.pages.dev/previa/clientes/');
        expect(r.status).toBe(200);
        expect(await r.text()).toBe('<html>prévia</html>');
        expect(r.headers.get('x-robots-tag')).toBe('noindex, nofollow');
        expect(r.headers.get('cache-control')).toBe('no-store');
        expect(previa.previaLiberada('localhost:8788')).toBe(true);
      });

      it('as páginas oficiais não têm link para a prévia', () => {
        expect(html).not.toMatch(/previa/i);
        expect(config).not.toMatch(/previa/i);
      });
    });

    describe('proxy da página do Partner', () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const fn = require('../../../site/functions/parceiros/[[rota]].js');
      const realFetch = global.fetch;
      afterEach(() => { global.fetch = realFetch; });

      it('monta o destino na origem do Partner, com o resto do caminho e a busca', () => {
        expect(fn.ORIGEM_PADRAO).toBe('https://parceiro.vupth.com/apresentacao/parceiros');
        expect(fn.destino('https://apresentacao.vupth.com/parceiros/', undefined)).toBe(`${fn.ORIGEM_PADRAO}/`);
        expect(fn.destino('https://apresentacao.vupth.com/parceiros/landing.css?v=2', 'https://x.dev/ap/'))
          .toBe('https://x.dev/ap/landing.css?v=2');
      });

      it('sem a barra final, redireciona para ela', async () => {
        const r: Response = await fn.onRequest({ request: new Request('https://dev.vupth-site.pages.dev/parceiros?origem=qr'), env: {} });
        expect(r.status).toBe(301);
        expect(r.headers.get('location')).toBe('https://dev.vupth-site.pages.dev/parceiros/?origem=qr');
      });

      it('busca na origem configurada e não repassa cookie', async () => {
        const chamado: string[] = [];
        global.fetch = jest.fn(async (u: string) => {
          chamado.push(u);
          return new Response('<html></html>', { status: 200, headers: { 'content-type': 'text/html', 'set-cookie': 'a=1' } });
        }) as unknown as typeof fetch;
        const r: Response = await fn.onRequest({
          request: new Request('https://apresentacao.vupth.com/parceiros/'),
          env: { ORIGEM_PARCEIROS: 'https://parceiros.example/apresentacao' },
        });
        expect(chamado).toEqual(['https://parceiros.example/apresentacao/']);
        expect(r.status).toBe(200);
        expect(r.headers.get('content-type')).toBe('text/html');
        expect(r.headers.get('set-cookie')).toBeNull();
      });

      it('só GET e HEAD', async () => {
        const r: Response = await fn.onRequest({ request: new Request('https://apresentacao.vupth.com/parceiros/', { method: 'POST' }), env: {} });
        expect(r.status).toBe(405);
      });
    });
  });

  it('rodapé com suporte, termos, privacidade e contato', () => {
    expect(html).toContain('href="https://suporte.vupth.com"');
    expect(html).toContain('href="https://suporte.vupth.com/termos"');
    expect(html).toContain('href="https://suporte.vupth.com/privacidade"');
    expect(html).toContain('href="mailto:contato@vupth.com"');
  });

  it('SEO e acessibilidade: title, description, Open Graph, favicon, idioma', () => {
    expect(html).toMatch(/<html lang="pt-BR">/);
    expect(html).toMatch(/<title>[^<]+<\/title>/);
    expect(html).toMatch(/<meta name="description" content="[^"]{50,}">/);
    expect(html).toMatch(/<meta property="og:image" content="https:\/\/apresentacao\.vupth\.com\/clientes\/og\.png\?v=[0-9a-f]{8}">/);
    expect(html).toContain('<link rel="canonical" href="https://apresentacao.vupth.com/clientes">');
    expect(html).toContain('<meta property="og:url" content="https://apresentacao.vupth.com/clientes">');
    expect(html).not.toMatch(/https:\/\/vupth\.com\//);
    expect(html).toMatch(/<link rel="icon" href="\/favicon\.svg"/);
    expect(html).toMatch(/<meta name="viewport"/);
    for (const img of html.match(/<img [^>]*>/g) ?? []) expect(img).toMatch(/ alt="/);
    expect(fs.existsSync(path.join(pasta, 'og.png'))).toBe(true);
  });

  it('leve e dentro do CSP: só arquivos nossos, fontes woff2 com display swap', () => {
    // O CSP do site (site/public/_headers) só aceita script, estilo e fonte da nossa origem.
    expect(html).not.toMatch(/<script>|<script(?![^>]*src=)[^>]*>|googleapis|gstatic|cdn\./);
    expect(html).not.toMatch(/ on[a-z]+="/);
    const faces = css.match(/@font-face \{[^}]+\}/g) ?? [];
    expect(faces).toHaveLength(5);
    for (const f of faces) {
      expect(f).toContain('font-display: swap');
      const arq = /url\('([^']+)'\)/.exec(f)![1];
      expect(arq).toMatch(/\.woff2$/);
      expect(fs.statSync(path.join(pasta, arq)).size).toBeLessThan(40 * 1024);
    }
    expect(fs.statSync(path.join(pasta, 'og.png')).size).toBeLessThan(150 * 1024);
  });

  describe('landing.js', () => {
    type El = { attrs: Record<string, string>; setAttribute: (k: string, v: string) => void };
    const el = (): El => {
      const e: El = { attrs: {}, setAttribute: (k, v) => { e.attrs[k] = v; } };
      return e;
    };

    function rodar(opts: { busca?: string; ua?: string; cfg?: Record<string, string>; zaraz?: unknown }) {
      const classes: string[] = [];
      const els: Record<string, El[]> = { 'js-play': [el(), el()], 'js-navegador': [el()], 'js-parceiro': [el()] };
      let ouvinte: ((e: unknown) => void) | undefined;
      const window: Record<string, unknown> = {
        location: { search: opts.busca ?? '' },
        zaraz: opts.zaraz,
      };
      const document = {
        documentElement: { classList: { add: (c: string) => classes.push(c) } },
        querySelectorAll: (s: string) => els[s.slice(1)] ?? [],
        addEventListener: (_: string, f: (e: unknown) => void) => { ouvinte = f; },
      };
      const navigator = { userAgent: opts.ua ?? 'Mozilla/5.0 (Linux; Android 14)', platform: 'Linux armv8l', maxTouchPoints: 5 };
      vm.runInNewContext(config, { window, document, navigator });
      if (opts.cfg) window.VUPTH_LANDING = { ...(window.VUPTH_LANDING as object), ...opts.cfg };
      vm.runInNewContext(js, { window, document, navigator });
      return { window, classes, els, clicar: (a: unknown) => ouvinte?.({ target: { closest: () => a } }) };
    }

    it('lê a origem e ignora o que não é seguro', () => {
      const { window } = rodar({});
      const { lerOrigem } = window.VupthLanding as { lerOrigem: (s: string) => string };
      expect(lerOrigem('?origem=cartao-v2')).toBe('cartao-v2');
      expect(lerOrigem('?x=1&origem=qr_loja&y=2')).toBe('qr_loja');
      expect(lerOrigem('?origem=<script>')).toBe('');
      expect(lerOrigem('?origem=' + 'a'.repeat(41))).toBe('');
      expect(lerOrigem('')).toBe('');
    });

    it('o selo vai só à Play; navegador e parceiro pela config; nada vai ao APK (DEC-266)', () => {
      const play = 'https://play.google.com/store/apps/details?id=com.vupth.client';
      const r = rodar({});
      expect(r.els['js-play'].map((e) => e.attrs.href)).toEqual([play, play]);
      expect(r.els['js-navegador'][0].attrs.href).toBe('https://app.vupth.com');
      expect(r.els['js-parceiro'][0].attrs.href).toBe('/parceiros/');
      expect(js).not.toMatch(/js-baixar|linkBaixarApk/);
    });

    it('no iPhone marca a página (pelo config.js, antes do desenho); no Android não', () => {
      expect(rodar({ ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' }).classes).toEqual(['ios']);
      expect(rodar({}).classes).toEqual([]);
    });

    it('registra a visita com a origem e o clique, e repassa ao zaraz se houver', () => {
      const track = jest.fn();
      const r = rodar({ busca: '?origem=cartao-v2', zaraz: { track } });
      const a = { getAttribute: (k: string) => (k === 'data-evento' ? 'clique_baixar_android' : '/baixar') };
      r.clicar(a);
      r.clicar(null);
      const eventos = r.window.vupthEventos as { evento: string; origem: string; destino?: string }[];
      expect(eventos.map((e) => e.evento)).toEqual(['visita', 'clique_baixar_android']);
      expect(eventos.every((e) => e.origem === 'cartao-v2')).toBe(true);
      expect(eventos[1].destino).toBe('/baixar');
      expect(track).toHaveBeenCalledTimes(2);
    });

    it('zaraz quebrado não derruba a página', () => {
      const r = rodar({ zaraz: { track: () => { throw new Error('x'); } } });
      expect((r.window.vupthEventos as unknown[]).length).toBe(1);
    });
  });
});
