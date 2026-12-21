import { Center, HStack, Text, VStack } from '@gluestack-ui/themed';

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

/**
 * O codigo de atendimento da fila (DEC-303; DEC-398, 17/12: tres caixinhas, abaixo da frase, com a legenda
 * "Código de atendimento" e os numeros do tamanho dos demais da tela). Com a chave desligada, nem e buscado (DEC-375).
 */
export function CodigoDeInicio({ attendanceId, cor }: Props) {
  const ligado = useRecurso(CHAVE_DO_CODIGO);
  const codigo = useCodigoDeInicio(ligado ? attendanceId : null);
  if (!codigo) return null;
  return (
    <VStack alignItems="center" gap="$1.5" testID="codigo-de-inicio">
      <HStack
        gap="$1.5"
        testID="codigo-de-inicio-valor"
        accessible
        accessibilityLabel={`Código de atendimento ${codigo.split('').join(' ')}`}
      >
        {codigo.split('').map((digito, i) => (
          <Center
            key={i}
            minWidth={fs(36)}
            height={fs(40)}
            borderWidth={1.5}
            borderColor={cor}
            borderRadius={9}
            testID={`codigo-de-inicio-digito-${i}`}
          >
            <Text fontFamily="$display" fontSize={fs(18)} color={cor}>
              {digito}
            </Text>
          </Center>
        ))}
      </HStack>
      <Text fontFamily="$body" fontSize={fs(13)} color={cor}>
        Código de atendimento
      </Text>
    </VStack>
  );
}
