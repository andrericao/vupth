import { avisarCpfExigido } from "@utils/avisoDoCpf";
import { avisarLimiteDeMultas } from "@utils/limiteDeMultas";
import { useEffect, useState } from "react";
import { Alert, Modal, ScrollView, TouchableOpacity } from "react-native";
import { VStack, HStack, Box, Text, Heading, Spinner } from "@gluestack-ui/themed";

import { Button } from "@components/Button";
import { DaySelector } from "@components/DaySelector";
import { CaixaDeModal } from "@components/CaixaDeModal";
import { agendaEnvelheceu, comDiaDesligado, horariosDoDia, mensagemDoAgendamento, situacaoDoDia, AgendaPublica } from "@domain/schedule/encaixe";
import { horariosOcupadosDeHoje } from "@domain/encaixe/horarios";
import { formatClockTime } from "@domain/queue/types";
import { HorariosDaLoja, horarioDeHoje } from "@domain/establishment/horarios";

import { intentionsService } from "@services/intentionsService";
import { establishmentService } from "@services/establishmentService";
import { cruzamentoService } from "@services/cruzamentoService";
import { CRUZA_FECHAR, CRUZA_MARCAR, CRUZA_OUTRO_HORARIO, CRUZA_TITULO, mensagemDoCruzamento } from "@domain/attendance/cruzamento";
import { faixaDeAntecedencia, medir, medirRecusa, simNao } from "@services/medicao";
import { useAuthStore } from "@stores/authStore";
import { pendenciasDoErro } from "@domain/pagamento/pendencia";
import { usePendenciaStore } from "@stores/pendenciaStore";
import { useTema } from "@hooks/useTema";
import { avisoDeChegada } from "@domain/queue/avisoDeChegada";
import { OPCOES_DE_TOLERANCIA_MIN, TOLERANCIA_PADRAO_MIN, rotuloDaTolerancia } from "@domain/schedule/tolerancia";
import { alertaTipado } from "@utils/alertaTipado";
import { mensagemDoCupom } from "@domain/campanhas";
import { usePagamentoAdiantado, AVISO_DE_PAGAMENTO_ADIANTADO } from "@hooks/usePagamentoAdiantado";

/** Espera entre fechar a janela de agendar e abrir o "Agendado": a janela e a tela saem antes (aviso-agendado). */
export const ESPERA_DO_AVISO_AGENDADO_MS = 400;

type Props = {
  visible: boolean;
  onClose: () => void;
  professionalId?: string;
  establishmentId?: string;
  serviceItemIds?: string[];
  /** Duracao somada dos servicos escolhidos — o horario tem de caber inteiro. */
  minutosDoServico?: number;
  /** Os nomes dos servicos escolhidos, para o aviso de horario que cruza (DEC-599). */
  nomesDosServicos?: string;
  /** Visitante: o agendar passa pelo login (a selecao volta com ele). */
  onPrecisaLogin?: () => void;
  onAgendado?: () => void;
  /** Cupom escolhido (cupom-em-configuracoes) e o aviso quando ele nao vale mais. */
  couponCampaignId?: string | null;
  onCupomInvalido?: () => void;
  /**
   * Pedido de corte com dia e horario (S26, Backend 36c4359): a mesma barra de
   * encaixe, mas quem confirma e o dono da tela — o modal so devolve o horario.
   * Com ele, o modal tambem oferece "Assim que abrir" (sem horario).
   * No dia liberado nao ha pedido com horario (DEC-460): o proprio modal agenda direto.
   */
  corte?: { onEscolher: (horario: Date | null) => void };
  /**
   * agenda-da-semana-nao-liberada (24/10): dia em que a loja abre mas o profissional nao liberou a
   * agenda: em vez de agendar, o cliente SOLICITA (o dono da tela envia o pedido com dia e horario).
   */
  onSolicitar?: (horario: Date) => void;
  /**
   * pedir-encaixe (CLI-25, mockup ②, DEC-143): com a chave 'encaixe' ligada, hoje mostra tambem os horarios
   * ocupados; o toque abre o aviso "Horário ocupado" com "Solicitar encaixe" (o dono da tela abre o pedido).
   */
  encaixe?: { onPedir: (horario: Date) => void };
};

// Relógio fora do componente (regra de pureza do React): o aviso de chegada lê o agora.
const relogio = () => Date.now();

// "Agendar" = INTENCAO (Item ②). Escolhe o dia, ve a BARRA DE ENCAIXE daquele
// dia — os horarios em que o servico cabe — e confirma (Andre, 26/09: "temos que
// incluir essa funcionalidade"). Os horarios vem da agenda publica do
// profissional (piso da fila e reservados, anonimos) e do horario da loja.
export function ScheduleModal({
  visible, onClose, professionalId, establishmentId, serviceItemIds = [], minutosDoServico = 30, nomesDosServicos, onPrecisaLogin, onAgendado, corte, couponCampaignId, onCupomInvalido, onSolicitar, encaixe,
}: Props) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const adiantado = usePagamentoAdiantado(visible);
  const { cores } = useTema();
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [horario, setHorario] = useState<Date | null>(null);
  const [tolerancia, setTolerancia] = useState<number>(TOLERANCIA_PADRAO_MIN);
  const [agenda, setAgenda] = useState<AgendaPublica | null>(null);
  const [horariosDaLoja, setHorariosDaLoja] = useState<HorariosDaLoja | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [agora, setAgora] = useState(0);
  // Conta as recargas da agenda depois de uma recusa por horario ocupado.
  const [recarga, setRecarga] = useState(0);
  const [ocupado, setOcupado] = useState<Date | null>(null);

  // A agenda e o horario da loja: uma leitura ao abrir.
  useEffect(() => {
    if (!visible || !professionalId || !establishmentId) return;
    let vivo = true;
    Promise.all([
      intentionsService.getPublicAgenda(professionalId).then((r) => r.data).catch(() => null),
      establishmentService.getHours(establishmentId).then((r) => r.data).catch(() => null),
    ]).then(([a, h]) => {
      if (!vivo) return;
      // Na recarga que falha, fica o que ja estava: sem agenda, todo horario pareceria livre.
      setAgenda((antes) => a ?? (recarga > 0 ? antes : null));
      setHorariosDaLoja((antes) => h ?? (recarga > 0 ? antes : null));
      setAgora(Date.now());
    });
    return () => {
      vivo = false;
    };
  }, [visible, professionalId, establishmentId, recarga]);

  function close() {
    setSelectedDate(null);
    setHorario(null);
    setTolerancia(TOLERANCIA_PADRAO_MIN);
    setOcupado(null);
    // Ao reabrir, le de novo: "agora" zerado = carregando.
    setAgora(0);
    setRecarga(0);
    onClose();
  }

  const doDia = selectedDate && agora
    ? horariosDoDia({ dia: selectedDate, agoraMs: agora, horarios: horariosDaLoja, agenda, minutosDoServico })
    : null;

  const ehHoje = selectedDate != null && agora > 0 && new Date(agora).toDateString() === selectedDate.toDateString();
  const ocupadosDeHoje = encaixe && !corte && ehHoje
    ? horariosOcupadosDeHoje({ agoraMs: agora, horarios: horariosDaLoja, agenda, minutosDoServico })
    : [];

  // agenda-da-semana-nao-liberada: a loja abre e o profissional nao liberou o dia = Solicitar.
  const solicitar = !corte && !!onSolicitar && selectedDate != null && situacaoDoDia(agenda, selectedDate) === "solicitar";

  // dia-liberado-agenda-direto (DEC-460): no dia liberado o servidor recusa o pedido com horario
  // (422 CUT_REQUEST_DAY_RELEASED); a janela do pedido passa a agendar. "Assim que abrir" segue como pedido.
  const pedindo = !!corte && !(selectedDate != null && situacaoDoDia(agenda, selectedDate) === "livre");

  async function confirmar() {
    if (!horario || !professionalId) return;
    if (solicitar) {
      if (!accessToken) {
        close();
        onPrecisaLogin?.();
        return;
      }
      close();
      onSolicitar?.(horario);
      return;
    }
    if (pedindo) {
      close();
      corte?.onEscolher(horario);
      return;
    }
    if (!accessToken) {
      close();
      onPrecisaLogin?.();
      return;
    }
    // cliente-em-duas-lojas (DEC-599, mockup ①): avisa que cruza com outra loja, antes de marcar. So avisa: sem a
    // resposta (servidor sem a rota, sem rede), o agendar segue como sempre.
    setEnviando(true);
    const cruzamento = await cruzamentoService
      .conferir({ professionalId, serviceItemIds, startTime: horario.toISOString() }, accessToken)
      .then(({ data }) => mensagemDoCruzamento(data, { servicos: nomesDosServicos, horario }))
      .catch(() => null);
    setEnviando(false);
    if (cruzamento) {
      Alert.alert(
        CRUZA_TITULO,
        cruzamento,
        [
          { text: CRUZA_OUTRO_HORARIO, onPress: () => setHorario(null) },
          { text: CRUZA_MARCAR, onPress: () => { void avisarChegadaEEnviar(horario); } },
          { text: CRUZA_FECHAR, style: "cancel" },
        ],
        // O fechar e o X da caixa, como no horario ocupado (DEC-535). O tipo do Alert so conhece o que e do sistema.
        { tipo: "atencao", cancelarNoX: true } as never,
      );
      return;
    }
    await avisarChegadaEEnviar(horario);
  }

  async function avisarChegadaEEnviar(horario: Date) {
    // aviso-de-chegada-na-entrada (André, 22/10): agendando para daqui a menos de
    // 1 hora, o mesmo aviso diz até que horas estar na loja; Cancelar não agenda.
    const aviso = avisoDeChegada((horario.getTime() - relogio()) / 60000, relogio());
    if (aviso) {
      alertaTipado(aviso.titulo, aviso.mensagem, [
        { text: aviso.cancelar, style: "cancel" },
        { text: aviso.confirmar, onPress: () => { void enviar(horario); } },
      ], { tipo: "atencao" });
      return;
    }
    await enviar(horario);
  }

  async function enviar(horario: Date) {
    if (!accessToken || !professionalId) return;
    setEnviando(true);
    try {
      await intentionsService.create(
        {
          professionalId,
          serviceItemIds,
          desiredTime: horario.toISOString(),
          tolerance_minutes: tolerancia,
          ...(couponCampaignId ? { coupon_campaign_id: couponCampaignId } : {}),
        },
        accessToken,
      );
      void medir("agendou", { antecedencia: faixaDeAntecedencia(horario, new Date()), cupom: simNao(couponCampaignId) });
      const quando = `${String(horario.getDate()).padStart(2, "0")}/${String(horario.getMonth() + 1).padStart(2, "0")} às ${formatClockTime(horario)}`;
      close();
      onAgendado?.();
      // aviso-agendado (bateria 2026-12-22_022446, 07.05): o agendamento era criado e o "Agendado" nao aparecia no
      // Android. Ele abria no mesmo instante em que esta janela fechava e a tela saia (onAgendado volta ao Inicio).
      // Abre depois que as duas terminam.
      setTimeout(() => Alert.alert("Agendado", `Seu horário ficou para ${quando}. Ele aparece em Atendimentos.`), ESPERA_DO_AVISO_AGENDADO_MS);
    } catch (error: any) {
      medirRecusa(error);
      // Pagamento pendente (CLI-30): fecha a agenda e mostra o aviso com o "Pagar".
      const pendencias = pendenciasDoErro(error);
      if (pendencias) {
        close();
        usePendenciaStore.getState().avisar(pendencias);
        return;
      }
      // multa-bloqueia-entrada (DEC-83): com duas multas pendentes, o aviso com o "Pagar multa".
      // cpf-do-cliente (DEC-522): 409 CPF_REQUIRED, o aviso com o "Informar CPF".
      if (avisarLimiteDeMultas(error) || avisarCpfExigido(error)) {
        close();
        return;
      }
      if (error?.response?.data?.code === "COUPON_NOT_ACTIVE") {
        close();
        onCupomInvalido?.();
        Alert.alert("Cupom", mensagemDoCupom(error));
        return;
      }
      // horario-ocupado-recusa (DEC-492): outra pessoa ficou com o horario. O dia e os servicos ficam; os horarios vem de novo.
      if (agendaEnvelheceu(error?.response?.data?.code)) {
        setHorario(null);
        setRecarga((n) => n + 1);
      }
      // agenda-desligada-leva-a-solicitar (DEC-583): a janela fica aberta, com o horário escolhido, e passa a Solicitar.
      if (error?.response?.data?.code === "AGENDA_NOT_ACCEPTING_NEW") setAgenda((a) => comDiaDesligado(a, horario));
      Alert.alert("Não foi possível agendar", mensagemDoAgendamento(error?.response?.status, error?.response?.data?.code));
    } finally {
      setEnviando(false);
    }
  }

  const rodape = (
    <VStack gap="$3" testID="agenda-rodape">
      {/* O rotulo nao vira "Agendando..." (guia de texto, regra 6): o botao
          desabilitado com o spinner ja diz que esta enviando. */}
      <Button
        title={pedindo ? "Solicitar" : solicitar ? "Solicitar agendamento" : "Agendar"}
        isLoading={enviando}
        isDisabled={horario == null || enviando}
        opacity={horario == null ? 0.5 : 1}
        onPress={confirmar}
        testID="confirmar-agendamento"
      />
      <Button title="Cancelar" variant="outline" onPress={close} />
    </VStack>
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <CaixaDeModal testID="agenda-caixa" rolagemTestID="agenda-rolagem" rodapeTestID="agenda-rodape-caixa" rodape={rodape}>
        <Heading fontFamily="$heading" fontSize="$lg">
          {/* DEC-459: loja fechada = "Solicitar atendimento"; dia nao liberado = "Solicitar agendamento". */}
          {pedindo ? "Solicitar atendimento" : solicitar ? "Solicitar agendamento" : "Agendar"}
        </Heading>
        <Text size="sm" color="$brandTextSecondary" mt="$1">
          {pedindo
            ? "O profissional responde em 5 min."
            : "Escolha o dia e o horário."}
        </Text>
        {/* agendar-com-pagamento-adiantado (DEC-105/115): 3 faltas — o motivo em uma linha; agendar segue livre. */}
        {!pedindo && adiantado && (
          <Text size="sm" color="$brandDanger" mt="$2" testID="pagamento-adiantado">
            {AVISO_DE_PAGAMENTO_ADIANTADO}
          </Text>
        )}

        {corte && (
          <Button
            title="Assim que abrir"
            variant="outline"
            mt="$4"
            onPress={() => {
              close();
              corte.onEscolher(null);
            }}
            testID="corte-assim-que-abrir"
          />
        )}

        <Box mt="$5">
          <DaySelector
            selectedDate={selectedDate}
            esconder={(d) => {
              // Com o campo do Backend (481c56c): store_open=false esconde; sem ele, o horario da loja.
              const situacao = situacaoDoDia(agenda, d);
              return situacao != null ? situacao === "fechado" : horarioDeHoje(horariosDaLoja, d)?.closed === true;
            }}
            onSelect={(d) => {
              setSelectedDate(d);
              setHorario(null);
              setOcupado(null);
            }}
          />
        </Box>

        {solicitar && (
          <Text size="sm" color="$brandTextSecondary" mt="$4" testID="agenda-nao-liberada">
            O profissional ainda não liberou este dia. Escolha um horário e solicite; ele responde por aqui.
          </Text>
        )}

        {selectedDate != null && (
          <Box mt="$4" testID="barra-de-encaixe">
            {!doDia ? (
              <HStack gap="$2" alignItems="center">
                <Spinner color={cores.textPrimary} />
                <Text size="sm" color="$brandTextSecondary">Buscando horários...</Text>
              </HStack>
            ) : doDia.tipo === "livres" ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {doDia.horarios.map((h) => {
                  const ativo = horario?.getTime() === h.getTime();
                  return (
                    <TouchableOpacity key={h.getTime()} onPress={() => { setOcupado(null); setHorario(h); }} testID={`horario-${formatClockTime(h)}`}>
                      <Box bg={ativo ? "$selecionado" : "$sobrePainel"} borderRadius="$full" px={14} py={8}>
                        <Text fontWeight="$bold" color={ativo ? "$onSelecionado" : "$brandTextPrimary"}>{formatClockTime(h)}</Text>
                      </Box>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : (
              <Text size="sm" color="$brandTextSecondary" testID="sem-horario">
                {doDia.tipo === "fechada"
                  ? "A loja não abre neste dia."
                  : doDia.tipo === "cheio"
                    ? "Não há horário livre para este serviço neste dia."
                    : "A loja ainda não informou o horário deste dia."}
              </Text>
            )}
          </Box>
        )}

        {/* tolerancia-do-agendamento (DEC-313): so no agendamento (o pedido de corte e o solicitar nao levam). */}
        {horario != null && !pedindo && !solicitar && (
          <VStack mt="$4" gap="$2" testID="tolerancia">
            <Text size="sm" color="$brandTextSecondary">Se a loja atrasar, você aceita começar até:</Text>
            <HStack gap="$2" flexWrap="wrap">
              {OPCOES_DE_TOLERANCIA_MIN.map((m) => {
                const ativo = tolerancia === m;
                return (
                  <TouchableOpacity key={m} onPress={() => setTolerancia(m)} testID={`tolerancia-${m}`}>
                    <Box bg={ativo ? "$selecionado" : "$sobrePainel"} borderRadius="$full" px={14} py={8}>
                      <Text fontWeight="$bold" color={ativo ? "$onSelecionado" : "$brandTextPrimary"}>{rotuloDaTolerancia(m)}</Text>
                    </Box>
                  </TouchableOpacity>
                );
              })}
            </HStack>
          </VStack>
        )}

        {ocupadosDeHoje.length > 0 && (
          <Box mt="$4" testID="horarios-ocupados">
            <Text size="xs" color="$brandTextSecondary" mb="$2">
              Ocupados hoje
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {ocupadosDeHoje.map((h) => {
                const ativo = ocupado?.getTime() === h.getTime();
                return (
                  <TouchableOpacity
                    key={h.getTime()}
                    onPress={() => {
                      setHorario(null);
                      setOcupado(h);
                    }}
                    testID={`ocupado-${formatClockTime(h)}`}
                  >
                    <Box
                      borderRadius="$full"
                      px={14}
                      py={8}
                      borderWidth="$1"
                      borderColor={ativo ? "$brandTextPrimary" : "$brandBorder"}
                      style={{ borderStyle: "dashed" }}
                    >
                      <Text color="$brandTextSecondary" style={{ textDecorationLine: ativo ? "none" : "line-through" }}>
                        {formatClockTime(h)}
                      </Text>
                    </Box>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Box>
        )}

        {/* pedir-encaixe (mockup ②, DEC-144): só "Horário ocupado" e a ação; sem o texto "Você pode solicitar encaixe". */}
        {ocupado && encaixe && (
          <VStack mt="$4" gap="$2" bg="$sobrePainel" borderRadius="$card" p="$4" testID="horario-ocupado">
            <Text fontFamily="$heading" size="sm">
              Horário ocupado
            </Text>
            <Button
              title="Solicitar encaixe"
              onPress={() => {
                const h = ocupado;
                close();
                encaixe.onPedir(h);
              }}
              testID="encaixe-solicitar"
            />
            <Button title="Escolher outro horário" variant="outline" onPress={() => setOcupado(null)} testID="encaixe-outro-horario" />
          </VStack>
        )}
      </CaixaDeModal>
    </Modal>
  );
}
