// apresentacao.vupth.com/parceiros (DEC-257/260): a página do Partner mora no repositório dele; aqui o site
// a busca na origem do Partner e a entrega sem trocar o endereço da barra.
// ORIGEM_PARCEIROS (variável do projeto no Pages) troca a origem sem mexer no código; no preview da dev,
// https://dev.vupth-partner.pages.dev/apresentacao/parceiros. O CSP da página do Partner vem junto na resposta.
export const ORIGEM_PADRAO = 'https://apresentacao.vupth.com/parceiros';
// De onde a página vem de verdade. A origem padrão (DEC-366) é o endereço público, que é este mesmo site: buscar nele
// daqui seria o site chamando a si mesmo, em laço. Nesse caso a busca vai direto ao Partner.
export const ORIGEM_DO_PARTNER = 'https://parceiro.vupth.com/apresentacao/parceiros';

export function destino(url, origem) {
  const u = new URL(url);
  const pedida = origem || ORIGEM_PADRAO;
  const base = (new URL(pedida).host === u.host ? ORIGEM_DO_PARTNER : pedida).replace(/\/+$/, '');
  const resto = u.pathname.replace(/^\/parceiros\/?/, '');
  return `${base}/${resto}${u.search}`;
}

export async function onRequest(context) {
  const { request, env } = context;
  const u = new URL(request.url);
  // /parceiros → /parceiros/, para os caminhos relativos da página resolverem aqui.
  if (u.pathname === '/parceiros') {
    return Response.redirect(`${u.origin}/parceiros/${u.search}`, 301);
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
