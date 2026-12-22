import { useCallback } from "react";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { ScrollView, Text, View } from "react-native";

import { ScreenHeader } from "@components/ScreenHeader";
import { Button } from "@components/Button";
import { useMultasPendentes } from "@hooks/useMultasPendentes";
import { useClientAttendances } from "@hooks/useAttendances";
import { useFaltas } from "@hooks/useFaltas";
import { origemDaMulta, reais } from "@domain/queue/multasPendentes";
import { AVISO_DE_PAGAMENTO_ADIANTADO } from "@hooks/usePagamentoAdiantado";
import { atividadesRecentes, rotuloDaAtividade, textoDasFaltas, textoDasMultas } from "@domain/perfil/recentes";
import type { AppNavigatorRoutesProps } from "@routes/auth.routes";

/**
 * perfil-em-menus (CLI-12): faltas, multas pendentes e as últimas atividades, num lugar só.
 * nativewind-no-app-de-teste (DEC-454): a primeira tela no NativeWind. Cores `vupth-*` e tamanhos `text-*` leem as
 * variaveis do TemaDoApp (tema e "Tamanho da letra"); o ScreenHeader e o Button seguem os componentes de sempre.
 */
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
    <Text className="mb-2 font-body text-f11 font-bold tracking-[0.8px] text-vupth-textSecondary">
      {t}
    </Text>
  );
  const textoDaMulta = textoDasMultas(multas);
  const atividades = atividadesRecentes(historico);
  const irParaAtendimentos = () => navigation.getParent()?.navigate("atendimentosTab", { screen: "attendances" });

  return (
    <ScrollView className="flex-1 bg-vupth-background" contentContainerStyle={{ paddingBottom: 32 }}>
      <View className="px-4">
        <ScreenHeader title="Recentes" />
      </View>
      <View className="gap-6 px-4 pt-2">
        <View testID="recentes-faltas">
          {titulo("FALTAS")}
          <Text className="font-body text-sm text-vupth-textPrimary" testID="recentes-faltas-texto">{textoDasFaltas(faltas)}</Text>
          <Text className="mt-1 font-body text-xs text-vupth-textSecondary">
            Contam o “não cheguei” e a saída da fila em cima da hora.
          </Text>
          {faltas?.prepay_required ? (
            <Text className="mt-2 font-body text-sm text-vupth-danger" testID="recentes-pagamento-adiantado">{AVISO_DE_PAGAMENTO_ADIANTADO}</Text>
          ) : null}
        </View>

        <View testID="recentes-multas">
          {titulo("MULTAS PENDENTES")}
          {textoDaMulta ? (
            <View className="gap-1.5">
              <Text className="font-body text-sm text-vupth-textPrimary" testID="recentes-multas-total">{textoDaMulta}</Text>
              {multas!.penalties.map((m) => (
                <Text key={m.penaltyId} className="font-body text-xs text-vupth-textSecondary" testID={`recentes-multa-${m.penaltyId}`}>
                  {reais(Number(m.amount))} · {origemDaMulta(m)}
                </Text>
              ))}
            </View>
          ) : (
            <Text className="font-body text-sm text-vupth-textSecondary" testID="recentes-sem-multa">Nenhuma multa pendente.</Text>
          )}
        </View>

        <View testID="recentes-atividades">
          {titulo("ÚLTIMAS ATIVIDADES")}
          {atividades.length === 0 ? (
            <Text className="font-body text-sm text-vupth-textSecondary">Nenhuma atividade ainda.</Text>
          ) : (
            <View className="gap-1.5">
              {atividades.map((a) => (
                <Text key={a.id} className="font-body text-sm text-vupth-textPrimary" testID={`recentes-atividade-${a.id}`}>
                  {new Date(a.endTime ?? a.startTime ?? a.scheduledTime).toLocaleDateString("pt-BR")} · {a.professionalName} · {rotuloDaAtividade(a.status)}
                </Text>
              ))}
            </View>
          )}
        </View>

        <Button title="Ver em Atendimentos" variant="outline" onPress={irParaAtendimentos} testID="recentes-ver-atendimentos" />
      </View>
    </ScrollView>
  );
}
