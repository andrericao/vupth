import fs from "fs";
import path from "path";

import { channelVerdict } from "@domain/ws/diagnostics";

// ws-ainda-conectando (PR #271): a etapa 47 abre a fila e confere, no diagnóstico, que o CONNECTED foi lido.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("etapa 47: tempo real conectado", () => {
  const etapa = ler(".maestro/etapas/47_tempo_real_conectado.yaml");

  it("só passa com o CONNECTED lido e o canal pessoal identificado", () => {
    const passa = new RegExp(`^${/visible: "(Conectado.*)"/.exec(etapa)![1]}$`);
    const reprova = new RegExp(`^${/text: "(\(Conectando.*)"/.exec(etapa)![1].replace(/\\\\/g, "\\")}$`);
    const info = (extra: object) => ({ authenticated: true, userName: "a@b.com", serverSendsMs: 20000, ...extra }) as Parameters<typeof channelVerdict>[2];
    const texto = (...a: [Parameters<typeof channelVerdict>[1], Parameters<typeof channelVerdict>[2]]) => channelVerdict("personal", ...a).message;

    expect(texto("connected", info({}))).toMatch(passa);
    expect(texto("connected", info({ serverSendsMs: 0 }))).toMatch(passa);
    for (const ruim of [texto("connecting", null), texto("connected", null), texto("error", null), texto("connected", info({ authenticated: false }))]) {
      expect(ruim).not.toMatch(passa);
      expect(ruim).toMatch(reprova);
    }
  });

  it("os ids existem nas telas, e a etapa roda na bateria completa", () => {
    expect(ler("src/screens/Sistema.tsx")).toContain('testID="version-line"');
    expect(ler("src/components/WsDiagnostics.tsx")).toContain('testID="ws-diagnostics"');
    expect(ler(".maestro/bateria.sh")).toMatch(/ETAPAS_PADRAO="[^"]*\b47\b/);
  });
});
