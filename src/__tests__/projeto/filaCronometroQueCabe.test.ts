import { readFileSync } from 'fs';
import { join } from 'path';

// O cronômetro da tela da fila (mm:ss, 84 px, e "Calculando..." antes da previsão) usava `adjustsFontSizeToFit`, que o
// React Native faz no aparelho e o react-native-web 0.21 IGNORA: na web, com a tela no mínimo e a letra no maior
// passo, o texto passava da coluna e era cortado ("23:4…"). O TextoQueCabe faz o ajuste nas duas plataformas (o
// comportamento dele está em components/TextoQueCabe.test.tsx). Montar a tela exigiria mockar meia aplicação; a
// varredura trava a ligação.

const FILA = readFileSync(join(__dirname, '../../screens/QueueStatus.tsx'), 'utf8');

describe('o cronômetro da tela da fila', () => {
  it('é um TextoQueCabe, centralizado, com o mesmo testID de antes', () => {
    expect(FILA).toMatch(/import \{ TextoQueCabe \} from "@components\/TextoQueCabe";/);
    expect(FILA).toMatch(/<TextoQueCabe[^>]*textAlign="center"[^>]*testID="queue-time"/s);
  });

  it('não sobra o ajuste que só o aparelho faz', () => {
    expect(FILA).not.toMatch(/adjustsFontSizeToFit/);
    expect(FILA).not.toMatch(/minimumFontScale/);
  });

  it('guarda os tamanhos de antes: 30 px em "Calculando..." e 84 px com o cronômetro, com a mesma entrelinha', () => {
    expect(FILA).toMatch(/<TextoQueCabe[^>]*fontSize=\{fs\(segundosAteAVez == null \? 30 : 84\)\}[^>]*lineHeight=\{fs\(segundosAteAVez == null \? 34 : 88\)\}/s);
  });

  it('o "Agora" do card não perde a perna do g: a entrelinha acompanha o tamanho da letra', () => {
    expect(FILA).toMatch(/<Heading[^>]*fontSize="\$4xl"[^>]*lineHeight="\$4xl"[^>]*testID="queue-time"/s);
  });
});
