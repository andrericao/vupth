import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';

// espera-que-imprime-a-tela (noite de 27/12): dentro do waitFor, `expect(queryBy…()).toBeNull()` que ainda não passou
// escreve a árvore inteira da tela na mensagem de erro. Medido: 3 a 4 s por checagem, e o waitFor desiste em 1 s. O teste
// só passava quando a tela já tinha saído na primeira checagem. O jeito certo: `expect(!!queryBy…()).toBe(false)`.

const TESTES = join(__dirname, '..');
const arquivos = (pasta: string): string[] =>
  readdirSync(pasta, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? arquivos(join(pasta, e.name)) : /\.test\.tsx?$/.test(e.name) ? [join(pasta, e.name)] : [],
  );

/** O texto de cada waitFor(…), com os parênteses casados. */
function esperas(codigo: string): string[] {
  return [...codigo.matchAll(/waitFor\(/g)].map((m) => {
    let abertos = 0;
    let fim = m.index + m[0].length - 1;
    do {
      if (codigo[fim] === '(') abertos++;
      if (codigo[fim] === ')') abertos--;
      fim++;
    } while (abertos > 0 && fim < codigo.length);
    return codigo.slice(m.index, fim);
  });
}

const IMPRIME = /expect\(\s*(?:\w+\.)?query\w+\([^;]*?\)\s*,?\s*\)\s*\.(?:toBeNull|toBeFalsy|toBeUndefined|not\.\w+)\(/;
const imprimeATela = (codigo: string) => esperas(codigo).filter((e) => IMPRIME.test(e));

describe('nenhum waitFor espera uma tela sumir imprimindo a árvore dela', () => {
  it('reconhece a forma lenta e deixa passar a rápida', () => {
    const lenta = ["await waitFor(() => expect(queryByTestId('x')).", 'toBeNull());'].join('');
    expect(imprimeATela(lenta)).toHaveLength(1);
    expect(imprimeATela(lenta.replace('queryBy', 'tela.queryBy'))).toHaveLength(1);
    expect(imprimeATela("await waitFor(() => expect(!!queryByTestId('x')).toBe(false));")).toHaveLength(0);
  });

  it('nos testes do projeto', () => {
    const achados = arquivos(TESTES)
      .filter((a) => a !== __filename)
      .flatMap((a) => imprimeATela(readFileSync(a, 'utf-8')).map((e) => `${relative(TESTES, a)}: ${e}`));
    expect(achados).toEqual([]);
  });
});
