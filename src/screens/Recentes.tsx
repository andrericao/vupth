import { useCallback } from "react";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { Box, ScrollView, Text, VStack } from "@gluestack-ui/themed";

import { ScreenHeader } from "@components/ScreenHeader";
import { Button } from "@components/Button";
import { useMultasPendentes } from "@hooks/useMultasPendentes";
import { useClientAttendances } from "@hooks/useAttendances";
import { useFaltas } from "@hooks/useFaltas";
import { origemDaMulta, reais } from "@domain/queue/multasPendentes";
import { AVISO_DE_PAGAMENTO_ADIANTADO } from "@hooks/usePagamentoAdiantado";
import { atividadesRecentes, rotuloDaAtividade, textoDasFaltas, textoDasMultas } from "@domain/perfil/recentes";
import { fs } from "@stores/fonteStore";
import type { AppNavigatorRoutesProps } from "@routes/auth.routes";

/** perfil-em-menus (CLI-12): faltas, multas pendentes e as últimas atividades, num lugar só. */
export function Recentes() {
  const navigation = useNavigation<AppNavigatorRoutesProps>();
  const { data: faltas, refetch: refetchFaltas } = useFaltas();
  const { data: multas, refetch: refetchMultas } = useMultasPendentes();
  const { data: historico = [] } = useClientAttendances();

  useFocusEffect(
    useCallback(() => {
      refetchFaltas();
      refetchMultas();
    }, [refetchFaltas, refetchMultas]),
  );

  const titulo = (t: string) => (
    <Text fontFamily="$body" fontSize={fs(11)} fontWeight="$bold" letterSpacing={0.8} color="$brandTextSecondary" mb="$2">
      {t}
    </Text>
  );
  const textoDaMulta = textoDasMultas(multas);
  const atividades = atividadesRecentes(historico);
  const irParaAtendimentos = () => navigation.getParent()?.navigate("atendimentosTab", { screen: "attendances" });

  return (
    <ScrollView flex={1} bg="$brandBackground" contentContainerStyle={{ paddingBottom: 32 }}>
      <Box px={16}>
        <ScreenHeader title="Recentes" />
      </Box>
      <VStack px={16} gap="$6" pt={8}>
        <VStack testID="recentes-faltas">
          {titulo("FALTAS")}
          <Text size="sm" color="$brandTextPrimary" testID="recentes-faltas-texto">{textoDasFaltas(faltas)}</Text>
          <Text size="xs" color="$brandTextSecondary" mt="$1">
            Contam o “não cheguei” e a saída da fila em cima da hora.
          </Text>
          {faltas?.prepay_required ? (
            <Text size="sm" color="$brandDanger" mt="$2" testID="recentes-pagamento-adiantado">{AVISO_DE_PAGAMENTO_ADIANTADO}</Text>
          ) : null}
        </VStack>

        <VStack testID="recentes-multas">
          {titulo("MULTAS PENDENTES")}
          {textoDaMulta ? (
            <VStack gap="$1.5">
              <Text size="sm" color="$brandTextPrimary" testID="recentes-multas-total">{textoDaMulta}</Text>
              {multas!.penalties.map((m) => (
                <Text key={m.penaltyId} size="xs" color="$brandTextSecondary" testID={`recentes-multa-${m.penaltyId}`}>
                  {reais(Number(m.amount))} · {origemDaMulta(m)}
                </Text>
              ))}
            </VStack>
          ) : (
            <Text size="sm" color="$brandTextSecondary" testID="recentes-sem-multa">Nenhuma multa pendente.</Text>
          )}
        </VStack>

        <VStack testID="recentes-atividades">
          {titulo("ÚLTIMAS ATIVIDADES")}
          {atividades.length === 0 ? (
            <Text size="sm" color="$brandTextSecondary">Nenhuma atividade ainda.</Text>
          ) : (
            <VStack gap="$1.5">
              {atividades.map((a) => (
                <Text key={a.id} size="sm" color="$brandTextPrimary" testID={`recentes-atividade-${a.id}`}>
                  {new Date(a.endTime ?? a.startTime ?? a.scheduledTime).toLocaleDateString("pt-BR")} · {a.professionalName} · {rotuloDaAtividade(a.status)}
                </Text>
              ))}
            </VStack>
          )}
        </VStack>

        <Button title="Ver em Atendimentos" variant="outline" onPress={irParaAtendimentos} testID="recentes-ver-atendimentos" />
      </VStack>
    </ScrollView>
  );
}
