import { useState, type ComponentProps } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import { Text } from "@gluestack-ui/themed";

import { ehNavegador } from "@utils/ehNavegador";

// Texto grande de UMA linha que encolhe para caber, em vez de quebrar no meio da palavra ("Calculand" / "o...").
//
// No aparelho o React Native faz isso sozinho (`adjustsFontSizeToFit`). O react-native-web 0.21 IGNORA essa prop,
// entao na web o texto quebrava: o card verde da Home, numa tela estreita, mostrava "Calculand" e "o...". Aqui a web
// mede um texto fantasma (mesmo estilo, sem quebra de linha, invisivel) e escala a fonte do texto de verdade pela
// razao entre a largura que sobra e a que o texto pede, sem passar de `escalaMinima`.

/** Quanto a fonte pode encolher: abaixo disso o texto fica pequeno demais e passa a ser cortado com reticencias. */
export const ESCALA_MINIMA = 0.5;

/**
 * Que fracao do tamanho original cabe. 1 quando ja cabe (ou enquanto nada foi medido); nunca abaixo de `minima`.
 * Arredonda para BAIXO em centesimos: arredondar para cima deixaria o texto 1 px alem da coluna.
 */
export function escalaQueCabe(disponivel: number, natural: number, minima: number = ESCALA_MINIMA): number {
  if (!(disponivel > 0) || !(natural > 0) || natural <= disponivel) return 1;
  return Math.max(minima, Math.floor((disponivel / natural) * 100) / 100);
}

type Props = Omit<ComponentProps<typeof Text>, "fontSize" | "lineHeight" | "numberOfLines"> & {
  /** O tamanho cheio, ja com o ajuste de fonte da pessoa (`fs(46)`): o texto encolhe a partir dele. */
  fontSize: number;
  lineHeight: number;
  escalaMinima?: number;
};

// `whiteSpace` e CSS da web: o RN nao o tipa, mas o react-native-web o repassa.
const FANTASMA = { position: "absolute", opacity: 0, whiteSpace: "nowrap" } as never;

export function TextoQueCabe({ fontSize, lineHeight, escalaMinima = ESCALA_MINIMA, children, ...resto }: Props) {
  const [disponivel, setDisponivel] = useState(0);
  const [natural, setNatural] = useState(0);

  if (!ehNavegador()) {
    return (
      <Text {...resto} fontSize={fontSize} lineHeight={lineHeight} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={escalaMinima}>
        {children}
      </Text>
    );
  }

  const escala = escalaQueCabe(disponivel, natural, escalaMinima);
  const { testID: _testID, ...paraOFantasma } = resto;
  return (
    <View style={{ alignSelf: "stretch" }} onLayout={(e: LayoutChangeEvent) => setDisponivel(e.nativeEvent.layout.width)}>
      {/* O fantasma nao e conteudo: fora do leitor de tela e do toque, e sem o testID do texto de verdade. */}
      <Text
        {...paraOFantasma}
        fontSize={fontSize}
        lineHeight={lineHeight}
        style={FANTASMA}
        pointerEvents="none"
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        onLayout={(e: LayoutChangeEvent) => setNatural(e.nativeEvent.layout.width)}
      >
        {children}
      </Text>
      <Text {...resto} fontSize={Math.floor(fontSize * escala)} lineHeight={Math.ceil(lineHeight * escala)} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}
