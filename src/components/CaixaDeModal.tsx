import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { Keyboard, ScrollView } from "react-native";
import { VStack, Box } from "@gluestack-ui/themed";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { floatingShadow } from "@utils/styles";
import { useTema } from "@hooks/useTema";

type Props = {
  /** O miolo (título, texto, campos): rola quando não cabe. */
  children: ReactNode;
  /** Os botões: ficam fixos no pé da caixa e aparecem sempre, mesmo com a fonte ampliada. */
  rodape?: ReactNode;
  raio?: "card" | "hero";
  /** O vão entre os itens do miolo, em px. */
  gap?: number;
  testID?: string;
  rolagemTestID?: string;
  rodapeTestID?: string;
};

const PADDING = 24;

/**
 * modais-padding-e-rodape (André, 24/10): a caixa base de todos os modais do app. Antes cada modal
 * montava a sua e a frase sumia e o "Cancelar" ficava cortado com tela pequena ou fonte ampliada.
 * Padrão: o véu cobre a tela com 24 px de margem; a caixa tem no máximo a altura que o Modal
 * realmente tem (100% do contêiner, não 90% da janela: no Android com barras do sistema o Modal é
 * menor que a janela); só o miolo rola, com 24 px de padding; os botões ficam no rodapé, fora da
 * rolagem, com 24 px embaixo. Altura cravada nunca: o app honra o ajuste de fonte (DS4).
 *
 * reportar-problema-cancelar-cortado (André, 24/10, regressao): com o TECLADO aberto a caixa cai pela
 * metade da tela e o rodape (Enviar e Cancelar) tomava o lugar do campo. Com o teclado aberto o layout
 * fica compacto: a caixa sobe para o topo, o padding encolhe (24 para 16 no miolo, 12 no rodape) e o
 * toque no campo nao fecha o teclado nem os botoes. O campo de texto tem a propria altura minima.
 *
 * cancelar-cortado-no-agendar (André, 03/11, reprovou 20253c1d): no SDK 54 (RN 0.81) o Android e
 * edge-to-edge e o Modal desenha por baixo das barras do sistema. Num modal alto (Agendar), o pe da caixa
 * caia embaixo da barra de navegacao: a borda sumia e o Cancelar encostava no fim do cartao. O veu soma a
 * area segura (topo e baixo) aos 24 px; com o teclado aberto, so o topo (o teclado ja cobre a barra).
 */
/** O topo do teclado na tela (y em px), ou null com o teclado fechado. */
function useTopoDoTeclado(): number | null {
  const [topo, setTopo] = useState<number | null>(null);
  useEffect(() => {
    const mostrar = Keyboard.addListener("keyboardDidShow", (e) => setTopo(e?.endCoordinates?.screenY ?? 0));
    const esconder = Keyboard.addListener("keyboardDidHide", () => setTopo(null));
    return () => {
      mostrar.remove();
      esconder.remove();
    };
  }, []);
  return topo;
}

/**
 * cancelar-do-feedback-ainda-cortado (André, 08/11): no Android edge-to-edge (e no iOS) o teclado
 * encolhe a janela do app, nao a do Modal: o veu segue com a altura da tela e o pe da caixa (Enviar e
 * Cancelar) ficava por baixo do teclado. O veu guarda embaixo o que o teclado cobre dele. Se o Modal
 * encolheu de verdade, a conta da zero e nada muda.
 */
export function sobraDoTeclado(alturaDoVeu: number, topoDoTeclado: number | null): number {
  if (topoDoTeclado == null || topoDoTeclado <= 0 || alturaDoVeu <= 0) return 0;
  return Math.max(0, Math.round(alturaDoVeu - topoDoTeclado));
}

export function CaixaDeModal({ children, rodape, raio = "card", gap = 0, testID = "caixa-de-modal", rolagemTestID, rodapeTestID }: Props) {
  const { veu } = useTema();
  const topoDoTeclado = useTopoDoTeclado();
  const teclado = topoDoTeclado != null;
  const [alturaDoVeu, setAlturaDoVeu] = useState(0);
  const insets = useSafeAreaInsets();
  const miolo = teclado ? 16 : PADDING;
  const margem = teclado ? 12 : PADDING;
  return (
    <Box
      flex={1}
      bg={veu}
      justifyContent={teclado ? "flex-start" : "center"}
      px={PADDING}
      pt={margem + insets.top}
      pb={margem + (teclado ? sobraDoTeclado(alturaDoVeu, topoDoTeclado) : insets.bottom)}
      onLayout={(e) => setAlturaDoVeu(e.nativeEvent.layout.height)}
      testID={`${testID}-veu`}
    >
      <VStack bg="$painel" borderRadius={raio === "hero" ? "$hero" : "$card"} style={[floatingShadow, { maxHeight: "100%" }]} testID={testID}>
        <ScrollView
          style={{ flexShrink: 1 }}
          contentContainerStyle={{ padding: miolo, paddingBottom: rodape ? 8 : miolo, gap }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          testID={rolagemTestID ?? `${testID}-rolagem`}
        >
          {children}
        </ScrollView>
        {rodape ? (
          <Box px={PADDING} pt={teclado ? "$2" : "$3"} pb={teclado ? 12 : PADDING} testID={rodapeTestID ?? `${testID}-rodape`}>
            {rodape}
          </Box>
        ) : null}
      </VStack>
    </Box>
  );
}
