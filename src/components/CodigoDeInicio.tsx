import { HStack, Text, VStack } from '@gluestack-ui/themed';

import { useCodigoDeInicio } from '@hooks/useCodigoDeInicio';
import { fs } from '@stores/fonteStore';

interface Props {
  attendanceId: string | null | undefined;
  /** A cor do texto: o par do fundo onde a linha fica (ex.: `onGreen` na tela verde). */
  cor: string;
}

/** A linha "Código de início" da fila (DEC-303). Sem código, nada aparece. */
export function CodigoDeInicio({ attendanceId, cor }: Props) {
  const codigo = useCodigoDeInicio(attendanceId);
  if (!codigo) return null;
  return (
    <VStack gap="$0.5" testID="codigo-de-inicio">
      <HStack justifyContent="space-between" alignItems="baseline">
        <Text fontFamily="$body" fontSize={fs(13)} color={cor}>
          Código de início
        </Text>
        <Text fontFamily="$display" fontSize={fs(22)} letterSpacing={4} color={cor} testID="codigo-de-inicio-valor">
          {codigo}
        </Text>
      </HStack>
      <Text fontFamily="$body" fontSize={fs(11)} color={cor}>
        Diga este código ao profissional para começar o atendimento.
      </Text>
    </VStack>
  );
}
