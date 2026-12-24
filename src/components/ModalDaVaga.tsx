import { useState } from "react";
import { Alert, Modal, Pressable, Text, View } from "react-native";

import { detalheDaVaga, mensagemDaVaga, servicoParaAVaga, tituloDaVaga, vagaFoiPreenchida } from "@domain/vaga/vaga";
import { establishmentService } from "@services/establishmentService";
import { vagaService } from "@services/vagaService";
import { useAuthStore } from "@stores/authStore";
import { useQueueStore } from "@stores/queueStore";
import { useVagaStore } from "@stores/vagaStore";
import { fs } from "@stores/fonteStore";
import { useFusoDaLoja } from "@hooks/useFusoDaLoja";
import { useTema } from "@hooks/useTema";
import { navigateFromNotification } from "@routes/navigationRef";

/**
 * vagas-e-monitoramento (CLI-1, DEC-191; Backend f2cf7c1). "Abriu uma vaga às HH:MM", com "Aceitar vaga" e "Agora não".
 * Quem está na fila do profissional aceita com o próprio atendimento; quem monitora aceita com o serviço do tipo que
 * monitora (daquele profissional). Quem chega depois vê "Vaga preenchida" e o horário dele não muda. Um só na árvore (App).
 *
 * Ponto previsto (DEC-191, em alinhamento com o André): com 2+ serviços, "os dois ou o que vier primeiro". Hoje o
 * monitoramento tem um serviço só, e o aceite manda o primeiro que cabe.
 */
export function ModalDaVaga() {
  const vaga = useVagaStore((s) => s.vaga);
  const preenchida = useVagaStore((s) => s.preenchida);
  const preencher = useVagaStore((s) => s.preencher);
  const fechar = useVagaStore((s) => s.fechar);
  const accessToken = useAuthStore((s) => s.accessToken);
  const { cores, veu } = useTema();
  const fuso = useFusoDaLoja(vaga?.establishmentId);
  const [ocupado, setOcupado] = useState(false);

  if (!vaga) return null;
  const naFila = useQueueStore.getState().activeQueue?.professionalId === vaga.professionalId;

  async function aceitar() {
    if (!vaga || !accessToken || ocupado) return;
    setOcupado(true);
    try {
      let servicoId: string | undefined;
      if (!naFila) {
        const [servicos, monitoramentos] = await Promise.all([
          establishmentService.getServiceItemsByProfessional(vaga.professionalId).then((r) => r.data),
          vagaService.monitoramentos(accessToken).then((r) => r.data),
        ]);
        const servico = servicoParaAVaga(vaga, servicos, monitoramentos);
        if (!servico) {
          fechar();
          Alert.alert("Vaga", "O seu serviço não cabe nessa vaga.");
          return;
        }
        servicoId = servico.id;
      }
      await vagaService.aceitar(vaga.id, accessToken, servicoId);
      fechar();
      Alert.alert("A vaga é sua", naFila ? "Sua vez adiantou. Veja o horário na fila." : "Você entrou na fila. Veja o horário em Atendimentos.");
      navigateFromNotification(naFila ? "fila" : "attendances");
    } catch (e) {
      if (vagaFoiPreenchida(e)) {
        preencher(vaga.id);
        return;
      }
      fechar();
      Alert.alert("Vaga", mensagemDaVaga(e));
    } finally {
      setOcupado(false);
    }
  }

  const caixa = { backgroundColor: cores.painel, borderRadius: 20, padding: 22, gap: 14, width: "100%" as const, maxWidth: 420, alignSelf: "center" as const };
  const titulo = { fontFamily: "Archivo_800ExtraBold", fontSize: fs(20), color: cores.textPrimary };
  const texto = { fontFamily: "Inter_400Regular", fontSize: fs(14), color: cores.textSecondary };
  const primario = { backgroundColor: cores.green, borderRadius: 999, paddingVertical: 12, alignItems: "center" as const, opacity: ocupado ? 0.6 : 1 };
  const secundario = {
    backgroundColor: cores.painel,
    borderWidth: 1,
    borderColor: cores.textPrimary,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: "center" as const,
    opacity: ocupado ? 0.6 : 1,
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={fechar}>
      <View style={{ flex: 1, backgroundColor: veu, justifyContent: "center", paddingHorizontal: 24 }}>
        {preenchida ? (
          <View accessibilityViewIsModal testID="vaga-preenchida" style={caixa}>
            <Text style={titulo}>Vaga preenchida</Text>
            <Text style={texto}>Outra pessoa aceitou antes. O seu horário continua o mesmo.</Text>
            <Pressable onPress={fechar} testID="vaga-ok" accessibilityRole="button" style={primario}>
              <Text style={{ color: cores.onGreen, fontFamily: "Inter_600SemiBold", fontSize: fs(15) }}>Ok</Text>
            </Pressable>
          </View>
        ) : (
          <View accessibilityViewIsModal testID="vaga-popup" style={caixa}>
            <Text style={titulo} testID="vaga-titulo">
              {tituloDaVaga(vaga, fuso)}
            </Text>
            <Text style={texto} testID="vaga-detalhe">
              {detalheDaVaga(vaga)}
            </Text>
            <Pressable onPress={aceitar} disabled={ocupado} testID="vaga-aceitar" accessibilityRole="button" style={primario}>
              <Text style={{ color: cores.onGreen, fontFamily: "Inter_600SemiBold", fontSize: fs(15) }}>Aceitar vaga</Text>
            </Pressable>
            <Pressable onPress={fechar} disabled={ocupado} testID="vaga-agora-nao" accessibilityRole="button" style={secundario}>
              <Text style={{ color: cores.textPrimary, fontFamily: "Inter_600SemiBold", fontSize: fs(15) }}>Agora não</Text>
            </Pressable>
          </View>
        )}
      </View>
    </Modal>
  );
}
