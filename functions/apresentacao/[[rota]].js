// apresentacao-do-client-na-dev (DEC-428, André 19/12): a apresentação do cliente e as prévias para ele aprovar, sem
// login, só em dev.vupth.pages.dev. No app.vupth.com, no vupth.pages.dev e nas URLs de cada deploy, 404, mesmo depois
// do dev → main: a da produção mora em apresentacao.vupth.com. O mesmo molde do site/functions/previa.

export function previaLiberada(host) {
  return /^dev\.vupth\.pages\.dev$/i.test(host) || /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
}

export async function onRequest({ request, next }) {
  if (!previaLiberada(new URL(request.url).host)) {
    return new Response('Não encontrado', {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' },
    });
  }
  const resp = await next();
  const headers = new Headers(resp.headers);
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  headers.set('Cache-Control', 'no-store');
  // A demonstração do app roda num iframe da própria página: só ela pode ser enquadrada, e só pela nossa origem.
  if (new URL(request.url).pathname.startsWith('/apresentacao/prototipo/')) {
    headers.set('X-Frame-Options', 'SAMEORIGIN');
    const csp = headers.get('Content-Security-Policy');
    if (csp) headers.set('Content-Security-Policy', csp.replace("frame-ancestors 'none'", "frame-ancestors 'self'"));
  }
  return new Response(resp.body, { status: resp.status, headers });
}
