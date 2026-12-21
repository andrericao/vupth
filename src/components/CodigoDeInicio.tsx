import { HStack, Text, VStack } from '@gluestack-ui/themed';

import { useCodigoDeInicio } from '@hooks/useCodigoDeInicio';
import { useRecurso } from '@hooks/useRecursos';
import { fs } from '@stores/fonteStore';

/** A chave no /features/me (DEC-375): so vem quando o Andre liga a obrigatoriedade do codigo. */
export const CHAVE_DO_CODIGO = 'codigo_de_inicio';

interface Props {
  attendanceId: string | null | undefined;
  /** A cor do texto: o par do fundo onde a linha fica (ex.: `onGreen` na tela verde). */
  cor: string;
}

/** A linha "Código de início" da fila (DEC-303). Com a chave desligada, o codigo nem e buscado (DEC-375). */
export function CodigoDeInicio({ attendanceId, cor }: Props) {
  const ligado = useRecurso(CHAVE_DO_CODIGO);
  const codigo = useCodigoDeInicio(ligado ? attendanceId : null);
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
