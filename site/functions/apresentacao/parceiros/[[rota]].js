// vupth.com/apresentacao/parceiros (DEC-257): a página do Partner mora no repositório dele; aqui o vupth.com
// a busca na origem do Partner e a entrega sem trocar o endereço da barra.
// ORIGEM_PARCEIROS (variável do projeto no Pages) troca a origem sem mexer no código; no preview da dev,
// https://dev.vupth-partner.pages.dev/apresentacao/parceiros. O CSP da página do Partner vem junto na resposta.
export const ORIGEM_PADRAO = 'https://parceiro.vupth.com/apresentacao/parceiros';

export function destino(url, origem) {
  const base = (origem || ORIGEM_PADRAO).replace(/\/+$/, '');
  const u = new URL(url);
  const resto = u.pathname.replace(/^\/apresentacao\/parceiros\/?/, '');
  return `${base}/${resto}${u.search}`;
}

export async function onRequest(context) {
  const { request, env } = context;
  const u = new URL(request.url);
  // /apresentacao/parceiros → /apresentacao/parceiros/, para os caminhos relativos da página resolverem aqui.
  if (u.pathname === '/apresentacao/parceiros') {
    return Response.redirect(`${u.origin}/apresentacao/parceiros/${u.search}`, 301);
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Método não permitido', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const resp = await fetch(destino(request.url, env && env.ORIGEM_PARCEIROS), {
    method: request.method,
    headers: { Accept: request.headers.get('Accept') || '*/*' },
    redirect: 'follow',
  });
  const headers = new Headers(resp.headers);
  headers.delete('set-cookie');
  return new Response(resp.body, { status: resp.status, headers });
}
