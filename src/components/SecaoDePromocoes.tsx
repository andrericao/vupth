import { ReactNode } from "react";
import { Box, HStack, Text, VStack } from "@gluestack-ui/themed";

import { Campanha } from "@services/campaignService";
import { nomeDaCampanha, regraDoCupom, situacaoDoCupom } from "@domain/campanhas";

// campanhas-visual (CLI-4; André, 08/11, opção A do mockup S105; espelho do Partner 2a340d0): cada seção de
// Promoções tem título de verdade, um contador e uma linha que explica; as Passadas viram uma lista compacta, sem o
// ticket. Só disposição: nenhuma regra muda.

/** O título da seção, com o contador (`<testID>-contador`) e a legenda. */
export function CabecalhoDaSecao({ titulo, contador, legenda, testID }: { titulo: string; contador: number; legenda?: string; testID: string }) {
  return (
    <VStack>
      <HStack alignItems="center" gap="$2">
        <Text fontFamily="$heading" size="xl" color="$brandTextPrimary">
          {titulo}
        </Text>
        <Box bg="$brandSurface" borderRadius="$full" px="$2" py={2}>
          <Text testID={`${testID}-contador`} size="xs" fontWeight="$bold" color="$brandTextPrimary">
            {contador}
          </Text>
        </Box>
      </HStack>
      {legenda ? (
        <Text size="xs" color="$brandTextSecondary" mt={2}>
          {legenda}
        </Text>
      ) : null}
    </VStack>
  );
}

export function SecaoDePromocoes({
  titulo,
  contador,
  legenda,
  testID,
  gap = "$3",
  children,
}: {
  titulo: string;
  contador: number;
  legenda?: string;
  testID: string;
  gap?: "$2" | "$3";
  children: ReactNode;
}) {
  return (
    <VStack gap={gap} mt="$4" testID={testID}>
      <CabecalhoDaSecao titulo={titulo} contador={contador} legenda={legenda} testID={testID} />
      {children}
    </VStack>
  );
}

/** Um cupom passado: uma linha só, nome e valor, com o selo do estado (Usado ou Vencido). Não abre nada. */
export function LinhaPassada({ cupom }: { cupom: Campanha }) {
  const linha = [regraDoCupom(cupom), cupom.code ? `Código: ${cupom.code}` : null].filter(Boolean).join(" · ");
  return (
    <HStack
      testID={`cupom-${cupom.id}`}
      alignItems="center"
      justifyContent="space-between"
      gap="$3"
      bg="$brandSurface"
      borderRadius="$xl"
      px={14}
      py={12}
    >
      <VStack flex={1}>
        <Text fontFamily="$heading" size="sm" color="$brandTextPrimary">
          {nomeDaCampanha(cupom)}
        </Text>
        {linha ? (
          <Text size="xs" color="$brandTextSecondary" mt={2}>
            {linha}
          </Text>
        ) : null}
      </VStack>
      <Box testID={`cupom-${cupom.id}-estado`} borderWidth={1} borderColor="$brandBorder" borderRadius="$full" px="$2" py={2}>
        <Text size="xs" fontWeight="$bold" color="$brandTextSecondary">
          {situacaoDoCupom(cupom)}
        </Text>
      </Box>
    </HStack>
  );
}
