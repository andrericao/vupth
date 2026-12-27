import { useState, useCallback, useEffect, useRef } from "react";
import { Alert, TouchableOpacity, RefreshControl } from "react-native";
import { alertaTipado } from "@utils/alertaTipado";
import { PontoDoCard } from "@components/PontoDoCard";
import { useNavigation, useFocusEffect, useRoute, useScrollToTop } from "@react-navigation/native";
import {
  VStack,
  Text,
  Box,
  HStack,
  Center,
  ScrollView,
  Badge,
  BadgeText,
} from "@gluestack-ui/themed";
import { Users, Clock, ChevronRight, Calendar, Repeat2, Star, X } from "lucide-react-native";

import { AppNavigatorRoutesProps } from "@routes/auth.routes";
import { ScreenHeader } from "@components/ScreenHeader";
import { Button } from "@components/Button";
import { AtualizarNoNavegador } from "@components/AtualizarNoNavegador";
import { formatarReais } from "@utils/formatarReais";
import { useQueueCountdown } from "@hooks/useQueueCountdown";
import { useClientAttendances } from "@hooks/useAttendances";
import { useClientIntentions } from "@hooks/useIntentions";
import { usePedidosAguardando } from "@hooks/usePedidosAguardando";
import { cutRequestService } from "@services/cutRequestService";
import { medir, simNao } from "@services/medicao";
import { usePedidoDeCorteStore } from "@stores/pedidoDeCorteStore";
import {
  textoDoAguardando,
  mensagemDoCancelamentoDoPedido,
  pedidoJaEncerrado,
} from "@domain/queue/pedidoDeCorte";
import { useAuthStore } from "@stores/authStore";
import { useRatedStore } from "@stores/ratedStore";
import { SkeletonList } from "@components/Skeleton";
import { LiveDot } from "@components/LiveDot";
import { RatingModal } from "@components/RatingModal";
import { usePagamentosPendentes } from "@hooks/usePagamentosPendentes";
import { useMultasPendentes } from "@hooks/useMultasPendentes";
import { ModalDeContestarMulta } from "@components/ModalDeContestarMulta";
import { useCardFechado } from "@hooks/useCardFechado";
import { useTema } from "@hooks/useTema";
import type { Cores } from "@domain/tema";
import { origemDaMulta, partesDasMultas } from "@domain/queue/multasPendentes";
import { reais, textoDoStatus } from "@domain/pagamento/pendencia";
import { usePendenciaStore } from "@stores/pendenciaStore";
import { AttendanceDetailModal } from "@components/AttendanceDetailModal";
import { CartoesDeEncaixe } from "@components/CartoesDeEncaixe";
import { CardDeOutroAtendimento } from "@components/CardDeOutroAtendimento";
import { outrosAtendimentos } from "@domain/attendance/outrosAtendimentos";
import { useCruzamentos } from "@hooks/useCruzamentos";
import { ClientAttendance } from "@services/attendanceService";
import { intentionsService } from "@services/intentionsService";
import { swapOfferService } from "@services/swapOfferService";
import { usePendingSwapStore } from "@stores/pendingSwapStore";
import { tempoRestanteDoPedido } from "@domain/queue/esperaDoPedido";
import { useQueueStore } from "@stores/queueStore";
import { atendimentoAtivo, atendimentoSemAvaliar, estaAtivo, filaDoAtendimento, podeAvaliar } from "@domain/queue/reconciliar";
import { useOutOfQueueSwap } from "@hooks/useOutOfQueueSwap";
import { groupIntentionsByDay, textoDoAgendamento } from "@domain/schedule/agenda";
import {
  FILTRO_PADRAO,
  FILTROS_DE_AGENDAMENTOS,
  faixaDaTolerancia,
  filtrarAgendamentos,
  multaDoCancelamento,
  perguntaDoCancelamento,
  vazioDoFiltro,
  type FiltroDeAgendamentos,
} from "@domain/schedule/meusAgendamentos";
import type { IntentionResponse } from "@services/intentionsService";
import { formatWaitTime, formatClockTime, STATUS_DESCONHECIDO, filaEncerrada } from "@domain/queue/types";
import { PilulaVoltarAoTopo } from "@components/PilulaVoltarAoTopo";
import { usePilulaDeTopo } from "@hooks/usePilulaDeTopo";
import { fs } from "@stores/fonteStore";
import { mensagemDoErro } from "@domain/erros/mensagemDoErro";
import { multaSemCiencia } from "@domain/queue/leave";

// [marca-vupth] Cada status e um PAR (fundo, texto). Antes era so uma cor de
// FUNDO com texto branco fixo por cima, e "Atrasado" (#F59E0B + branco) dava
// 2,15:1 — abaixo do minimo WCAG de 4,5:1. Os pares abaixo usam tokens da
// marca: fundo claro com `forest` por cima, que e a regra de contraste da
// identidade (accentPeach + forest = 8,76:1).
// No escuro os pares vem do tema: o par claro fixo virava manchas brilhantes no meio do grafite.
function statusDoHistorico(cores: Cores): Record<string, { label: string; bg: string; fg: string }> {
  return {
    FINISHED: { label: "Concluído", bg: cores.greenTint, fg: cores.onGreenTint },
    CANCELLED: { label: "Cancelado", bg: cores.surface, fg: cores.danger },
    // A loja tirou da fila (contrato de 18/09). O CANCELLED fica "Cancelado", e nao
    // "Você saiu da fila": os atendimentos ANTIGOS seguem CANCELLED mesmo quando foi
    // a loja, e o rotulo pessoal poria na conta do cliente o que ele nao fez.
    REMOVED: { label: "Retirado pela loja", bg: cores.surface, fg: cores.danger },
    LATE: { label: "Atrasado", bg: cores.accentPeach, fg: cores.onAccentPeach },
  };
}

function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    return `${d.toLocaleDateString("pt-BR")} às ${formatClockTime(d)}`;
  } catch {
    return "";
  }
}

export function Attendances() {
  const navigation = useNavigation<AppNavigatorRoutesProps>();
  // Tocar na aba JA ATIVA volta ao topo da lista (Andre, 18/09): e o gesto que
  // todo app de lista tem, e o caminho natural de quem desceu demais. O
  // `useScrollToTop` do React Navigation ja faz o combinado com o partner —
  // sobe com animacao e, se ja estiver no topo, nao faz nada.
  const rolagemRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(rolagemRef as never);
  const pilula = usePilulaDeTopo();
  const { activeQueue, remaining, isInQueue, isBeingAttended, isPaused, isLate } = useQueueCountdown();
  // Em atendimento OU pausado = card verde de "andamento" (não é fila de espera).
  const emAtendimento = isBeingAttended || isPaused;
  const {
    data: history = [],
    isLoading,
    refetch,
    isRefetching,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useClientAttendances();
  const { data: agenda, refetch: refetchIntentions } = useClientIntentions();
  const accessToken = useAuthStore((s) => s.accessToken);
  const ratedIds = useRatedStore((s) => s.ids);
  const [ratingFor, setRatingFor] = useState<{ id: string; name: string } | null>(null);
  const [detailFor, setDetailFor] = useState<ClientAttendance | null>(null);
  const [contestandoId, setContestandoId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  // ver-meus-agendamentos (CLI-30): Hoje, 7 dias ou 30 dias.
  const [filtroDosAgendamentos, setFiltroDosAgendamentos] = useState<FiltroDeAgendamentos>(FILTRO_PADRAO);
  // Pedidos de troca publicados de FORA da fila (F8 fatia 2): o hook vigia o
  // aceite (poll) e este card deixa acompanhar/cancelar enquanto está aberto.
  const { pending: pendingSwaps, refetchMyOffers } = useOutOfQueueSwap();
  // pedido-de-fora-da-fila (DEC-289): o "faltam N min" anda sozinho enquanto há pedido com prazo.
  const comPrazo = pendingSwaps.some((s) => !!s.expiresAt);
  const [agoraDoCard, setAgoraDoCard] = useState(() => Date.now());
  useEffect(() => {
    if (!comPrazo) return;
    const id = setInterval(() => setAgoraDoCard(Date.now()), 30000);
    return () => clearInterval(id);
  }, [comPrazo]);
  const removePendingSwap = usePendingSwapStore((s) => s.removePending);
  // Pedidos que esperam o profissional (DEC-302): o servidor e a fonte; os nomes
  // vêm do pedido guardado no aparelho, quando foi feito nele.
  const { data: aguardando = [], refetch: refetchAguardando } = usePedidosAguardando();
  const pedidosGuardados = usePedidoDeCorteStore((s) => s.pedidos);
  const removerPedidoGuardado = usePedidoDeCorteStore((s) => s.remover);
  const [cancelandoPedidoId, setCancelandoPedidoId] = useState<string | null>(null);
  // "hoje"/"amanhã" do card: o relógio é lido ao focar a aba, não a cada render.
  const [agoraDaTela, setAgoraDaTela] = useState(Date.now);

  // REDE DE SEGURANCA: o servidor sabe da fila e o aparelho pode nao saber.
  // Aconteceu com o Andre em 18/09 — ele mudou a vez, saiu, entrou de novo e o
  // atendimento nao aparecia. O `useReconciliarFila` roda UMA vez por sessao
  // autenticada; se falhar (rede ruim naquele instante) ninguem tenta de novo.
  //
  // Aqui o historico ja chega a cada 30s para montar a lista — entao custa zero
  // usa-lo: estado local vazio + atendimento ativo no servidor = reconstroi. O
  // servidor manda, e nunca o contrario: com fila local, nao se toca (ela
  // carrega coisas que o historico nao tem, como a ancora do progresso).
  useEffect(() => {
    // Visitante nao tem fila (limpar-dados-ao-sair): sem sessao, historico nenhum a recoloca.
    if (!accessToken || (activeQueue && !filaEncerrada(activeQueue.status)) || history.length === 0) return;
    const ativo = atendimentoAtivo(history);
    if (ativo) useQueueStore.getState().joinQueue(filaDoAtendimento(ativo));
  }, [accessToken, activeQueue, history]);
  const [cancellingSwapId, setCancellingSwapId] = useState<string | null>(null);

  // CONVITE para avaliar, no lugar de pedágio: quem fugiu do popup uma vez não
  // pode ser jogado nele de novo (Andre, 19/09). Aqui ele fica à mão, e leva ao
  // atendimento que aconteceu — quem não quiser, só ignora.
  const semAvaliar = atendimentoSemAvaliar(history, ratedIds);
  const { cores } = useTema();
  const historico = statusDoHistorico(cores);
  const conviteFechado = useCardFechado(semAvaliar ? `avaliar_${semAvaliar.id}` : null);
  // pendencia-de-pagamento (CLI-30): o que falta pagar, no topo, com o ponto.
  const { data: pendentes = [], refetch: refetchPendentes } = usePagamentosPendentes();
  const pagar = usePendenciaStore((s) => s.pagar);
  // multas-no-relatorio (André, 22/10): a multa pendente aparece aqui desde o
  // começo, não só na conta de quem marca o próximo corte (DEC-93).
  const { data: multasPendentes, refetch: refetchMultas } = useMultasPendentes();
  const multas = multasPendentes?.penalties ?? [];

  // Push de concluido (notificacao-avaliar, CLI-33): chega com o atendimento a
  // avaliar; com o historico na mao, abre a avaliacao dele uma vez.
  const route = useRoute();
  const avaliarPeloPush = (route.params as { avaliar?: string } | undefined)?.avaliar;
  useEffect(() => {
    if (!avaliarPeloPush || history.length === 0) return;
    const alvo = history.find((a) => a.id === avaliarPeloPush);
    // Abrir uma vez ao chegar o parametro do push — o efeito e o gatilho.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (alvo && podeAvaliar(alvo, ratedIds)) setRatingFor({ id: alvo.id, name: alvo.professionalName });
    navigation.setParams({ avaliar: undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avaliarPeloPush, history]);

  const intentionGroups = groupIntentionsByDay(filtrarAgendamentos(agenda?.intentions ?? [], filtroDosAgendamentos));

  // Atualiza ao focar a aba (sem precisar fechar/reabrir o app).
  useFocusEffect(
    useCallback(() => {
      refetch();
      refetchIntentions();
      refetchPendentes();
      refetchMultas();
      refetchAguardando();
      setAgoraDaTela(Date.now());
    }, [refetch, refetchIntentions, refetchPendentes, refetchMultas, refetchAguardando]),
  );

  // Cancela uma intenção (meus agendamentos) com confirmação; perto do horário, avisa a multa (DEC-211, CLI-30).
  // A multa confirmada vai junto (BAK-20); se o servidor cobra outra (409), o aviso volta com o valor dele.
  function handleCancelIntention(intencao: IntentionResponse, multa: number = multaDoCancelamento(intencao)) {
    const { id, professionalName } = intencao;
    alertaTipado(
      "Cancelar agendamento",
      perguntaDoCancelamento(professionalName, multa),
      [
        { text: "Voltar", style: "cancel" },
        {
          text: "Cancelar agendamento",
          style: "destructive",
          onPress: async () => {
            if (!accessToken) return;
            setCancellingId(id);
            try {
              await intentionsService.cancel(id, accessToken, multa > 0 ? multa : undefined);
              void medir("desistiu", { de: "agendamento", multa: simNao(multa > 0) });
              await refetchIntentions();
            } catch (error: any) {
              const doServidor = multaSemCiencia(error);
              if (doServidor !== null) {
                handleCancelIntention(intencao, doServidor);
                return;
              }
              const msg =
                error.response?.status === 400
                  ? "Este agendamento já virou fila (ou já foi cancelado)."
                  : mensagemDoErro(error, "Erro ao cancelar o agendamento");
              Alert.alert("Erro", msg);
              refetchIntentions();
            } finally {
              setCancellingId(null);
            }
          },
        },
      ],
      multa > 0 ? { tipo: "dinheiro", selo: "Multa" } : { tipo: "atencao" },
    );
  }

  // Cancela o pedido que espera o profissional (DEC-302): sem multa. Já
  // respondido ou vencido (409 CUT_REQUEST_NOT_PENDING) some da lista do mesmo jeito.
  function handleCancelPedido(id: string, professionalName: string) {
    alertaTipado(
      "Cancelar pedido",
      `Cancelar o pedido para ${professionalName}? Não há multa.`,
      [
        { text: "Voltar", style: "cancel" },
        {
          text: "Cancelar pedido",
          style: "destructive",
          onPress: async () => {
            if (!accessToken) return;
            setCancelandoPedidoId(id);
            try {
              await cutRequestService.cancelar(id, accessToken);
              await removerPedidoGuardado(id);
            } catch (error) {
              if (pedidoJaEncerrado(error)) await removerPedidoGuardado(id);
              Alert.alert("Erro", mensagemDoCancelamentoDoPedido(error));
            } finally {
              setCancelandoPedidoId(null);
              refetchAguardando();
            }
          },
        },
      ],
      { tipo: "atencao" },
    );
  }

  // Cancela o pedido de troca publicado de fora da fila. 422 = já não está mais
  // aberto (alguém aceitou ou expirou) — some da lista do mesmo jeito.
  function handleCancelSwap(offerId: string, professionalName: string) {
    alertaTipado(
      "Cancelar pedido de troca",
      `Cancelar o pedido para entrar na fila de ${professionalName}?`,
      [
        { text: "Voltar", style: "cancel" },
        {
          text: "Cancelar pedido",
          style: "destructive",
          onPress: async () => {
            if (!accessToken) return;
            setCancellingSwapId(offerId);
            try {
              await swapOfferService.cancel(offerId, accessToken);
              await removePendingSwap(offerId);
            } catch (error: any) {
              // 409 SWAP_UNAVAILABLE (DEC-282): o pedido ja encerrou do lado do servidor.
              if (error.response?.status === 422 || error.response?.status === 404 || error.response?.status === 409) {
                await removePendingSwap(offerId);
              } else {
                Alert.alert("Erro", "Não foi possível cancelar o pedido. Tente de novo.");
              }
            } finally {
              setCancellingSwapId(null);
              refetchMyOffers();
            }
          },
        },
      ],
      { tipo: "atencao" },
    );
  }

  // Realizados sao os atendimentos que ACABARAM. O LATE ficava aqui ate 25/09 —
  // e o cliente atrasado lia "Atrasado" entre os encerrados, como se tivesse
  // acabado, enquanto o profissional ainda esperava para comecar o corte.
  const realizados = history.filter((a) => filaEncerrada(a.status));

  // cliente-em-duas-lojas (DEC-599): os vivos além da fila que o app guarda (o da outra loja, no mesmo dia).
  const filaViva = activeQueue && !filaEncerrada(activeQueue.status) ? activeQueue.attendanceId : null;
  const outros = outrosAtendimentos(history, filaViva);
  // O que ele escolheu para o segundo de dois horários que se cruzam (mockup ⑤ e ⑦).
  const vivos = history.filter((a) => estaAtivo(a.status)).length + (agenda?.intentions?.length ?? 0);
  const marcaDe = useCruzamentos(vivos);
  const marcaDaFila = activeQueue?.attendanceId ? marcaDe(activeQueue.attendanceId) : null;

  function handleGoToQueue() {
    if (!activeQueue) return;
    // queueStatus vive na aba Início (pai = tabs).
    navigation.getParent()?.navigate("homeTab", {
      screen: "queueStatus",
      pop: true,
      params: {
        professionalId: activeQueue.professionalId,
        establishmentId: activeQueue.establishmentId,
        professionalName: activeQueue.professionalName,
        establishmentName: activeQueue.establishmentName,
        estimatedWaitMinutes: activeQueue.estimatedMinutes,
      },
    });
  }

  return (
    <VStack flex={1} bg="$brandBackground">
      <Box px={16}>
        <ScreenHeader root title="Atendimentos" />
      </Box>
      <Box px={16} alignItems="flex-start">
        <AtualizarNoNavegador atualizando={isRefetching} onPress={() => refetch()} />
      </Box>

      <ScrollView
        ref={rolagemRef}
        onScroll={pilula.onScroll}
        onLayout={pilula.onLayout}
        scrollEventThrottle={32}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 30 }}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={cores.textPrimary} colors={[cores.textPrimary]} />
        }
      >
        {pendentes.length > 0 && (
          <VStack px={16} mt="$5" gap="$2" testID="pagamentos-pendentes">
            {pendentes.map((p) => (
              <TouchableOpacity key={p.attendance_id} onPress={() => pagar(p.attendance_id)} testID={`pagar-${p.attendance_id}`}>
                <HStack bg="$brandSurface" borderRadius="$card" p="$4" gap="$3" alignItems="center">
                  <PontoDoCard testID={`pendente-${p.attendance_id}`} />
                  <VStack flex={1}>
                    <Text fontFamily="$heading" size="sm">
                      {textoDoStatus(p.status)} · {reais(p.amount)}
                    </Text>
                    <Text size="xs" color="$brandTextSecondary">
                      {[p.professional_name, p.establishment_name].filter(Boolean).join(" · ") || "Toque para pagar"}
                    </Text>
                  </VStack>
                  <ChevronRight size={16} color={cores.textPrimary} />
                </HStack>
              </TouchableOpacity>
            ))}
          </VStack>
        )}

        {/* pedir-encaixe (CLI-25, DEC-143): o encaixe se acompanha so aqui. Chave desligada: nada. */}
        <CartoesDeEncaixe />

        {multas.length > 0 && (
          <VStack px={16} mt="$5" gap="$2" testID="multas-em-atendimentos">
            <Text fontFamily="$heading" size="sm">
              Multas pendentes · {reais(multasPendentes?.total ?? 0)}
            </Text>
            {partesDasMultas(multasPendentes) ? (
              <Text size="xs" color="$brandTextSecondary" testID="multas-teste-x-app">
                {partesDasMultas(multasPendentes)}
              </Text>
            ) : null}
            {/* faixa-de-multa-clicavel (André, 22/10): faixa com o âmbar da multa (o mesmo da
                faixa de saída), e o toque abre o atendimento que gerou a multa. */}
            {multas.map((m) => {
              const origem = history.find((a) => a.id === m.originAttendanceId);
              return (
                <VStack key={m.penaltyId} gap="$1">
                <TouchableOpacity
                  activeOpacity={0.7}
                  disabled={!origem}
                  onPress={() => origem && setDetailFor(origem)}
                  testID={`multa-${m.penaltyId}`}
                >
                  <HStack
                    bg="$brandWarning"
                    borderRadius="$card"
                    p="$4"
                    gap="$3"
                    alignItems="center"
                  >
                    <Text size="xs" color="$onAccentPeach" flex={1}>
                      {origemDaMulta(m)}
                    </Text>
                    <Text fontFamily="$heading" size="sm" color="$onAccentPeach">
                      {reais(m.amount)}
                    </Text>
                    {origem ? <ChevronRight size={16} color={cores.onAccentPeach} /> : null}
                  </HStack>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setContestandoId(m.penaltyId)}
                  accessibilityRole="button"
                  testID={`contestar-${m.penaltyId}`}
                  style={{ alignSelf: "flex-end", paddingVertical: 4 }}
                >
                  <Text size="xs" fontFamily="$heading" color="$brandTextPrimary">
                    Contestar
                  </Text>
                </TouchableOpacity>
                </VStack>
              );
            })}
            <Text size="xs" color="$brandTextSecondary">
              Cobradas junto do seu próximo atendimento.
            </Text>
          </VStack>
        )}

        {semAvaliar && !conviteFechado.fechado && (
          <Box px={16} mt="$5">
            <TouchableOpacity onPress={() => setDetailFor(semAvaliar)} testID="convite-avaliar">
              <HStack bg="$greenTint" borderRadius="$card" p="$4" gap="$3" alignItems="center">
                <Star size={20} color={cores.onGreenTint} />
                <VStack flex={1}>
                  <Text fontFamily="$heading" size="sm" color="$onGreenTint">
                    Como foi com {semAvaliar.professionalName}?
                  </Text>
                  <Text size="xs" color="$brandTextSecondary">
                    Sua avaliação ajuda quem vem depois — toque para ver o atendimento.
                  </Text>
                </VStack>
                <TouchableOpacity
                  onPress={() =>
                    setRatingFor({ id: semAvaliar.id, name: semAvaliar.professionalName ?? "" })
                  }
                  testID="avaliar-agora"
                >
                  <Box bg="$brandGreen" borderRadius="$full" px="$3" py="$1.5">
                    <Text fontFamily="$heading" fontSize={fs(12)} color="$onGreen">
                      Avaliar
                    </Text>
                  </Box>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={conviteFechado.fechar}
                  hitSlop={8}
                  accessibilityLabel="Fechar"
                  testID="convite-avaliar-fechar"
                >
                  <X size={16} color={cores.onGreenTint} />
                </TouchableOpacity>
              </HStack>
            </TouchableOpacity>
          </Box>
        )}

        <VStack mt="$6" px={16}>
          <Text
            fontFamily="$body"
            fontSize={fs(11)}
            fontWeight="$bold"
            letterSpacing={0.8}
            color="$brandTextSecondary"
            mb="$2.5"
          >
            EM ANDAMENTO
          </Text>

          {/* O atrasado (LATE) e atendimento EM ANDAMENTO: ate 25/09 ele caia em
              "Nenhum atendimento em andamento" e ia para os realizados. */}
          {activeQueue && (isInQueue || emAtendimento || isLate) ? (
            <TouchableOpacity onPress={handleGoToQueue}>
              {/* Unico card com borda verde-marca da tela: e o atendimento
                  VIVO, o que a pessoa abriu o app pra ver. */}
              <VStack
                bg="$brandBackground"
                p="$4"
                borderRadius="$card"
                borderWidth={2}
                borderColor="$brandGreen"
                gap="$2"
              >
                <HStack alignItems="center" gap="$2.5">
                  <Users size={20} color={cores.textPrimary} />
                  <VStack flex={1} gap="$0.5">
                    <Text fontFamily="$display" fontSize={fs(16)} letterSpacing={-0.4} color="$brandTextPrimary">
                      {activeQueue.establishmentName}
                    </Text>
                    <Text size="xs" color="$brandTextSecondary">
                      {activeQueue.professionalName}
                    </Text>
                  </VStack>
                  <ChevronRight size={18} color={cores.textSecondary} />
                </HStack>
                <HStack
                  bg="$brandGreen"
                  borderRadius="$full"
                  px={12}
                  py={6}
                  gap="$1.5"
                  alignItems="center"
                  alignSelf="flex-start"
                >
                  {/* Pausado NAO pisca: o atendimento esta parado, e ponto
                      piscando sinalizaria movimento. */}
                  <LiveDot size={8} color={cores.onGreen} pulsing={!isPaused} />
                  <Text size="xs" fontWeight="$semibold" color="$onGreen">
                    {isBeingAttended
                      ? "Em atendimento"
                      : isPaused
                        ? "Pausado"
                        : isLate
                          ? "Você foi chamado"
                        : remaining == null
                          ? "Calculando..."
                          : formatWaitTime(remaining)}
                  </Text>
                </HStack>
                {marcaDaFila ? (
                  <Text size="xs" color="$brandTextSecondary" testID="cruzamento-da-fila">
                    {`${marcaDaFila.estado} · ${marcaDaFila.linha}`}
                  </Text>
                ) : null}
              </VStack>
            </TouchableOpacity>
          ) : (
            <Box bg="$brandSurface" p="$4" borderRadius="$card">
              <Text size="sm" color="$brandTextSecondary" textAlign="center">
                Nenhum atendimento em andamento
              </Text>
            </Box>
          )}
          {outros.map((a) => (
            <CardDeOutroAtendimento key={a.id} atendimento={a} agoraMs={agoraDaTela} marca={marcaDe(a.id)} />
          ))}
        </VStack>

        {pendingSwaps.length > 0 && (
          <VStack mt="$6" px={16}>
            <Text
              fontFamily="$body"
              fontSize={fs(11)}
              fontWeight="$bold"
              letterSpacing={0.8}
              color="$brandTextSecondary"
              mb="$2.5"
            >
              PEDIDOS DE TROCA
            </Text>

            <VStack gap="$3">
              {pendingSwaps.map((s) => (
                <Box key={s.offerId} bg="$brandSurface" p="$4" borderRadius="$card">
                  <HStack alignItems="center" gap="$3">
                    <Repeat2 size={22} color={cores.textPrimary} />
                    <VStack flex={1}>
                      <Text fontFamily="$heading" size="sm">
                        {s.professionalName}
                      </Text>
                      <Text size="xs" color="$brandTextSecondary">
                        {s.establishmentName}
                      </Text>
                      <Text size="xs" color="$brandTextSecondary" mt="$1">
                        Aguardando alguém da fila ceder o lugar
                      </Text>
                      {/* pedido-de-fora-da-fila (DEC-289): quanto falta da espera escolhida. */}
                      {tempoRestanteDoPedido(s.expiresAt, agoraDoCard) && (
                        <Text size="xs" color="$brandTextSecondary" testID={`pedido-de-troca-restante-${s.offerId}`}>
                          {tempoRestanteDoPedido(s.expiresAt, agoraDoCard)}
                        </Text>
                      )}
                    </VStack>
                    <TouchableOpacity
                      onPress={() => handleCancelSwap(s.offerId, s.professionalName)}
                      disabled={cancellingSwapId === s.offerId}
                    >
                      <Text size="xs" color="$brandDanger" fontFamily="$heading">
                        {cancellingSwapId === s.offerId ? "Cancelando..." : "Cancelar"}
                      </Text>
                    </TouchableOpacity>
                  </HStack>
                </Box>
              ))}
            </VStack>
          </VStack>
        )}

        {aguardando.length > 0 && (
          <VStack mt="$6" px={16} testID="pedidos-aguardando">
            <Text
              fontFamily="$body"
              fontSize={fs(11)}
              fontWeight="$bold"
              letterSpacing={0.8}
              color="$brandTextSecondary"
              mb="$2.5"
            >
              AGUARDANDO
            </Text>

            <VStack gap="$3">
              {aguardando.map((p) => {
                const guardado = pedidosGuardados.find((g) => g.id === p.id);
                const nome = guardado?.professionalName || "o profissional";
                return (
                  <Box key={p.id} bg="$brandSurface" p="$4" borderRadius="$card" testID={`aguardando-${p.id}`}>
                    <HStack alignItems="center" gap="$3">
                      <Clock size={22} color={cores.textPrimary} />
                      <VStack flex={1}>
                        <Text fontFamily="$heading" size="sm">
                          {guardado?.professionalName || "Pedido de horário"}
                        </Text>
                        {guardado?.establishmentName ? (
                          <Text size="xs" color="$brandTextSecondary">
                            {guardado.establishmentName}
                          </Text>
                        ) : null}
                        <Text size="xs" color="$brandTextSecondary" mt="$1">
                          {textoDoAguardando(p, agoraDaTela)}
                        </Text>
                      </VStack>
                      <TouchableOpacity
                        onPress={() => handleCancelPedido(p.id, nome)}
                        disabled={cancelandoPedidoId === p.id}
                        testID={`cancelar-pedido-${p.id}`}
                      >
                        <Text size="xs" color="$brandDanger" fontFamily="$heading">
                          {cancelandoPedidoId === p.id ? "Cancelando..." : "Cancelar"}
                        </Text>
                      </TouchableOpacity>
                    </HStack>
                  </Box>
                );
              })}
            </VStack>
          </VStack>
        )}

        {(agenda?.intentions?.length ?? 0) > 0 && (
          <VStack mt="$6" px={16} testID="meus-agendamentos">
            <Text
              fontFamily="$body"
              fontSize={fs(11)}
              fontWeight="$bold"
              letterSpacing={0.8}
              color="$brandTextSecondary"
              mb="$2.5"
            >
              MEUS AGENDAMENTOS
            </Text>

            <HStack gap="$2" mb="$3" testID="filtros-agendamentos">
              {FILTROS_DE_AGENDAMENTOS.map((f) => {
                const ativo = f.key === filtroDosAgendamentos;
                return (
                  <TouchableOpacity
                    key={f.key}
                    onPress={() => setFiltroDosAgendamentos(f.key)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: ativo }}
                    testID={`filtro-agendamentos-${f.key}`}
                  >
                    <Box
                      px="$3"
                      py="$1.5"
                      borderRadius="$full"
                      borderWidth={1}
                      style={{ backgroundColor: ativo ? cores.green : "transparent", borderColor: ativo ? cores.green : cores.border }}
                    >
                      <Text size="xs" fontFamily="$heading" style={{ color: ativo ? cores.onGreen : cores.textPrimary }}>
                        {f.rotulo}
                      </Text>
                    </Box>
                  </TouchableOpacity>
                );
              })}
            </HStack>

            {intentionGroups.length === 0 ? (
              <Text size="sm" color="$brandTextSecondary" testID="agendamentos-vazio">
                {vazioDoFiltro(filtroDosAgendamentos)}
              </Text>
            ) : null}

            <VStack gap="$3">
              {intentionGroups.map((group) => (
                <VStack key={group.day.toISOString()} gap="$2">
                  <Text size="xs" color="$brandTextSecondary" fontFamily="$heading">
                    {group.dayLabel}
                  </Text>
                  {group.items.map((i) => (
                    <Box key={i.id} bg="$brandSurface" p="$4" borderRadius="$card">
                      <HStack alignItems="center" gap="$3">
                        <Calendar size={22} color={cores.textPrimary} />
                        <VStack flex={1}>
                          <Text fontFamily="$heading" size="sm">
                            {i.professionalName}
                          </Text>
                          <Text size="xs" color="$brandTextSecondary">
                            {i.services.map((s) => s.customName).join(", ") || i.establishmentName}
                          </Text>
                          <Text size="xs" color="$brandTextSecondary" mt="$1">
                            {textoDoAgendamento(i.desiredTime)}
                            {i.estimatedStartTime && i.estimatedStartTime !== i.desiredTime
                              ? ` · previsto ~${formatClockTime(new Date(i.estimatedStartTime))}`
                              : ""}
                          </Text>
                          {marcaDe(i.id) ? (
                            <Text size="xs" color="$brandTextSecondary" mt="$1" testID={`cruzamento-agendamento-${i.id}`}>
                              {`${marcaDe(i.id)!.estado} · ${marcaDe(i.id)!.linha}`}
                            </Text>
                          ) : null}
                          {faixaDaTolerancia(i) ? (
                            <Text size="xs" color="$brandTextSecondary" mt="$1" testID={`tolerancia-agendamento-${i.id}`}>
                              {faixaDaTolerancia(i)}
                            </Text>
                          ) : null}
                        </VStack>
                        <TouchableOpacity
                          onPress={() => handleCancelIntention(i)}
                          testID={`cancelar-agendamento-${i.id}`}
                          disabled={cancellingId === i.id}
                        >
                          <Text size="xs" color="$brandDanger" fontFamily="$heading">
                            {cancellingId === i.id ? "Cancelando..." : "Cancelar"}
                          </Text>
                        </TouchableOpacity>
                      </HStack>
                    </Box>
                  ))}
                </VStack>
              ))}
            </VStack>
          </VStack>
        )}

        <VStack mt="$6" px={16}>
          <Text
            fontFamily="$body"
            fontSize={fs(11)}
            fontWeight="$bold"
            letterSpacing={0.8}
            color="$brandTextSecondary"
            mb="$2.5"
          >
            REALIZADOS
          </Text>

          {isLoading ? (
            <SkeletonList count={3} />
          ) : realizados.length === 0 ? (
            <Center py="$8">
              {/* tema-fixo: o cinza neutro do estado vazio e o de sempre no claro e le a 7,5:1 no escuro. */}
              <Clock size={40} color="#9CA3AF" />
              <Text size="sm" color="$brandTextSecondary" mt="$2">
                Nenhum atendimento realizado ainda
              </Text>
            </Center>
          ) : (
            <VStack gap="$3">
              {realizados.map((a) => {
                const st = historico[a.status] ?? {
                  label: STATUS_DESCONHECIDO,
                  bg: cores.surface,
                  fg: cores.textSecondary,
                };
                const canRate = podeAvaliar(a, ratedIds);
                return (
                  <TouchableOpacity key={a.id} activeOpacity={0.7} onPress={() => setDetailFor(a)}>
                    <Box bg="$brandSurface" p="$4" borderRadius="$card">
                      {/* Sem avaliar (notificacao-avaliar, CLI-33): o ponto na bordinha do card (dot-do-card-sem-avaliacao). */}
                      {canRate ? <PontoDoCard testID={`sem-avaliar-${a.id}`} /> : null}
                      <HStack justifyContent="space-between" alignItems="flex-start">
                        <VStack flex={1} pr="$2">
                          <Text fontFamily="$heading" size="sm">
                            {a.professionalName}
                          </Text>
                          {a.establishmentName ? (
                            <Text size="xs" color="$brandTextSecondary" testID={`historico-loja-${a.id}`}>
                              {a.establishmentName}
                            </Text>
                          ) : null}
                          <Text size="xs" color="$brandTextSecondary">
                            {a.services.map((s) => s.customName).join(", ") || "—"}
                          </Text>
                          <Text size="xs" color="$brandTextSecondary" mt="$1">
                            {formatDateTime(a.startTime ?? a.scheduledTime)}
                          </Text>
                        </VStack>
                        <VStack alignItems="flex-end" gap="$1">
                          <Badge bg={st.bg} borderRadius="$full" px="$3" py="$1">
                            <BadgeText color={st.fg} size="xs" fontFamily="$heading">
                              {st.label}
                            </BadgeText>
                          </Badge>
                          <Text size="xs" color="$brandTextSecondary">
                            {/* Sem valor a tela nao quebra: `toFixed` em
                                 undefined derruba a lista inteira, e um card
                                 sem preco e melhor que uma tela branca. */}
                            {a.totalValue != null ? formatarReais(a.totalValue) : "—"}
                          </Text>
                        </VStack>
                      </HStack>
                      <HStack alignItems="center" gap="$1" mt="$3">
                        <ChevronRight size={13} color={canRate ? cores.textPrimary : cores.textSecondary} />
                        <Text size="xs" color="$brandTextSecondary" fontFamily="$heading">
                          {canRate ? "Toque para detalhes e avaliar" : "Toque para ver detalhes"}
                        </Text>
                      </HStack>
                    </Box>
                  </TouchableOpacity>
                );
              })}
            </VStack>
          )}
          {/* Historico em paginas de 25 (teto-de-busca-12-meses, CLI-18): os mais antigos vem a pedido. */}
          {hasNextPage ? (
            <Box mt="$4">
              <Button
                title="Carregar mais"
                variant="outline"
                isLoading={isFetchingNextPage}
                onPress={() => fetchNextPage()}
                testID="historico-carregar-mais"
              />
            </Box>
          ) : null}
        </VStack>
      </ScrollView>
      <PilulaVoltarAoTopo
        visivel={pilula.visivel}
        // O ScrollView daqui e o do Gluestack, cujo tipo nao expoe o `scrollTo`
        // da instancia — que existe, porque por baixo e o do React Native.
        onPress={() =>
          (rolagemRef.current as unknown as { scrollTo: (o: { y: number; animated: boolean }) => void } | null)?.scrollTo({
            y: 0,
            animated: true,
          })
        }
      />

      <AttendanceDetailModal
        attendance={detailFor}
        canRate={!!detailFor && podeAvaliar(detailFor, ratedIds)}
        onClose={() => setDetailFor(null)}
        onVerProfissional={() => {
          if (!detailFor) return;
          navigation.navigate("professionalInfo", {
            professionalId: detailFor.professionalId,
            establishmentId: detailFor.establishmentId,
            professionalName: detailFor.professionalName,
          });
          setDetailFor(null);
        }}
        onRate={() => {
          if (detailFor) setRatingFor({ id: detailFor.id, name: detailFor.professionalName });
          setDetailFor(null);
        }}
      />

      {contestandoId ? (
        <ModalDeContestarMulta
          penaltyId={contestandoId}
          onFechar={() => setContestandoId(null)}
          onContestada={refetchMultas}
        />
      ) : null}

      <RatingModal
        visible={!!ratingFor}
        attendanceId={ratingFor?.id ?? null}
        professionalName={ratingFor?.name}
        onClose={() => setRatingFor(null)}
      />
    </VStack>
  );
}
