import { Box, HStack, Pressable, Text } from "@gluestack-ui/themed";

import { fs } from "@stores/fonteStore";

/**
 * O progresso do onboarding: uma pilula por passo, a do passo atual mais larga.
 * Posicao, nao porcentagem — em tres passos a pessoa le "estou no segundo" de
 * relance, sem conta.
 *
 * "Pular" fica no canto, sempre legivel e com area de toque de verdade
 * (44 de altura). Um "pular" de 10 px cinza nao e lido: quem depende dele
 * desiste achando que nao da pra sair (reatancia — a saida tem de estar a
 * vista).
 */
export function CabecalhoDoOnboarding({
  passo,
  total,
  onPular,
  mostrarPular,
}: {
  passo: number;
  total: number;
  onPular: () => void;
  mostrarPular: boolean;
}) {
  return (
    <HStack alignItems="center" justifyContent="space-between" minHeight={44}>
      <HStack
        gap={6}
        alignItems="center"
        testID="onboarding-progresso"
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 1, max: total, now: passo + 1 }}
        accessibilityLabel={`Passo ${passo + 1} de ${total}`}
      >
        {Array.from({ length: total }, (_, i) => (
          <Box
            key={i}
            // A do passo atual e a unica larga e escura: o olho acha o lugar sem
            // ler nada (isolamento). As outras ficam como trilho.
            width={i === passo ? 28 : 14}
            height={4}
            borderRadius={2}
            bg={i === passo ? "$brandTextPrimary" : "$brandBorder"}
          />
        ))}
      </HStack>

      {mostrarPular && (
        <Pressable
          onPress={onPular}
          testID="onboarding-pular"
          accessibilityRole="button"
          accessibilityLabel="Pular a apresentação"
          // 44 de area de toque mesmo com o rotulo de 13: o alvo e o que
          // importa, nao a caixa do texto (Fitts). O `my` negativo devolve o
          // espaco que o `py` ocuparia no cabecalho.
          py={12}
          px={8}
          my={-12}
          $active-opacity={0.6}
        >
          {/* Corpo, nao Archivo: em negrito o "Pular" lia como um segundo
              titulo e disputava com o botao verde. Ele precisa ser ACHADO, nao
              anunciado (a regra do Blinkist e a inversa: sumir com ele e o
              erro). */}
          <Text fontSize={fs(14)} color="$brandTextSecondary">
            Pular
          </Text>
        </Pressable>
      )}
    </HStack>
  );
}
