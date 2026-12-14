# apresentacao.vupth.com — apresentações (DEC-257/260)

Projeto do Cloudflare Pages (`vupth-site`) só para as apresentações. Nenhum App Link cobre este host, então a apresentação nunca abre dentro do app.

- `public/clientes/`: a página do cliente (`apresentacao.vupth.com/clientes`), a da Design de 30/11 (`vupth-docs/landing-page-client-1`). A raiz `/` leva para ela. `prototipo/` é a demonstração do app no iframe: o único caminho que pode ser enquadrado, e só pela própria origem (`_headers`).
- `functions/parceiros/`: busca a página do Partner (repositório dele, `ORIGEM_PARCEIROS`) e a serve em `apresentacao.vupth.com/parceiros`.
- `public/clientes/config.js`: marca o iPhone antes do primeiro desenho (DEC-269).
- Mudou um css/js? Atualize o `?v=<hash>` no `index.html` (o teste `landingPage.test.ts` diz o hash certo).
- `public/_redirects`: os endereços antigos `/apresentacao…` levam aos novos.

Pages: diretório raiz `site`, saída `public`, sem comando de build.
