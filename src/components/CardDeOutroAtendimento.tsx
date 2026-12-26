import { useQuery } from "@tanstack/react-query";
import { Box, HStack, Text, VStack } from "@gluestack-ui/themed";

import { estadoDoAtendimento, horarioDoAtendimento, servicosDoAtendimento } from "@domain/attendance/outrosAtendimentos";
import { useTelaEmFoco } from "@hooks/useTelaEmFoco";
import type { ClientAttendance } from "@services/attendanceService";
import { queueService } from "@services/queueService";
import { useAuthStore } from "@stores/authStore";

type Props = { atendimento: ClientAttendance; agoraMs: number };

/** cliente-em-duas-lojas (DEC-599, mockup ②): o atendimento da outra loja, abaixo do que o app já acompanha. */
export function CardDeOutroAtendimento({ atendimento, agoraMs }: Props) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const emFoco = useTelaEmFoco();
  const { data: inicioPrevisto } = useQuery({
    queryKey: ["outro-atendimento", atendimento.id],
    // Guarda a hora prevista, e não os minutos: assim ela não anda entre uma consulta e outra.
    queryFn: () =>
      queueService
        .getWaitTime(atendimento.id, atendimento.clientId, accessToken!)
        .then(({ data }) => Date.now() + data.estimatedWaitingTime * 60000),
    enabled: !!accessToken && atendimento.status === "SCHEDULED",
    staleTime: 30000,
    refetchInterval: emFoco ? 30000 : false,
  });
  const horario = horarioDoAtendimento(atendimento, inicioPrevisto ?? null, agoraMs);

  return (
    <Box bg="$brandSurface" p="$4" borderRadius="$card" mt="$3" testID={`outro-atendimento-${atendimento.id}`}>
      <HStack justifyContent="space-between" gap="$3">
        <Text fontFamily="$heading" size="sm" flex={1}>
          {servicosDoAtendimento(atendimento)}
        </Text>
        <Text size="xs" color="$brandTextPrimary" fontFamily="$heading">
          {estadoDoAtendimento(atendimento.status)}
        </Text>
      </HStack>
      <VStack>
        {atendimento.establishmentName ? (
          <Text size="xs" color="$brandTextSecondary">
            {atendimento.establishmentName}
          </Text>
        ) : null}
        {horario ? (
          <Text size="xs" color="$brandTextSecondary" testID={`outro-atendimento-horario-${atendimento.id}`}>
            {horario}
          </Text>
        ) : null}
      </VStack>
    </Box>
  );
}
