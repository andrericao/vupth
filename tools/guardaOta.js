// ota-so-compativel (DEC-152): o guarda que roda ANTES de cada `eas update`.
// Compara o fingerprint nativo do projeto com o do build instalado (fingerprint-do-build.json) e, se mudou, NAO deixa
// publicar: o OTA iria para um app sem o modulo nativo dele (tela branca). Falha fechado: se nao consegue comparar,
// tambem nao publica.
//
// Uso:   node tools/guardaOta.js            (sai 0 = pode publicar; 1 = mudou o nativo; 2 = nao consegui comparar)
// Build novo? Instale-o, gere a base e commite:   node tools/guardaOta.js --atualizar-base <id-do-build>
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ = path.resolve(__dirname, '..');
const BASE = path.join(RAIZ, 'fingerprint-do-build.json');

/** {tipo:chave -> hash} a partir da lista `sources` do @expo/fingerprint. */
function mapaDeFontes(sources) {
  const mapa = {};
  for (const s of sources) {
    mapa[`${s.type}:${s.filePath || s.id || s.name}`] = s.hash;
  }
  return mapa;
}

/** O que mudou entre a base (do build instalado) e o projeto de agora. */
function chavesForaDaPasta(fontes) {
  return Object.keys(fontes || {}).filter((chave) => chave.includes('../'));
}

function diferencas(base, atual) {
  const mudou = [];
  for (const k of Object.keys(atual)) {
    if (!(k in base)) mudou.push(`novo: ${k}`);
    else if (base[k] !== atual[k]) mudou.push(`mudou: ${k}`);
  }
  for (const k of Object.keys(base)) if (!(k in atual)) mudou.push(`saiu: ${k}`);
  return mudou.sort();
}

// O que muda sem tocar no app instalado: o eas.json so configura os PROXIMOS builds (perfis, canais). Sem isto,
// acrescentar um perfil (app-de-teste, 11/12) parava o OTA da dev ate um build novo do preview.
const FORA_DO_BINARIO = ['file:eas.json'];

/** Decide: { ok, motivo, mudancas }. Falha fechado em qualquer entrada invalida. */
function decidir(base, atualFingerprint) {
  if (!base || typeof base.hash !== 'string' || !base.fontes) {
    return { ok: false, codigo: 2, motivo: 'sem base do build (fingerprint-do-build.json invalido ou ausente)', mudancas: [] };
  }
  if (!atualFingerprint || typeof atualFingerprint.hash !== 'string' || !Array.isArray(atualFingerprint.sources)) {
    return { ok: false, codigo: 2, motivo: 'nao consegui gerar o fingerprint do projeto', mudancas: [] };
  }
  if (atualFingerprint.hash === base.hash) return { ok: true, codigo: 0, motivo: 'o nativo e o mesmo do build instalado', mudancas: [] };
  const mudancas = diferencas(base.fontes, mapaDeFontes(atualFingerprint.sources));
  if (mudancas.length > 0 && mudancas.every((m) => FORA_DO_BINARIO.includes(m.replace(/^\w+: /, '')))) {
    return { ok: true, codigo: 0, motivo: `so mudou o que nao vai no app instalado (${mudancas.join(', ')})`, mudancas };
  }
  return {
    ok: false,
    codigo: 1,
    motivo: 'o projeto nativo mudou desde o build instalado: o OTA NAO sera publicado, falta um build novo',
    mudancas,
  };
}

function gerarFingerprint() {
  const bin = path.join(RAIZ, 'node_modules', '.bin', 'fingerprint');
  const saida = execFileSync(bin, ['fingerprint:generate', '--platform', 'android'], { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return JSON.parse(saida);
}

function principal(argv) {
  try {
    if (argv[0] === '--atualizar-base') {
      const fp = gerarFingerprint();
      const base = { hash: fp.hash, buildId: argv[1] || null, geradoEm: new Date().toISOString(), fontes: mapaDeFontes(fp.sources) };
      // #260 (12/12): gerada num worktree com o node_modules em link, a base saiu com "dir:../vupth/node_modules/…" e o CI
      // bloqueava todo OTA. Recusa a base com caminho para fora da pasta: gere numa pasta com o node_modules de verdade.
      const fora = chavesForaDaPasta(base.fontes);
      if (fora.length) {
        console.error(`base NAO gravada: caminho fora da pasta (node_modules em link?): ${fora.slice(0, 3).join(', ')}`);
        return 2;
      }
      fs.writeFileSync(BASE, JSON.stringify(base, null, 2) + '\n');
      console.log(`base gravada: ${fp.hash} (build ${base.buildId ?? '?'})`);
      return 0;
    }
    let base = null;
    try {
      base = JSON.parse(fs.readFileSync(BASE, 'utf8'));
    } catch {
      base = null;
    }
    let fp = null;
    try {
      fp = gerarFingerprint();
    } catch {
      fp = null;
    }
    const r = decidir(base, fp);
    if (r.ok) console.log(`OK: ${r.motivo}.`);
    else {
      console.error(`BLOQUEADO: ${r.motivo}.`);
      for (const m of r.mudancas) console.error(`  - ${m}`);
    }
    return r.codigo;
  } catch (e) {
    console.error(`BLOQUEADO: erro inesperado (${e && e.message}).`);
    return 2;
  }
}

module.exports = { mapaDeFontes, diferencas, decidir, chavesForaDaPasta };
if (require.main === module) process.exit(principal(process.argv.slice(2)));
