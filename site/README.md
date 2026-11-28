# vupth.com — apresentações (DEC-257)

Projeto do Cloudflare Pages só para o domínio raiz. Nenhum app captura `vupth.com`, então a apresentação nunca abre dentro do app.

- `public/apresentacao/`: a página do cliente (`vupth.com/apresentacao`). A raiz `/` leva para ela.
- `functions/apresentacao/parceiros/`: busca a página do Partner (repositório dele) e a serve em `vupth.com/apresentacao/parceiros`.
- `public/apresentacao/config.js`: links do Play, do navegador e do parceiro.

Pages: diretório raiz `site`, saída `public`, sem comando de build.
