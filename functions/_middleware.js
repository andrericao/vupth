// vislumbre-ao-compartilhar (DEC-259, 28/11): o WhatsApp e as redes não rodam JavaScript, então a prévia
// (capa e frase) tem de vir no HTML que o servidor entrega. Esta função do Pages escreve as metatags no
// index.html do app em toda página; no link de loja (/loja/<id>) usa o nome e a foto da loja.
// Nada de dado pessoal: o ?profissional= e o ?ref= do link são ignorados aqui.

export const FRASE = 'Tempo sem fila. Tempo pra vida.';
export const DESCRICAO = 'Garanta sua vez de onde estiver. O app avisa quando está quase na hora, e você chega sem esperar.';
export const TITULO_PADRAO = 'Vupth — Tempo sem fila. Tempo pra vida.';
const CAPA = '/og.png?v=fcd4cda5'; // DEC-268: endereço novo a cada capa nova, para o WhatsApp buscar de novo
const ESPERA_DA_API_MS = 3000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function escapar(t) {
  return String(t)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** O id da loja no caminho /loja/<uuid>, ou null. */
export function idDaLoja(pathname) {
  const m = /^\/loja\/([^/?#]+)\/?$/.exec(pathname);
  return m && UUID.test(m[1]) ? m[1] : null;
}

/** A API pelo endereço: app.vupth.com fala com a produção; o resto (dev, preview) com o staging. */
export function apiDoHost(host, env) {
  if (env && env.API_BASE) return env.API_BASE.replace(/\/+$/, '');
  return host === 'app.vupth.com' ? 'https://api.vupth.com' : 'https://vupth-backend-ia.onrender.com';
}

/** As metatags da prévia. `loja` = { name, urlImage } ou null (capa padrão). */
export function metatags(origem, pathname, loja) {
  const url = `${origem}${pathname}`;
  const comFoto = Boolean(loja && /^https:\/\//.test(loja.urlImage || ''));
  const titulo = loja && loja.name ? `${loja.name} no Vupth` : TITULO_PADRAO;
  const descricao = loja && loja.name ? `${FRASE} Garanta sua vez pelo Vupth.` : DESCRICAO;
  const imagem = comFoto ? loja.urlImage : `${origem}${CAPA}`;
  const t = [
    // app-web-rapido (29/11): o PageSpeed pedia a meta description (SEO 82).
    ['name', 'description', descricao],
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', 'Vupth'],
    ['property', 'og:locale', 'pt_BR'],
    ['property', 'og:title', titulo],
    ['property', 'og:description', descricao],
    ['property', 'og:url', url],
    ['property', 'og:image', imagem],
    ...(comFoto ? [] : [['property', 'og:image:width', '1200'], ['property', 'og:image:height', '630']]),
    ['property', 'og:image:alt', loja && loja.name ? `Foto de ${loja.name}` : `Vupth: ${FRASE}`],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', titulo],
    ['name', 'twitter:description', descricao],
    ['name', 'twitter:image', imagem],
  ];
  return t.map(([attr, nome, valor]) => `<meta ${attr}="${nome}" content="${escapar(valor)}">`).join('\n');
}

/** Põe as metatags antes do </head> e, na loja, troca o <title>. */
export function injetar(html, tags, titulo) {
  let out = html.replace('</head>', `${tags}\n</head>`);
  if (titulo) out = out.replace(/<title>[^<]*<\/title>/, `<title>${escapar(titulo)}</title>`);
  return out;
}

const GUARDA_DA_LOJA_S = 3600; // previa-da-loja-igual (29/11): nome e foto ficam 1 h na borda

/**
 * Nome e foto da loja, e o motivo quando não vem (previa-da-loja-igual, 29/11: o fallback escondia o erro).
 * Motivo: 'cache' | 'api' | 'api-<status>' | 'tempo' | 'erro' | 'sem-nome'. A loja achada fica guardada na
 * borda por 1 h, para o segundo compartilhamento não depender da API acordada.
 */
export async function buscarLoja(api, id, cache) {
  const chave = `${api}/establishment/id/${id}`;
  if (cache) {
    try {
      const guardada = await cache.match(chave);
      if (guardada) return { loja: await guardada.json(), motivo: 'cache' };
    } catch {
      // cache fora: segue para a API
    }
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ESPERA_DA_API_MS);
  try {
    const r = await fetch(chave, { signal: ctrl.signal, headers: { Accept: 'application/json', 'User-Agent': 'vupth-previa' } });
    if (!r.ok) return { loja: null, motivo: `api-${r.status}` };
    const j = await r.json();
    // Só o que é público da loja: nome e foto.
    if (!j || !j.name) return { loja: null, motivo: 'sem-nome' };
    const loja = { name: String(j.name).slice(0, 80), urlImage: j.urlImage || null };
    if (cache) {
      try {
        await cache.put(chave, new Response(JSON.stringify(loja), {
          headers: { 'content-type': 'application/json', 'cache-control': `max-age=${GUARDA_DA_LOJA_S}` },
        }));
      } catch {
        // sem cache, só não guarda
      }
    }
    return { loja, motivo: 'api' };
  } catch (e) {
    return { loja: null, motivo: e && e.name === 'AbortError' ? 'tempo' : 'erro' }; // API dormindo ou fora
  } finally {
    clearTimeout(timer);
  }
}

export async function onRequest(context) {
  const { request, next, env } = context;
  const resp = await next();
  const tipo = resp.headers.get('content-type') || '';
  if (request.method !== 'GET' || resp.status !== 200 || !tipo.includes('text/html')) return resp;

  const u = new URL(request.url);
  if (u.pathname.startsWith('/apresentacao/')) return resp; // a apresentação traz as próprias metatags (DEC-428)
  const id = idDaLoja(u.pathname);
  const cache = typeof caches !== 'undefined' && caches.default ? caches.default : null;
  const { loja, motivo } = id ? await buscarLoja(apiDoHost(u.hostname, env), id, cache) : { loja: null, motivo: null };
  const html = injetar(await resp.text(), metatags(u.origin, u.pathname, loja), loja ? `${loja.name} no Vupth` : null);
  const headers = new Headers(resp.headers);
  headers.delete('content-length');
  // Depuração sem dado pessoal: 'padrao' fora da loja; na loja, 'loja:<motivo>' ou 'capa-padrao:<motivo>'.
  headers.set('x-vupth-previa', !id ? 'padrao' : `${loja ? 'loja' : 'capa-padrao'}:${motivo}`);
  return new Response(html, { status: 200, headers });
}
