// apresentacao-do-client-na-dev (DEC-428, André 19/12): copia site/public/clientes (a página de apresentacao.vupth.com)
// para public/apresentacao, que o app web serve em dev.vupth.pages.dev/apresentacao/, sem login.
// Mudou a página? Rode `node tools/copiar-apresentacao.js` e commite; o teste apresentacaoNaDev falha se esquecer.
// É cópia porque o `expo export` não segue atalho e o script de build entra no fingerprint (mudá-lo bloqueia o OTA).
const fs = require("fs");
const path = require("path");

const RAIZ = path.resolve(__dirname, "..");
const ORIGEM = path.join(RAIZ, "site/public/clientes");
const DESTINO = path.join(RAIZ, "public/apresentacao");
/** Prévias que moram só aqui: a cópia não as apaga. */
const SO_DAQUI = ["sair-de-todos"];

function listar(pasta) {
  return fs
    .readdirSync(pasta, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.relative(pasta, path.join(e.parentPath ?? e.path, e.name)))
    .sort();
}

function copiar(origem = ORIGEM, destino = DESTINO) {
  if (fs.existsSync(destino)) {
    for (const nome of fs.readdirSync(destino)) {
      if (!SO_DAQUI.includes(nome)) fs.rmSync(path.join(destino, nome), { recursive: true });
    }
  }
  fs.cpSync(origem, destino, { recursive: true });
}

module.exports = { ORIGEM, DESTINO, SO_DAQUI, listar, copiar };
if (require.main === module) {
  copiar();
  console.log(`✅ ${listar(ORIGEM).length} arquivos em public/apresentacao`);
}
