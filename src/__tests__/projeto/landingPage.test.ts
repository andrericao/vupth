import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { LINK_DA_PLAY } from '@domain/divulgacao';

// landing-cliente-nova (30/11): a landing da Design (vupth-docs/landing-page-client-1) substitui a de 28/11, no mesmo
// endereço. Antes, landing-page (CLI, 28/11). DEC-257: mora em site/, o projeto
// do Pages do apresentacao.vupth.com (DEC-260; host que nenhum app captura), e não no public/ do app — assim nunca abre dentro do app.
const raiz = path.join(__dirname, '../../..');
const site = path.join(raiz, 'site');
const pasta = path.join(site, 'public/clientes');
const ler = (f: string) => fs.readFileSync(path.join(pasta, f), 'utf8');
const html = ler('index.html');
const css = ler('estilo.css');
const js = ler('lp.js');
const config = ler('config.js');
const proto = ler('prototipo/index.html');
const protoCss = ler('prototipo/prototipo.css');
const headers = fs.readFileSync(path.join(site, 'public/_headers'), 'utf8');
const tokens = JSON.parse(fs.readFileSync(path.join(raiz, 'src/theme/tokens.json'), 'utf8'));

const claro = (nome: string): string => tokens.cor[nome].claro.toUpperCase();
const todos = new Set<string>(
  Object.values(tokens.cor as Record<string, { claro?: string; escuro?: string }>).flatMap((v) => [v.claro, v.escuro]).filter(Boolean).map((h) => h!.toUpperCase()),
);
const hash = (f: string) => crypto.createHash('sha256').update(fs.readFileSync(path.join(pasta, f))).digest('hex').slice(0, 8);

function luminancia(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contraste(a: string, b: string): number {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}


describe('landing page do cliente (landing-cliente-nova, 30/11)', () => {
  it('cores do tokens.json: nada de hex solto na página, no CSS e no protótipo', () => {
    const usadas = `${html}\n${css}\n${js}\n${proto}\n${protoCss}`.match(/#[0-9A-Fa-f]{6}\b|#[0-9A-Fa-f]{3}\b(?![0-9A-Fa-f-])/g) ?? [];
    expect(usadas.length).toBeGreaterThan(0);
    const fora = [...new Set(usadas.map((h) => h.toUpperCase()))].filter((h) => !todos.has(h));
    expect(fora).toEqual([]);
  });

  it('as variáveis de cor do CSS batem com os tokens da marca', () => {
    const v = (n: string) => new RegExp(`--${n}:\\s*([^;]+);`).exec(css)![1].trim().toUpperCase();
    expect(v('verde')).toBe(claro('green'));
    expect(v('floresta')).toBe(claro('forest'));
    expect(v('floresta-suave')).toBe(claro('forestSoft'));
    expect(v('verde-claro')).toBe(claro('greenTint'));
    expect(v('fundo')).toBe(claro('background'));
    expect(v('superficie')).toBe(claro('surface'));
    expect(v('borda')).toBe(claro('border'));
  });

  it('pares de texto principais passam de 4,5', () => {
    for (const [t, f] of [['forest', 'green'], ['forest', 'background'], ['forest', 'surface'], ['forest', 'greenTint'], ['green', 'forest'], ['background', 'forest']]) {
      expect(contraste(claro(t), claro(f))).toBeGreaterThanOrEqual(4.5);
    }
    expect(contraste('#B2B2B2', claro('forest'))).toBeGreaterThanOrEqual(4.5); // textos claros sobre o forest
  });

  it('hierarquia: um h1 (a frase da marca), sem pular nível', () => {
    const niveis = [...html.matchAll(/<h([1-6])[ >]/g)].map((m) => Number(m[1]));
    expect(niveis.filter((n) => n === 1)).toHaveLength(1);
    expect(niveis[0]).toBe(1);
    for (let i = 1; i < niveis.length; i++) expect(niveis[i] - niveis[i - 1]).toBeLessThanOrEqual(1);
    expect(html).toMatch(/<h1[^>]*>Tempo sem fila\.<br>Tempo pra <span class="marca-texto">vida<\/span>\.<\/h1>/);
  });

  it('links do próprio domínio: og:url, og:image e canônico; nada do docs nem do Pages do Partner', () => {
    expect(html).not.toMatch(/vupth-docs|vupth-partner\.pages\.dev|pages\.dev/);
    expect(html).toContain('<link rel="canonical" href="https://apresentacao.vupth.com/clientes/">');
    expect(html).toContain('<meta property="og:url" content="https://apresentacao.vupth.com/clientes/">');
    const og = `https://apresentacao.vupth.com/clientes/assets/marca/og-landing.png?v=${hash('assets/marca/og-landing.png')}`;
    expect(html).toContain(`<meta property="og:image" content="${og}">`);
    expect(html).toContain(`<meta name="twitter:image" content="${og}">`);
  });

  it('"Sou profissional" leva à apresentação do profissional, nunca direto ao app web (DEC-366)', () => {
    const links = html.match(/<a class="link-parceiros" href="([^"]+)"/g) ?? [];
    expect(links.length).toBeGreaterThanOrEqual(1);
    for (const l of links) expect(l).toContain('href="https://apresentacao.vupth.com/parceiros"');
    expect(html.match(/>Sou profissional<\/a>/g)).toHaveLength(links.length);
    expect(html).not.toContain('https://parceiro.vupth.com');
  });

  it('download só pela Play (DEC-266): nenhum link ao APK na página nem no protótipo', () => {
    const play = 'https://play.google.com/store/apps/details?id=com.vupth.client';
    expect(html.match(/href="https:\/\/play\.google\.com[^"]*"/g)!.every((h) => h === `href="${play}"`)).toBe(true);
    expect(`${html}\n${proto}\n${js}`).not.toMatch(/\/baixar"|vupth\.apk|r2\.dev/);
    expect(html).not.toMatch(/App Store|em breve/i);
  });

  it('iPhone marcado antes do primeiro desenho (DEC-269): config.js no head, sem defer, antes do CSS', () => {
    const iCfg = html.indexOf('<script src="config.js?v=');
    expect(iCfg).toBeGreaterThan(0);
    expect(iCfg).toBeLessThan(html.indexOf('</head>'));
    expect(iCfg).toBeLessThan(html.indexOf('estilo.css'));
    const classes: string[] = [];
    const rodar = (ua: string, platform = 'Linux', toques = 5) => {
      classes.length = 0;
      vm.runInNewContext(config, { document: { documentElement: { classList: { add: (c: string) => classes.push(c) } } }, navigator: { userAgent: ua, platform, maxTouchPoints: toques } });
      return [...classes];
    };
    expect(rodar('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toEqual(['ios']);
    expect(rodar('Mozilla/5.0 (Macintosh)', 'MacIntel', 5)).toEqual(['ios']);
    expect(rodar('Mozilla/5.0 (Linux; Android 14)')).toEqual([]);
  });

  it('a demonstração carrega pelo próprio endereço, só quando chega à tela (lazy), sem a cópia embutida', () => {
    expect(html).toMatch(/<iframe\s+class="prototipo-embed"\s+src="prototipo\/index\.html\?v=[0-9a-f]{8}#fila"[\s\S]*?loading="lazy"><\/iframe>/);
    expect(html).not.toMatch(/<template id="prototipo-html">/);
    expect(js).not.toMatch(/srcdoc/);
    expect(js).toMatch(/iframe\.addEventListener\("load", usarPrototipo\)/);
    expect(proto).toMatch(/<script src="embed\.js\?v=[0-9a-f]{8}"><\/script>/);
  });

  it('cache: css, js, config e protótipo com ?v=<hash do conteúdo>', () => {
    // se falhar: mudou o arquivo, atualize o ?v= no index.html para o hash abaixo
    for (const f of ['estilo.css', 'lp.js', 'motion-live.js', 'config.js', 'assets/motion.js', 'prototipo/index.html']) {
      expect(html).toContain(`${f}?v=${hash(f)}`);
    }
    for (const f of ['embed.js', 'prototipo.css', 'prototipo.js']) expect(proto).toContain(`${f}?v=${hash(`prototipo/${f}`)}`);
  });

  it('dentro do CSP: só scripts nossos por arquivo, sem script inline nem atributo on*', () => {
    for (const doc of [html, proto]) {
      expect(doc).not.toMatch(/<script>|<script(?![^>]*src=)[^>]*>|googleapis|gstatic|cdn\./i);
      expect(doc).not.toMatch(/ on[a-z]+="/i);
    }
    expect(`${js}`).not.toMatch(/setAttribute\(["']style/);
  });

  it('SEO e acessibilidade: idioma, title, description, viewport, imagens com alt', () => {
    expect(html).toMatch(/<html lang="pt-BR">/);
    expect(html).toMatch(/<title>[^<]+<\/title>/);
    expect(html).toMatch(/<meta name="description" content="[^"]{50,}">/);
    expect(html).toMatch(/<meta name="viewport"/);
    for (const img of html.match(/<img [^>]*>/g) ?? []) expect(img).toMatch(/ alt="/);
  });

  it('fontes woff2 com display swap, leves; capa abaixo de 300 KB', () => {
    const faces = css.match(/@font-face \{[^}]+\}/g) ?? [];
    expect(faces.length).toBeGreaterThanOrEqual(5);
    for (const f of faces) {
      expect(f).toContain('font-display: swap');
      const arq = /url\(["']?([^"')]+)["']?\)/.exec(f)![1];
      expect(arq).toMatch(/\.woff2$/);
      expect(fs.statSync(path.join(pasta, arq)).size).toBeLessThan(60 * 1024);
    }
    expect(fs.statSync(path.join(pasta, 'assets/marca/og-landing.png')).size).toBeLessThan(300 * 1024);
  });

  it('Como funciona: as 8 telas aprovadas, na ordem do mockup, leves e com alt (DEC-393)', () => {
    const titulos = [...html.matchAll(/<li class="passo-tela" id="passo-(\d)">\s*<h3><span class="passo-numero">Passo \d<\/span>([^<]+)<\/h3>\s*<p>[^<]{10,}<\/p>\s*<div class="passo-moldura">\s*<img src="assets\/app\/passos\/0(\d)\.webp[^"]*" alt="[^"]{10,}"/g)];
    expect(titulos.map((m) => [m[1], m[3], m[2]])).toEqual([
      ['1', '1', 'Escolha o local'],
      ['2', '2', 'Busque pelo nome'],
      ['3', '3', 'Escolha o profissional'],
      ['4', '4', 'Selecione os serviços'],
      ['5', '5', 'Entre na fila'],
      ['6', '6', 'Sua vez chegou'],
      ['7', '7', 'Pague'],
      ['8', '8', 'Avalie'],
    ]);
    for (let n = 1; n <= 8; n++) expect(fs.statSync(path.join(pasta, `assets/app/passos/0${n}.webp`)).size).toBeLessThan(40 * 1024);
    // DEC-436: cada print leva "Passo N" e a descrição; a 8 (mais baixa) cabe inteira na moldura
    const passos = [...html.matchAll(/<span class="passo-numero">Passo (\d)<\/span>[^<]+<\/h3>\s*<p>[^<]{10,}<\/p>/g)];
    expect(passos.map((m) => m[1])).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
    expect(css).toMatch(/#passo-8 img \{\s*object-fit: contain;/);
    // no celular, um print por vez: a tela ocupa a largura toda e o vão esconde a seguinte
    expect(css).toMatch(/\.passo-tela \{\s*flex-basis: 100%;[^}]*scroll-snap-stop: always;/);
    // arrasta para o lado e para em cada tela
    expect(css).toMatch(/\.carrossel-passos \{[^}]*overflow-x: auto;[^}]*scroll-snap-type: x mandatory;/);
    expect(html).not.toContain('Três toques');
  });

  it('rodapé com suporte, termos e privacidade', () => {
    expect(html).toContain('https://suporte.vupth.com/');
    expect(html).toContain('href="https://suporte.vupth.com/termos"');
    expect(html).toContain('href="https://suporte.vupth.com/privacidade"');
  });

  it('a pasta só tem o que a página usa', () => {
    const arquivos: string[] = [];
    const andar = (d: string) => {
      for (const n of fs.readdirSync(path.join(pasta, d))) {
        const r = d ? `${d}/${n}` : n;
        if (fs.statSync(path.join(pasta, r)).isDirectory()) andar(r);
        else arquivos.push(r);
      }
    };
    andar('');
    const tudo = `${html}\n${css}\n${js}\n${proto}\n${protoCss}`;
    for (const f of arquivos) {
      if (f === 'index.html') continue;
      expect([f, tudo.includes(path.basename(f))]).toEqual([f, true]);
    }
  });

  describe('apresentacao.vupth.com (DEC-257/260): a apresentação só no navegador', () => {
    it('na produção o app não serve a apresentação (o App Link cobre app.vupth.com inteiro); só na dev (DEC-428)', () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { previaLiberada } = require('../../../functions/apresentacao/[[rota]].js');
      expect(['app.vupth.com', 'vupth.pages.dev', 'dev.vupth.pages.dev'].map(previaLiberada)).toEqual([false, false, true]);
      expect(fs.existsSync(path.join(raiz, 'public/landing'))).toBe(false);
      const appConfig = fs.readFileSync(path.join(raiz, 'app.config.js'), 'utf8');
      expect(appConfig).not.toMatch(/host:\s*["']vupth\.com["']/);
    });

    it('a raiz leva a /clientes/, os endereços antigos aos novos, e o /baixar à Google Play, como no app', () => {
      const redir = fs.readFileSync(path.join(site, 'public/_redirects'), 'utf8');
      const doApp = fs.readFileSync(path.join(raiz, 'public/_redirects'), 'utf8');
      expect(redir).toMatch(/^\/\s+\/clientes\/\s+302$/m);
      expect(redir).toMatch(/^\/apresentacao\s+\/clientes\/\s+301$/m);
      expect(redir).toMatch(/^\/apresentacao\/\*\s+\/clientes\/:splat\s+301$/m);
      expect(redir).toMatch(/^\/apresentacao\/parceiros\s+\/parceiros\/\s+301$/m);
      expect(redir).toMatch(/^\/apresentacao\/parceiros\/\*\s+\/parceiros\/:splat\s+301$/m);
      // o mais específico vem antes: senão /apresentacao/* engoliria o /apresentacao/parceiros
      expect(redir.indexOf('/apresentacao/parceiros/*')).toBeLessThan(redir.indexOf('/apresentacao/*'));
      const baixar = (t: string) => /^\/baixar\s+(\S+)\s+302$/m.exec(t)?.[1];
      expect(baixar(redir)).toBe(LINK_DA_PLAY);
      expect(baixar(doApp)).toBe(LINK_DA_PLAY);
      expect(redir).not.toMatch(/^\/\*/m);
    });

    it('CSP só da própria origem e sem estilo inline na página', () => {
      // o beacon do Cloudflare Web Analytics (injetado pelo Pages) é o único de fora
      expect(headers).toMatch(/script-src 'self' https:\/\/static\.cloudflareinsights\.com;/);
      expect(headers).toMatch(/connect-src 'self' https:\/\/cloudflareinsights\.com;/);
      // cada arquivo com um Cache-Control só (o Pages junta os blocos que casam na mesma URL)
      const blocos = headers.split(/\n(?=\/)/).filter((b) => b.startsWith('/'));
      const caminhos = blocos.map((b) => b.split('\n')[0].trim());
      expect(new Set(caminhos).size).toBe(caminhos.length);
      expect(blocos.find((b) => b.startsWith('/*'))).not.toMatch(/Cache-Control/);
      expect(headers).toMatch(/\/clientes\/estilo\.css\n  Cache-Control: public, max-age=86400/);
      expect(headers).toMatch(/style-src 'self';/);
      expect(headers).toMatch(/frame-ancestors 'none'/);
      expect(html).not.toMatch(/ style="|<style/);
      expect(proto).not.toMatch(/ style="|<style/);
      // o primeiro bloco (/*) fecha o enquadramento para todo o site
      expect(blocos[0]).toMatch(/frame-ancestors 'none'/);
      expect(blocos[0]).toMatch(/X-Frame-Options: DENY/);
    });

    it('só a demonstração do app pode ser enquadrada, e só pela própria página (landing-cliente-nova)', () => {
      const bloco = headers.split(/\n(?=\/)/).find((b) => b.startsWith('/clientes/prototipo/*'))!;
      expect(bloco).toMatch(/! Content-Security-Policy/);
      expect(bloco).toMatch(/! X-Frame-Options/);
      expect(bloco).toMatch(/X-Frame-Options: SAMEORIGIN/);
      expect(bloco).toMatch(/frame-ancestors 'self'/);
      expect(bloco).not.toMatch(/'unsafe-inline'|frame-ancestors 'none'/);
      expect(bloco).toMatch(/style-src 'self';/);
    });

    it('os ícones que a página pede existem no site', () => {
      const pedidos = [...`${html}\n${proto}`.matchAll(/(?:src|href)="((?:\.\.\/)?assets\/[^"?#]+)/g)].map((m) => m[1]);
      expect(pedidos.length).toBeGreaterThan(5);
      for (const f of pedidos) {
        const arq = f.startsWith('../') ? f.slice(3) : f;
        expect(fs.existsSync(path.join(pasta, arq))).toBe(true);
      }
      for (const f of ['favicon.svg', 'favicon-32.png', 'apple-touch-icon-180.png']) {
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
        expect(fn.ORIGEM_PADRAO).toBe('https://apresentacao.vupth.com/parceiros');
        expect(fn.destino('https://dev.vupth-site.pages.dev/parceiros/', undefined)).toBe(`${fn.ORIGEM_PADRAO}/`);
        expect(fn.destino('https://apresentacao.vupth.com/parceiros/landing.css?v=2', 'https://x.dev/ap/'))
          .toBe('https://x.dev/ap/landing.css?v=2');
      });

      it('não entra em laço: no próprio endereço público, busca direto no Partner (DEC-366)', () => {
        const doPartner = 'https://parceiro.vupth.com/apresentacao/parceiros';
        expect(fn.destino('https://apresentacao.vupth.com/parceiros/', undefined)).toBe(`${doPartner}/`);
        expect(fn.destino('https://apresentacao.vupth.com/parceiros/landing.css?v=2', 'https://apresentacao.vupth.com/parceiros/')).toBe(`${doPartner}/landing.css?v=2`);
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
});
