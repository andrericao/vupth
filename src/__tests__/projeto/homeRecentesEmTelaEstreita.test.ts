import { readFileSync } from 'fs';
import { join } from 'path';

// O card "Recentes" da Home divide a linha entre o avatar, o nome, a pílula "Repetir" e o X. Em tela estreita o nome
// ficava numa coluna de ~100 px e quebrava em 3 ou 4 linhas curtas ("Rafael / Souza · / Corte na / máquina"), porque a
// coluna era `flex={1}` (base 0): nunca cedia lugar. Agora a linha QUEBRA: o nome pede uma largura mínima e "Repetir"
// e o X, que andam juntos, descem para a linha de baixo. Montar a Home exigiria mockar meia aplicação (ela é mockada em
// todos os testes de tela); a varredura trava a ligação.

const HOME = readFileSync(join(__dirname, '../../screens/Home.tsx'), 'utf8');

describe('o card Recentes da Home em tela estreita', () => {
  it('a linha quebra e o nome pede uma largura mínima, em vez de dividir a linha com os botões', () => {
    expect(HOME).toMatch(/const LARGURA_MINIMA_DO_NOME = 135;/);
    expect(HOME).toMatch(/<HStack bg="\$brandSurface" borderRadius=\{18\} gap=\{14\} p=\{14\} alignItems="center" flexWrap="wrap">/);
    expect(HOME).toMatch(/<VStack flexGrow=\{1\} flexShrink=\{1\} flexBasis=\{LARGURA_MINIMA_DO_NOME\} gap=\{3\}>/);
    // o `flex={1}` (base 0) era o que nunca deixava a linha quebrar
    expect(HOME).not.toMatch(/<VStack flex=\{1\} gap=\{3\}>\s*<Text[^>]*>\s*\{lastVisit\.professionalName\}/);
  });

  it('"Repetir" e o X andam juntos num grupo que vai para a direita (e desce junto)', () => {
    expect(HOME).toMatch(/<HStack gap=\{14\} alignItems="center" marginLeft="auto">[\s\S]*?Repetir[\s\S]*?testID="repetir-fechar"/);
  });

  it('não muda o que o toque faz: o card ainda abre a loja e o X ainda fecha o card', () => {
    expect(HOME).toMatch(/navigation\.navigate\("establishmentDetail", \{\s*establishmentId: lastVisit\.establishmentId,/);
    expect(HOME).toMatch(/onPress=\{repetirFechado\.fechar\}/);
  });
});
