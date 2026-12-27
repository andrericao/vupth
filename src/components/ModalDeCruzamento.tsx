import { useState } from "react";
import { Alert, Modal, Pressable, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react-native";

import { Button } from "@components/Button";
import { CaixaDeModal } from "@components/CaixaDeModal";
import { PODEM_SE_CRUZAR, horariosDepoisDoPrimeiro, mensagemDoPar, podeDesistir, saidaDoSegundo, servicosDe } from "@domain/attendance/cruzamento";
import { mensagemDoErro } from "@domain/erros/mensagemDoErro";
import { inQueueOfferErrorMessage } from "@domain/queue/swap";
import { mensagemDoAgendamento } from "@domain/schedule/encaixe";
import { formatClockTime } from "@domain/queue/types";
import { useTema } from "@hooks/useTema";
import { attendanceService } from "@services/attendanceService";
import { cruzamentoService, type ParQueCruza } from "@services/cruzamentoService";
import { establishmentService } from "@services/establishmentService";
import { intentionsService } from "@services/intentionsService";
import { queueService } from "@services/queueService";
import { swapOfferService } from "@services/swapOfferService";
import { useAuthStore } from "@stores/authStore";
import { useCruzamentoStore } from "@stores/cruzamentoStore";
import { fs } from "@stores/fonteStore";
import { useQueueStore } from "@stores/queueStore";

const codigoDo = (e: unknown) => (e as { response?: { data?: { code?: string } } })?.response?.data?.code;
const statusDo = (e: unknown) => (e as { response?: { status?: number } })?.response?.status;

/**
 * cliente-em-duas-lojas (DEC-599, mockup ③, ④, ⑥ e ⑦): durante o dia, os horários de duas lojas passaram a cruzar. O
 * cliente muda o segundo, mantém os dois (o X faz o mesmo, DEC-551) ou desiste do segundo sem multa (DEC-549).
 * Um só na árvore (App).
 */
export function ModalDeCruzamento() {
  const par = useCruzamentoStore((s) => s.par);
  if (!par) return null;
  // A chave zera a etapa quando chega outro par.
  return <DoPar key={`${par.first.attendanceId}-${par.second.attendanceId}`} par={par} />;
}

function DoPar({ par }: { par: ParQueCruza }) {
  const fechar = useCruzamentoStore((s) => s.fechar);
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const { cores } = useTema();
  const [etapa, setEtapa] = useState<"aviso" | "horarios" | "desistir">("aviso");
  const [horarios, setHorarios] = useState<Date[]>([]);
  const [ocupado, setOcupado] = useState(false);

  const { second } = par;
  const servico = servicosDe(second);
  // Na cadeira, a saída é a troca (mockup ⑦).
  const saida = par.canRequestSwap ? null : saidaDoSegundo(second.status);

  function concluir() {
    fechar();
    void queryClient.invalidateQueries({ queryKey: ["client-intentions"] });
    void queryClient.invalidateQueries({ queryKey: ["client-attendances"] });
    void queryClient.invalidateQueries({ queryKey: ["cruzamentos"] });
  }

  /** Uma ação por vez; a falha avisa e o modal continua aberto. */
  async function fazer(acao: (token: string) => Promise<void>, naFalha: (e: unknown) => void) {
    if (!accessToken || ocupado) return;
    setOcupado(true);
    try {
      await acao(accessToken);
    } catch (e) {
      naFalha(e);
    } finally {
      setOcupado(false);
    }
  }

  const manter = () =>
    fazer(
      async (token) => {
        await cruzamentoService.manter(par, token);
        concluir();
      },
      (e) => {
        // Ja nao cruzam: nao ha o que manter.
        if (codigoDo(e) === "OVERLAP_NOT_FOUND") concluir();
        else Alert.alert("Manter os dois", mensagemDoErro(e, "Não foi possível guardar a sua escolha agora. Tente de novo."));
      },
    );

  const verHorarios = () =>
    fazer(
      async () => {
        const [agenda, loja] = await Promise.all([
          intentionsService.getPublicAgenda(second.professionalId).then((r) => r.data),
          establishmentService.getHours(second.establishmentId).then((r) => r.data),
        ]);
        setHorarios(horariosDepoisDoPrimeiro(par, { agoraMs: Date.now(), agenda, horarios: loja }));
        setEtapa("horarios");
      },
      (e) => Alert.alert("Mudar o horário", mensagemDoErro(e, "Não foi possível ver os horários agora. Tente de novo.")),
    );

  const mudarPara = (horario: Date) =>
    fazer(
      async (token) => {
        await intentionsService.update(second.attendanceId, { desiredTime: horario.toISOString() }, token);
        concluir();
      },
      (e) => Alert.alert("Mudar o horário", mensagemDoAgendamento(statusDo(e), codigoDo(e))),
    );

  const irParaOFinal = () =>
    fazer(
      async (token) => {
        await attendanceService.moveToEnd(second.attendanceId, token);
        const { activeQueue, reanchorQueue } = useQueueStore.getState();
        const userId = useAuthStore.getState().user?.id;
        if (userId && activeQueue?.attendanceId === second.attendanceId) {
          // A fila guardada so aceita espera menor; quem foi para o final precisa da nova.
          await queueService
            .getWaitTime(second.attendanceId, userId, token)
            .then(({ data }) => reanchorQueue(data.estimatedWaitingTime))
            .catch(() => {});
        }
        concluir();
      },
      (e) => Alert.alert("Ir para o final da fila", mensagemDoErro(e, "Não foi possível mudar a sua vez agora. Tente de novo.")),
    );

  // Na cadeira do primeiro (DEC-557): o pedido de troca de hoje, com quem está depois. O app não passa a vez dele.
  const pedirTroca = () =>
    fazer(
      async (token) => {
        await swapOfferService.create({ attendanceId: second.attendanceId, direction: "LATER" }, token);
        void queryClient.invalidateQueries({ queryKey: ["swap-offers-mine"] });
        concluir();
      },
      (e) => {
        Alert.alert("Pedir troca", inQueueOfferErrorMessage(codigoDo(e)) ?? mensagemDoErro(e, "Não foi possível pedir a troca agora. Tente de novo."));
      },
    );

  const desistir = () =>
    fazer(
      async (token) => {
        if (second.status === "INTENTION") await intentionsService.cancel(second.attendanceId, token);
        else await attendanceService.cancel(second.attendanceId, token);
        concluir();
        const { activeQueue, leaveQueue } = useQueueStore.getState();
        if (activeQueue?.attendanceId === second.attendanceId) await leaveQueue();
      },
      (e) => {
        // Deixou de cruzar enquanto o aviso estava aberto: a multa volta, e sem o "Sim" ao valor ninguem sai (409).
        if (codigoDo(e) === "EXIT_PENALTY_NOT_ACKNOWLEDGED") {
          concluir();
          Alert.alert("Desistir", "Seus horários já não se cruzam, e desistir agora tem multa. Você continua com os dois.");
          return;
        }
        Alert.alert("Desistir", mensagemDoErro(e, "Não foi possível desistir agora. Tente de novo."));
      },
    );

  const voltar = () => (etapa === "aviso" ? void manter() : setEtapa("aviso"));
  const titulo = { aviso: par.canRequestSwap ? `Peça uma troca em ${servico}` : PODEM_SE_CRUZAR, horarios: "Mudar o horário", desistir: `Desistir de ${servico}?` }[etapa];
  const fim = formatClockTime(new Date(par.first.expectedEnd));
  const texto = {
    aviso: mensagemDoPar(par),
    horarios: `${servico} · ${second.professionalName}, depois das ${fim}`,
    desistir: `Você sai do horário em ${second.establishmentName}, sem multa.`,
  }[etapa];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={voltar}>
      <CaixaDeModal
        testID={`cruzamento-${etapa}`}
        gap={14}
        rodape={
          etapa === "aviso" ? (
            <View style={{ gap: 10 }}>
              {par.canRequestSwap && <Button title="Pedir troca" testID="cruzamento-pedir-troca" isDisabled={ocupado} onPress={pedirTroca} />}
              {saida === "horario" && <Button title="Mudar o horário" testID="cruzamento-mudar" isDisabled={ocupado} onPress={verHorarios} />}
              {saida === "final" && <Button title="Ir para o final da fila" testID="cruzamento-final" isDisabled={ocupado} onPress={irParaOFinal} />}
              <Button title="Manter os dois" variant="outline" testID="cruzamento-manter" isDisabled={ocupado} onPress={manter} />
              {podeDesistir(second.status) && (
                <Pressable
                  onPress={() => setEtapa("desistir")}
                  disabled={ocupado}
                  testID="cruzamento-desistir"
                  accessibilityRole="button"
                  style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}
                >
                  <Text style={{ color: cores.danger, fontFamily: "Inter_600SemiBold", fontSize: fs(15) }}>{`Desistir de ${servico}`}</Text>
                </Pressable>
              )}
            </View>
          ) : etapa === "desistir" ? (
            <View style={{ gap: 10 }}>
              <Button title="Desistir" testID="cruzamento-desistir-sim" isDisabled={ocupado} onPress={desistir} />
              <Button title="Voltar" variant="outline" testID="cruzamento-voltar" isDisabled={ocupado} onPress={() => setEtapa("aviso")} />
            </View>
          ) : undefined
        }
      >
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Text accessibilityRole="header" style={{ flex: 1, fontFamily: "Archivo_800ExtraBold", fontSize: fs(20), color: cores.textPrimary }}>
            {titulo}
          </Text>
          <Pressable onPress={voltar} disabled={ocupado} hitSlop={12} testID="cruzamento-x" accessibilityRole="button" accessibilityLabel="Fechar">
            <X size={22} color={cores.textPrimary} />
          </Pressable>
        </View>
        <Text style={{ fontFamily: "Inter_400Regular", fontSize: fs(15), color: cores.textSecondary }}>{texto}</Text>
        {etapa === "horarios" && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {horarios.map((h) => (
              <Pressable
                key={h.getTime()}
                onPress={() => mudarPara(h)}
                disabled={ocupado}
                testID={`cruzamento-horario-${formatClockTime(h)}`}
                accessibilityRole="button"
                style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: cores.textPrimary }}
              >
                <Text style={{ fontFamily: "Inter_600SemiBold", fontSize: fs(15), color: cores.textPrimary }}>{formatClockTime(h)}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {etapa === "horarios" && (
          <Text style={{ fontFamily: "Inter_400Regular", fontSize: fs(13), color: cores.textSecondary }}>
            {horarios.length ? `Só aparecem os horários livres depois das ${fim}.` : `Não há horário livre neste dia depois das ${fim}.`}
          </Text>
        )}
      </CaixaDeModal>
    </Modal>
  );
}
