// previa-da-design (DEC-261): /previa/clientes/ e /previa/parceiros/ mostram ao André o desenho novo da Design
// antes de ele aprovar. Só no preview da dev (dev.vupth-site.pages.dev); em qualquer outro host — o domínio
// apresentacao.vupth.com, o vupth-site.pages.dev e as URLs de cada deploy — responde 404, mesmo depois de um
// merge dev → main. Sempre com noindex.

export function previaLiberada(host) {
  return /^dev\.vupth-site\.pages\.dev$/i.test(host) || /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
}

export async function onRequest(context) {
  const { request, next } = context;
  const host = new URL(request.url).host;
  if (!previaLiberada(host)) {
    return new Response('Não encontrado', {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' },
    });
  }
  const resp = await next();
  const headers = new Headers(resp.headers);
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  headers.set('Cache-Control', 'no-store');
  return new Response(resp.body, { status: resp.status, headers });
}
