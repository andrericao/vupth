import fs from "fs";
import os from "os";
import path from "path";

// apresentacao-do-client-na-dev (DEC-428): dev.vupth.pages.dev/apresentacao/ é a mesma página de apresentacao.vupth.com.
/* eslint-disable @typescript-eslint/no-require-imports */
const { ORIGEM, DESTINO, SO_DAQUI, listar, copiar } = require("../../../tools/copiar-apresentacao.js");
const rota = require("../../../functions/apresentacao/[[rota]].js");
const mw = require("../../../functions/_middleware.js");
/* eslint-enable @typescript-eslint/no-require-imports */

const CSP = "default-src 'self'; frame-ancestors 'none'; base-uri 'self'";
const pedir = async (caminho: string): Promise<Response> =>
  rota.onRequest({
    request: new Request(`https://dev.vupth.pages.dev${caminho}`),
    next: async () => new Response("ok", { headers: { "Content-Security-Policy": CSP, "X-Frame-Options": "DENY" } }),
  });

describe("apresentação do cliente na dev", () => {
  it("a cópia é igual à página do site (se falhar: node tools/copiar-apresentacao.js)", () => {
    const daqui = listar(DESTINO).filter((f: string) => !SO_DAQUI.includes(f.split(path.sep)[0]));
    expect(daqui).toEqual(listar(ORIGEM));
    const diferentes = daqui.filter((f: string) => !fs.readFileSync(path.join(DESTINO, f)).equals(fs.readFileSync(path.join(ORIGEM, f))));
    expect(diferentes).toEqual([]);
  });

  it("copiar tira o que saiu da página e guarda as prévias", () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "apresentacao-"));
    const [de, para] = [path.join(pasta, "de"), path.join(pasta, "para")];
    for (const d of [de, path.join(para, "sair-de-todos")]) fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(de, "index.html"), "novo");
    fs.writeFileSync(path.join(para, "velho.css"), "x");
    fs.writeFileSync(path.join(para, "sair-de-todos", "index.html"), "previa");
    copiar(de, para);
    expect(listar(para)).toEqual(["index.html", path.join("sair-de-todos", "index.html")]);
    fs.rmSync(pasta, { recursive: true });
  });

  it("só o protótipo pode ser enquadrado, e só pela nossa origem", async () => {
    const proto = await pedir("/apresentacao/prototipo/");
    expect(proto.headers.get("x-frame-options")).toBe("SAMEORIGIN");
    expect(proto.headers.get("content-security-policy")).toContain("frame-ancestors 'self'");
    const pagina = await pedir("/apresentacao/");
    expect(pagina.headers.get("x-frame-options")).toBe("DENY");
    expect(pagina.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  });

  it("o middleware do app não mexe nas metatags da apresentação", async () => {
    const html = "<html><head><title>Apresentação</title></head></html>";
    const next = async () => new Response(html, { status: 200, headers: { "content-type": "text/html" } });
    const r: Response = await mw.onRequest({ request: new Request("https://dev.vupth.pages.dev/apresentacao/"), next, env: {} });
    expect(await r.text()).toBe(html);
  });

  it("“Sou parceiro” leva à produção, e nenhum arquivo é pedido pela raiz do site", () => {
    const html = fs.readFileSync(path.join(DESTINO, "index.html"), "utf8");
    expect(html).toContain('href="https://apresentacao.vupth.com/parceiros"');
    expect(html).not.toMatch(/(src|href)="\/[^/]/);
  });
});
