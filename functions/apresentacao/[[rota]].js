// Prévias para o André aprovar (previa-sair-de-todos-os-aparelhos, 19/12): só em dev.vupth.pages.dev. No app.vupth.com,
// no vupth.pages.dev e nas URLs de cada deploy, 404, mesmo depois do dev → main. O mesmo molde do site/functions/previa.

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
  return new Response(resp.body, { status: resp.status, headers });
}
