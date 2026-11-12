import fs from "fs";
import path from "path";

// rodape-colado-no-botao (CLI-3; no Partner, f2e4031): o botao desenhava 54 dentro de uma caixa de 48 e invadia o
// respiro de baixo do card. No Client o Button so tem altura MINIMA (54) e ninguem crava a altura dele nem a do pai
// imediato; este teste trava as duas coisas para o rodape nao colar.
const ROOT = path.resolve(__dirname, "../..");

function arquivos(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "__tests__" ? [] : arquivos(p);
    return p.endsWith(".tsx") ? [p] : [];
  });
}

describe("rodape-colado-no-botao", () => {
  it("o Button tem altura mínima, não cravada", () => {
    const botao = fs.readFileSync(path.join(ROOT, "components/Button.tsx"), "utf8");
    expect(botao).toContain("minHeight: 54");
    // bateria 10/11 09:27 (16.00e): sem `h` nenhum, o tamanho md do Gluestack cravava 40 por baixo dos 54 e o
    // Cancelar saia da caixa. O unico `h` aceito e o "auto", que tira essa altura do tema.
    expect(botao).toContain('h="auto"');
    expect(botao).not.toMatch(/\bh=(?!"auto")["{]/);
    expect(botao).not.toMatch(/\bheight:\s*\d/);
  });

  it("nenhuma tela crava a altura do Button nem a do pai logo acima dele", () => {
    const problemas: string[] = [];
    for (const f of arquivos(ROOT)) {
      const texto = fs.readFileSync(f, "utf8");
      for (const m of texto.matchAll(/<Button\b([\s\S]*?)\/>/g)) {
        if (/\b(h|height|maxH|maxHeight)=/.test(m[1])) problemas.push(`${path.relative(ROOT, f)}: Button com altura`);
      }
      const linhas = texto.split("\n");
      linhas.forEach((l, i) => {
        if (!/<Button\b/.test(l)) return;
        for (let j = Math.max(0, i - 6); j < i; j++) {
          if (/\b(h|height)=["{]\$?\d/.test(linhas[j])) problemas.push(`${path.relative(ROOT, f)}:${j + 1}: pai com altura`);
        }
      });
    }
    expect(problemas).toEqual([]);
  });
});
