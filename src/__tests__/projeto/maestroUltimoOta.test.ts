import fs from "fs";
import path from "path";

// maestro-emergencia (DEC-203, 14/11): com o guarda do OTA bloqueando, a 00 confere o ultimo OTA publicado,
// nao a ponta da dev (que nunca chega ao aparelho sem build novo; bateria 2026-11-14_064741 estourou os 600 s).
const ROOT = path.resolve(__dirname, "../../..");
const bateria = fs.readFileSync(path.join(ROOT, ".maestro/bateria.sh"), "utf8");
const ultimo = fs.readFileSync(path.join(ROOT, ".maestro/ultimo-ota.sh"), "utf8");

describe("bateria.sh confere o ultimo OTA publicado quando o guarda bloqueia", () => {
  const bloco = bateria.slice(bateria.indexOf('AVISO_OTA=""'), bateria.indexOf('COMMIT_ACEITOS="$COMMIT"'));

  it("roda o guarda e, bloqueado, troca o esperado pelo ultimo OTA", () => {
    expect(bloco).toContain("tools/guardaOta.js");
    expect(bloco).toContain('OTA=$(bash "$DIR/ultimo-ota.sh" \"$CANAL\")');
    expect(bloco).toContain('COMMIT="$OTA"');
  });

  it("sem o ultimo OTA, para na hora em vez de gastar o prazo da 00", () => {
    expect(bloco).toMatch(/if \[ -z "\$OTA" \]; then[\s\S]*exit 4/);
  });

  it("o aviso vai ao relatorio da rodada", () => {
    expect(bateria).toContain('[ -n "$AVISO_OTA" ] && echo "$AVISO_OTA" >> "$RODADA/relatorio.txt"');
  });

  it("o esperado e decidido antes da lista de commits aceitos", () => {
    expect(bateria.indexOf('COMMIT="$OTA"')).toBeLessThan(bateria.indexOf('COMMIT_ACEITOS="$COMMIT"'));
  });
});

describe("ultimo-ota.sh", () => {
  it("le o canal no EAS e devolve o commit de 8 letras do android", () => {
    expect(ultimo).toContain('update:list --branch "${1:-preview}" --limit 1 --json');
    expect(ultimo).toContain("update:view");
    expect(ultimo).toContain('x.platform==="android"');
    expect(ultimo).toContain(".slice(0,8)");
  });
});
