import { readFileSync } from 'fs';
import { join } from 'path';

// O card verde da Home ("Calculando...", "Faltam 3", "É a sua vez", o tempo) é um texto de 46 px, extra-negrito, numa
// coluna que divide a linha com o chevron. Em tela estreita ele quebrava no meio da palavra ("Calculand" / "o...").
// Montar a Home exigiria mockar meia aplicação (ela é mockada em todos os testes de tela); a varredura trava a ligação.
// O comportamento do componente, nas duas plataformas, está em components/TextoQueCabe.test.tsx.

const HOME = readFileSync(join(__dirname, '../../screens/Home.tsx'), 'utf8');

describe('o texto grande do card verde da Home', () => {
  it('é um TextoQueCabe (encolhe para caber), não um Text que quebra a palavra', () => {
    expect(HOME).toMatch(/import \{ TextoQueCabe \} from "@components\/TextoQueCabe";/);
    expect(HOME).toMatch(/<TextoQueCabe[^>]*fontSize=\{fs\(46\)\}/s);
    expect(HOME).not.toMatch(/<Text\b[^>]*fontSize=\{fs\(46\)\}/s);
  });

  it('guarda o mesmo tamanho cheio e a mesma entrelinha de antes: só passa a encolher quando não cabe', () => {
    expect(HOME).toMatch(/<TextoQueCabe[^>]*fontSize=\{fs\(46\)\}[^>]*lineHeight=\{fs\(46\)\}/s);
  });
});
