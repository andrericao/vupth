# apresentacao.vupth.com — apresentações (DEC-257/260)

Projeto do Cloudflare Pages (`vupth-site`) só para as apresentações. Nenhum App Link cobre este host, então a apresentação nunca abre dentro do app.

- `public/clientes/`: a página do cliente (`apresentacao.vupth.com/clientes`). A raiz `/` leva para ela.
- `functions/parceiros/`: busca a página do Partner (repositório dele, `ORIGEM_PARCEIROS`) e a serve em `apresentacao.vupth.com/parceiros`.
- `public/clientes/config.js`: links do Play, do navegador e do parceiro.
- `public/_redirects`: os endereços antigos `/apresentacao…` levam aos novos.

Pages: diretório raiz `site`, saída `public`, sem comando de build.
