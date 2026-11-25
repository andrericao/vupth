import { Text } from "@gluestack-ui/themed";
import { Text as RNText } from "react-native";

import { fs } from "@stores/fonteStore";
import { useTema } from "@hooks/useTema";
import { partesDoTitulo } from "@domain/passosDoOnboarding";

/** Corpo do titulo no onboarding. A linha e mais justa que a do corpo: titulo grande pede entrelinha curta. */
export const TITULO_DO_ONBOARDING = { tamanho: 34, linha: 38, espacoDaLetra: -1.2 } as const;

/**
 * O titulo do passo com UMA palavra no marca-texto.
 *
 * E o mesmo dispositivo da abertura (verde atras da palavra, forest por cima),
 * agora parado: a palavra marcada e o que a pessoa le se nao ler mais nada, e
 * cada passo tem a sua ("fila", "tempo", "você"). Uma so por tela — com duas
 * marcadas nada se destaca e o efeito vira decoracao.
 */
export function TituloMarcado({ titulo, destaque }: { titulo: string; destaque: string }) {
  const { cores } = useTema();
  const partes = partesDoTitulo(titulo, destaque);

  return (
    <Text
      testID="onboarding-titulo"
      accessibilityRole="header"
      fontFamily="$display"
      fontSize={fs(TITULO_DO_ONBOARDING.tamanho)}
      lineHeight={fs(TITULO_DO_ONBOARDING.linha)}
      letterSpacing={TITULO_DO_ONBOARDING.espacoDaLetra}
      color="$brandTextPrimary"
    >
      {partes.antes}
      {partes.destaque ? (
        // O marca-texto acompanha o tema pelo par fixo da marca: verde de fundo,
        // forest por cima — o unico par que nao muda entre claro e escuro.
        //
        // `RNText` e nao o Text do Gluestack: o do Gluestack carrega o
        // `fontSize` padrao dele e a palavra marcada saia menor que o resto do
        // titulo (aparecia "u" grande e "tempo" pequeno no meio do verde). O
        // Text do react-native herda tamanho, fonte e entrelinha do pai.
        <RNText
          style={{
            backgroundColor: cores.green,
            color: cores.forest,
            // Sem a folga, a caixa verde cola no "f" e no "a" e le como
            // sublinhado grosso, nao como caneta passando por cima.
            paddingHorizontal: 4,
          }}
        >
          {partes.destaque}
        </RNText>
      ) : null}
      {partes.depois}
    </Text>
  );
}
