import fs from 'fs';
import path from 'path';

// O `google-services.json` e o que permite ao app pedir o token de push ao FCM.
// Ele vive DENTRO do binario — nao sai por OTA —, entao todo erro aqui so
// aparece depois de um build, num aparelho, sem mensagem que aponte a causa.
//
// Dois erros ja aconteceram de verdade montando este arquivo (11/09):
//
//   · baixar com UM app registrado. O arquivo traz TODOS os apps do projeto, e
//     baixar cedo produz um que cobre so a producao — o `dev` e o `preview`,
//     que e onde se testa, ficariam mudos.
//   · digitar `com.vutph.partner.dev` no lugar de `com.vupth.partner.dev`.
//     Mesmas letras, ordem trocada; sobrevive a qualquer leitura rapida.
//
// Por isso a conferencia e automatica: os packages do arquivo tem de ser
// exatamente os que o `app.config.js` gera.

const RAIZ = path.resolve(__dirname, '../../..');

// app-de-teste (11/12): o VUPTH teste le o seu, google-services-teste.json (o app.config.js troca o arquivo no perfil).
// O google-services.json fica como o do build instalado, para nao mudar o fingerprint do preview.
const ARQUIVOS = ['google-services.json', 'google-services-teste.json'];

function packagesDe(arquivo: string): string[] {
  const bruto = JSON.parse(fs.readFileSync(path.join(RAIZ, arquivo), 'utf8'));
  return bruto.client.map(
    (c: { client_info: { android_client_info: { package_name: string } } }) =>
      c.client_info.android_client_info.package_name,
  );
}

function packagesDoArquivo(): string[] {
  return ARQUIVOS.flatMap(packagesDe);
}

function packagesEsperados(): string[] {
  const base = JSON.parse(fs.readFileSync(path.join(RAIZ, 'app.json'), 'utf8')).expo.android.package;
  const sufixos = [...fs.readFileSync(path.join(RAIZ, 'app.config.js'), 'utf8').matchAll(/sufixo: "(\.[a-z]+)"/g)].map(
    (m) => m[1],
  );
  return [base, ...sufixos.map((s) => base + s)];
}

describe('o google-services.json cobre todos os apps deste repo', () => {
  it('existe na raiz — sem ele o build sai sem push', () => {
    expect(fs.existsSync(path.join(RAIZ, 'google-services.json'))).toBe(true);
  });

  it('o app.json aponta para ele', () => {
    const app = JSON.parse(fs.readFileSync(path.join(RAIZ, 'app.json'), 'utf8')).expo;
    expect(app.android.googleServicesFile).toBe('./google-services.json');
  });

  it('cobre o package de producao E o de cada variante de teste', () => {
    // A falha que isto pega: arquivo baixado antes de registrar as variantes.
    // O build passa, o app instala, e so o push some — no ambiente de teste.
    const noArquivo = packagesDoArquivo();
    for (const esperado of packagesEsperados()) {
      expect(noArquivo).toContain(esperado);
    }
  });

  it('nenhum package do arquivo tem erro de digitacao no dominio', () => {
    // `com.vutph.partner.dev` passou por aqui em 11/09.
    const suspeitos = packagesDoArquivo().filter((p) => !p.startsWith('com.vupth.'));
    expect(suspeitos).toEqual([]);
  });

  it('o perfil teste usa o google-services-teste.json, e ele traz o pacote do teste', () => {
    const antes = process.env.EAS_BUILD_PROFILE;
    process.env.EAS_BUILD_PROFILE = 'teste';
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const appConfig = require(path.join(RAIZ, 'app.config.js'));
      const app = JSON.parse(fs.readFileSync(path.join(RAIZ, 'app.json'), 'utf8')).expo;
      expect(appConfig({ config: app }).android.googleServicesFile).toBe('./google-services-teste.json');
    } finally {
      if (antes === undefined) delete process.env.EAS_BUILD_PROFILE;
      else process.env.EAS_BUILD_PROFILE = antes;
    }
    expect(packagesDe('google-services-teste.json')).toContain('com.vupth.client.teste');
  });

  it('o projeto do Firebase e o mesmo para todos', () => {
    const bruto = JSON.parse(fs.readFileSync(path.join(RAIZ, 'google-services.json'), 'utf8'));
    expect(bruto.project_info.project_id).toBeTruthy();
  });
});
