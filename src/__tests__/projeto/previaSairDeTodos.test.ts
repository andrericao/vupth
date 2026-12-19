import fs from "fs";
import path from "path";

import { coresDoTema, veuDoTema, type NomeDeCor, type Tema } from "@domain/tema";

// previa-sair-de-todos-os-aparelhos (André, 19/12): a página de prévia é só visual, usa os tokens e não vai à produção.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const rota = require("../../../functions/apresentacao/[[rota]].js");
const PASTA = path.resolve(__dirname, "../../../public/apresentacao/sair-de-todos");
const ler = (f: string) => fs.readFileSync(path.join(PASTA, f), "utf8");

describe("prévia: sair de todos os aparelhos", () => {
  it.each([
    ["https://dev.vupth.pages.dev", 200],
    ["https://app.vupth.com", 404],
    ["https://vupth.pages.dev", 404],
    ["https://1a2b3c4d.vupth.pages.dev", 404],
    ["https://dev.vupth.pages.dev.outro.com", 404],
  ])("em %s responde %i, sempre sem indexar", async (origem, status) => {
    const next = jest.fn(async () => new Response("<html></html>", { status: 200 }));
    const r: Response = await rota.onRequest({ request: new Request(`${origem}/apresentacao/sair-de-todos/`), next });
    expect(r.status).toBe(status);
    expect(r.headers.get("x-robots-tag")).toContain("noindex");
    expect(next).toHaveBeenCalledTimes(status === 200 ? 1 : 0);
  });

  it.each(["claro", "escuro"] as Tema[])("as cores do tema %s são as do tokens.json", (tema) => {
    const css = ler("previa.css");
    const bloco = (tema === "claro" ? /:root \{([^}]*)\}/ : /\[data-tema="escuro"\] \{([^}]*)\}/).exec(css)![1];
    const vars = [...bloco.matchAll(/--(\w+): ([^;]+);/g)];
    expect(vars.length).toBeGreaterThan(8);
    for (const [, nome, valor] of vars) expect([nome, valor]).toEqual([nome, nome === "veu" ? veuDoTema(tema) : coresDoTema(tema)[nome as NomeDeCor]]);
    expect(css.replace(/(:root|\[data-tema="escuro"\]) \{[^}]*\}/g, "")).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
  });

  it("os textos são os da DEC-430", () => {
    for (const texto of ["Sair de todos os aparelhos?", "Sai dos outros aparelhos; este continua conectado.", "Sair de todos", "Manter os outros", "Os outros aparelhos saíram da conta.", "Senha atualizada", "E-mail atualizado"]) {
      expect(ler("previa.js")).toContain(`'${texto}'`);
    }
  });

  it("o fluxo do Maestro passa pelos dois campos e pelos dois temas, com um print por passo", () => {
    const fluxo = (f: string) => fs.readFileSync(path.resolve(__dirname, "../../../.maestro/web", f), "utf8");
    const principal = fluxo("02_previa_sair_de_todos.yaml");
    const casos = [...principal.matchAll(/CAMPO: "(\w+)"\n\s+TEMA: "(\w+)"/g)].map((m) => `${m[1]}-${m[2]}`);
    expect(casos.sort()).toEqual(["email-claro", "email-escuro", "senha-claro", "senha-escuro"]);
    const passo = fluxo("previa_sair_de_todos_um_caso.yaml");
    expect(passo.match(/takeScreenshot/g)).toHaveLength(4);
    for (const texto of ["Sair de todos os aparelhos\\\\?", "Os outros aparelhos saíram da conta.", "Os outros aparelhos continuam conectados."]) expect(passo).toContain(texto);
  });

  it("não chama o servidor, não guarda nada e não deixa digitar senha", () => {
    expect(ler("previa.js")).not.toMatch(/fetch|XMLHttpRequest|sendBeacon|WebSocket|Storage|cookie/);
    const html = ler("index.html");
    const campos = html.match(/<input[^>]*>/g)!;
    expect(campos).toHaveLength(4);
    for (const c of campos) expect(c).toContain("readonly");
    // O CSP do app só aceita script da própria origem: nada em linha.
    expect(html.match(/<script[^>]*>/g)).toEqual(['<script src="previa.js">']);
  });
});
