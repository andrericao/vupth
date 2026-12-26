import { avisarCpfExigido, avisarSeFaltaCpf } from "@utils/avisoDoCpf";
import { avisarLimiteDeMultas } from "@utils/limiteDeMultas";
import { useMultaStore } from "@stores/multaStore";
import { useState, useEffect } from "react";
import { Alert, TouchableOpacity, ScrollView, Modal } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute } from "@react-navigation/native";
import {
  VStack,
  Box,
  Text,
  HStack,
  Center,
} from "@gluestack-ui/themed";
import { Check, Calendar, Scissors, Repeat2, Info, Clock, BellRing } from "lucide-react-native";

import { AppNavigatorRoutesProps } from "@routes/auth.routes";
import { Button } from "@components/Button";
import { ScreenHeader } from "@components/ScreenHeader";
import { SkeletonList } from "@components/Skeleton";
import { ScheduleModal } from "@components/ScheduleModal";
import { SaibaMaisDoPreco } from "@components/SaibaMaisDoPreco";
import { MoreOptionsModal, MoreOption } from "@components/MoreOptionsModal";
import { formatWaitTime, estimatedStartTime } from "@domain/queue/types";
import { ServiceItemResponse } from "@domain/professional/types";
import { outOfQueueOfferErrorMessage } from "@domain/queue/swap";
import { ESPERAS_DO_PEDIDO, EsperaDoPedido } from "@domain/queue/esperaDoPedido";
import { mostraPosicao } from "@domain/queue/posicao";
import { establishmentService } from "@services/establishmentService";
import { comTempoAtual, duracaoDoServico, precosMudados } from "@domain/professional/duracaoDoServico";
import { formatarReais } from "@utils/formatarReais";
import { useTabBarInset } from "@hooks/useTabBarInset";
import { avisoDeChegada } from "@domain/queue/avisoDeChegada";
import { alertaTipado } from "@utils/alertaTipado";
import { AVISO_CONSIGO_MESMO, ehOProprioProfissional } from "@domain/professional/proprio";
import { useSnapshotDaLoja } from "@hooks/useEstablishments";
import { cutRequestService } from "@services/cutRequestService";
import { faixaDePreco, faixaDeServicos, medir, medirRecusa } from "@services/medicao";
import { swapOfferService } from "@services/swapOfferService";
import { cruzamentoService } from "@services/cruzamentoService";
import { CRUZA_ENTRAR, CRUZA_FECHAR, CRUZA_TITULO, mensagemDoCruzamento } from "@domain/attendance/cruzamento";
import { useAuthStore } from "@stores/authStore";
import { usePendingSwapStore } from "@stores/pendingSwapStore";
import { usePedidoDeCorteStore } from "@stores/pedidoDeCorteStore";
import {
  pedidoDaResposta,
  avisoDoPedidoEnviado,
  horarioDoPedido,
  MENSAGEM_HORARIO_JA_PEDIDO,
} from "@domain/queue/pedidoDeCorte";
import { MENSAGEM_HORARIO_OCUPADO } from "@domain/schedule/encaixe";
import { comFuso, quandoDoPedido } from "@domain/queue/horarioDoCorte";
import { contaComMultas, lembreteDaMulta, origemDaMulta, reais } from "@domain/queue/multasPendentes";
import { usePreviaDoDesconto } from "@hooks/usePreviaDoDesconto";
import { descontoDoCupom, fimDoErro, mensagemDoCupom } from "@domain/campanhas";
import { avisoDeFimDaCampanha } from "@utils/avisoDeFimDaCampanha";
import { useMultasPendentes } from "@hooks/useMultasPendentes";
import { useMeusCupons } from "@hooks/useMeusCupons";
import { EscolhaDeCupom } from "@components/EscolhaDeCupom";
import { pendenciasDoErro } from "@domain/pagamento/pendencia";
import { usePendenciaStore } from "@stores/pendenciaStore";
import { usePendenciasAoEscolher } from "@hooks/usePendenciasAoEscolher";
import { acaoPrincipal, opcoesDoMenu, MENSAGEM_SO_AGENDA, OpcaoDoMenu, type Intencao } from "@domain/professional/modo";
import { mensagemDoErro } from "@domain/erros/mensagemDoErro";
import { PedirEncaixeModal } from "@components/PedirEncaixeModal";
import { CHAVE_DO_ENCAIXE, horarioDoEncaixe, mensagemDoEncaixe } from "@domain/encaixe/pedido";
import { clientesAntesDe } from "@domain/encaixe/horarios";
import { useRecurso } from "@hooks/useRecursos";
import { useMudarMonitoramentoDeVaga } from "@hooks/useVagas";
import { PERGUNTA_DO_GRUPO, tiposParaMonitorar } from "@domain/vaga/vaga";
import type { ModoDoGrupo } from "@services/vagaService";
import { useQueueStore } from "@stores/queueStore";
import { encaixeService } from "@services/encaixeService";
import { queueService } from "@services/queueService";
import { useEncaixeStore } from "@stores/encaixeStore";
import { useTema } from "@hooks/useTema";
import { veuDoTema } from "@domain/tema";

// Sombra do card de resumo (verde escuro sobre fundo claro). Este e um dos
// POUCOS lugares com sombra legitima: no Pencil o "Resumo" sobre `forest` e um
// dos 13 elementos que a tem. Nao usa a `floatingShadow` compartilhada porque
// aquela e calibrada p/ superficie clara e some sobre o forest.
const summaryShadow = {
  // tema-fixo: a sombra e do resumo forest, o mesmo nos dois temas.
  shadowColor: "#163300",
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.15,
  shadowRadius: 16,
  elevation: 4,
};

type RouteParams = {
  professionalId: string;
  professionalName: string;
  establishmentId: string;
  establishmentName: string;
  estimatedWaitMinutes: number;
  establishmentOpen?: boolean;
  // Profissional em "Fora": a entrada na fila nao age; o caminho e o corte.
  profissionalFora?: boolean;
  // Profissional "so agenda" (Backend 8e6c00f): sem fila e sem corte — so agendar.
  soAgenda?: boolean;
  // Seleção restaurada ao voltar do portão de auth (visitante que logou).
  serviceItemIds?: string[];
  // Tamanho da fila do profissional: a posição do cliente é este número + 1.
  queueCount?: number;
  // fluxo-sem-tela-duplicada (André, 03/11): o botão tocado na loja; a tela só confirma essa intenção.
  intencao?: Intencao;
};

// Fora do corpo do componente: o relogio so e lido no toque, nunca no render.
const agora = () => Date.now();

// tema-fixo: branco sobre o resumo forest da escolha, nos dois temas
const BRANCO_SOBRE_O_RESUMO = "#FFFFFFB3";

export function ServiceSelection() {
  const { cores, tema } = useTema();
  const insets = useSafeAreaInsets();
  // mais-opcoes-cortado (André, 22/10): os botões do rodapé sobem acima da barra de abas.
  const tabBarInset = useTabBarInset();
  const rodape = Math.max(30, tabBarInset + 16);
  const route = useRoute();
  const navigation = useNavigation<AppNavigatorRoutesProps>();
  const {
    professionalId,
    professionalName,
    establishmentId,
    establishmentName,
    estimatedWaitMinutes,
    establishmentOpen,
    serviceItemIds,
    queueCount,
    profissionalFora,
    soAgenda = false,
    intencao,
  } = route.params as RouteParams;
  // Ausente = aberta (fluxos legados). false = fila fechada agora.
  const storeOpen = establishmentOpen ?? true;
  const situacao = { soAgenda, fora: !!profissionalFora, lojaAberta: storeOpen, intencao };
  const principal = acaoPrincipal(situacao);
  // A estimativa da fila (posicao, horario, multa) so vale quando a acao e entrar nela.
  const vaiPraFila = principal === "fila";

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const accessToken = useAuthStore((s) => s.accessToken);
  const usuario = useAuthStore((s) => s.user);
  const addPendingSwap = usePendingSwapStore((s) => s.addPending);
  const guardarPedidoDeCorte = usePedidoDeCorteStore((s) => s.adicionar);

  const [servicosLidos, setServices] = useState<ServiceItemResponse[]>([]);
  // O profissional editou o tempo com a tela aberta: o snapshot da loja (WS)
  // traz o novo e ele vale por cima do que foi lido ao abrir.
  const snapshot = useSnapshotDaLoja(establishmentId);
  const doSnapshot = snapshot?.find((p) => p.id === professionalId)?.service_items;
  const services = comTempoAtual(servicosLidos, doSnapshot);
  // O preco mudou com a tela aberta: rele os servicos (preco, taxas e o que o profissional recebe vem juntos).
  const precosNovos = precosMudados(servicosLidos, doSnapshot);
  const [selectedIds, setSelectedIds] = useState<string[]>(serviceItemIds ?? []);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showSchedule, setShowSchedule] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [showEsperaDaTroca, setShowEsperaDaTroca] = useState(false);
  const [isRequestingCut, setIsRequestingCut] = useState(false);
  // Pedido de corte com dia e horario (S26): o menu abre a escolha do horario.
  const [showCorte, setShowCorte] = useState(false);
  const [isPublishingSwap, setIsPublishingSwap] = useState(false);
  // "Agora" ancorado na ABERTURA da tela: Date.now() no render e impuro
  // (react-hooks/purity) e faria a previsao pular a cada re-render. Mesmo
  // padrao do QueueStatus.
  const [openedAt] = useState(() => Date.now());

  useEffect(() => {
    establishmentService
      .getServiceItemsByProfessional(professionalId)
      .then(({ data }) => {
        setServices(data);
        setIsLoading(false);
      })
      .catch((err) => {
        setError(mensagemDoErro(err, "Erro ao carregar serviços"));
        setIsLoading(false);
      });
  }, [professionalId]);

  useEffect(() => {
    if (!precosNovos) return;
    // Falhou? Fica o que estava na tela; a proxima mudanca do snapshot tenta de novo.
    establishmentService
      .getServiceItemsByProfessional(professionalId)
      .then(({ data }) => setServices(data))
      .catch(() => {});
  }, [precosNovos, professionalId]);

  function toggleService(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id],
    );
  }

  const selectedServices = services.filter((s) => selectedIds.includes(s.id));
  const totalPrice = selectedServices.reduce((sum, s) => sum + s.price, 0);
  // Multas pendentes entram na conta, separadas do servico (Backend 389a152).
  const { data: pendentes } = useMultasPendentes();
  // Pagamento pendente (CLI-35): avisa ja no toque, com o "Pagar".
  const pagamentosPendentes = usePendenciasAoEscolher();
  function semPendencia(): boolean {
    // sem-agendar-consigo-mesmo (André, 01/12): redundância da lista da loja — se o
    // profissional escolhido é o próprio usuário (id ou e-mail), nada é marcado.
    if (ehOProprioProfissional(usuario, professionalId)) {
      setShowMoreOptions(false);
      alertaTipado(AVISO_CONSIGO_MESMO.titulo, AVISO_CONSIGO_MESMO.mensagem, [{ text: "Ok" }], { tipo: "atencao" });
      return false;
    }
    if (pagamentosPendentes.length === 0) {
      // cpf-do-cliente (DEC-522): com o Asaas ligado, sem CPF não entra na fila nem agenda.
      if (!avisarSeFaltaCpf()) return true;
      setShowMoreOptions(false);
      return false;
    }
    setShowMoreOptions(false);
    usePendenciaStore.getState().avisar(pagamentosPendentes);
    return false;
  }
  // posthog-no-app (DEC-501): a escolha vale quando a pessoa segue com ela (fila, agendar ou solicitar), uma vez por visita.
  const [mediuEscolha, setMediuEscolha] = useState(false);
  function medirEscolha() {
    if (mediuEscolha || selectedServices.length === 0) return;
    setMediuEscolha(true);
    void medir("escolheu_servicos", { quantos: faixaDeServicos(selectedServices.length), preco: faixaDePreco(totalPrice) });
  }
  function abrirAgendar() {
    if (!semPendencia()) return;
    medirEscolha();
    setShowSchedule(true);
  }

  // pedir-encaixe (CLI-25, DEC-143/190): atras da chave 'encaixe'; so na fila viva de hoje (nao "so agenda").
  const encaixeLigado = useRecurso(CHAVE_DO_ENCAIXE);
  const [encaixeEm, setEncaixeEm] = useState<Date | null>(null);
  const [enviandoEncaixe, setEnviandoEncaixe] = useState(false);
  function abrirEncaixe() {
    setShowMoreOptions(false);
    if (!isAuthenticated || !accessToken) {
      goToLoginAndComeBack();
      return;
    }
    abrirAgendar();
  }
  // vagas-e-monitoramento (CLI-1, DEC-191; sem chave): quem nao esta na fila deste profissional pede o aviso de
  // vaga, que vale ate o fim do expediente e vira atendimento so ao aceitar. Ponto previsto (em alinhamento com o
  // André): com 2+ servicos, "os dois ou o que vier primeiro"; por ora, um servico so.
  const naFilaDele = useQueueStore((s) => s.activeQueue?.professionalId === professionalId);
  const { pedir: pedirMonitoramento, pedirGrupo } = useMudarMonitoramentoDeVaga();
  async function pedirAvisosDeVaga(modo: ModoDoGrupo | null) {
    const base = { establishment_id: establishmentId, professional_id: professionalId };
    const tipos = tiposParaMonitorar(selectedServices.map((s) => s.serviceItemType));
    try {
      if (modo && tipos.length > 1) await pedirGrupo.mutateAsync({ ...base, service_types: tipos, mode: modo });
      else await pedirMonitoramento.mutateAsync({ ...base, service_type: tipos[0] });
      Alert.alert("Aviso pedido", `Se abrir uma vaga com ${professionalName} hoje, avisamos. Quem aceitar primeiro leva.`);
    } catch (e) {
      Alert.alert("Avisar se abrir vaga", mensagemDoErro(e, "Não foi possível pedir o aviso agora. Tente de novo."));
    }
  }
  function avisarSeAbrirVaga() {
    setShowMoreOptions(false);
    if (!isAuthenticated || !accessToken) {
      goToLoginAndComeBack();
      return;
    }
    if (selectedServices.length === 0) {
      Alert.alert("Avisar se abrir vaga", "Escolha o serviço primeiro.");
      return;
    }
    if (tiposParaMonitorar(selectedServices.map((s) => s.serviceItemType)).length <= 1) {
      void pedirAvisosDeVaga(null);
      return;
    }
    // DEC-191: curto, sem falar de fila nem das vagas dos outros.
    Alert.alert("Avisar se abrir vaga", PERGUNTA_DO_GRUPO, [
      { text: "Os dois", onPress: () => void pedirAvisosDeVaga("ALL") },
      { text: "O que vier primeiro", onPress: () => void pedirAvisosDeVaga("ANY") },
    ]);
  }
  async function pedirEncaixe(valor: number) {
    const horario = encaixeEm;
    if (!horario || !accessToken || enviandoEncaixe) return;
    setEnviandoEncaixe(true);
    try {
      // encaixe-sem-a-fila (varredura 12): sem saber quem está na frente, o pedido não sai. Antes, a falha da leitura
      // virava "0 clientes antes" e o profissional via um pedido errado.
      const fila = await queueService
        .getQueue(professionalId, establishmentId, accessToken)
        .then((r) => r.data?.attendancesInQueue ?? []);
      const { data } = await encaixeService.criar(
        {
          professional_id: professionalId,
          service_item_ids: selectedIds,
          ahead_count: clientesAntesDe(fila, horario.getTime()),
          desired_time: comFuso(horario),
          extra: valor,
        },
        accessToken,
      );
      if (data?.id) useEncaixeStore.getState().lembrar(data.id, { loja: establishmentName, ofertaDoCliente: valor });
      setEncaixeEm(null);
      Alert.alert("Pedido de encaixe enviado", "O profissional responde por aqui. Acompanhe em Atendimentos.");
    } catch (e) {
      if (avisarCpfExigido(e)) {
        setEncaixeEm(null);
        return;
      }
      Alert.alert("Encaixe", mensagemDoEncaixe((e as { response?: { data?: { code?: string } } })?.response?.data?.code));
    } finally {
      setEnviandoEncaixe(false);
    }
  }
  const multas = pendentes?.penalties ?? [];
  const [showMultas, setShowMultas] = useState(false);
  const [conferindo, setConferindo] = useState(false);
  // cupom-em-configuracoes: um cupom ativo por corte, escolhido aqui. O que saiu
  // da lista (usado, vencido) deixa de valer sem a pessoa ter de desmarcar.
  const cuponsAtivos = useMeusCupons();
  const [cupomEscolhido, setCupomEscolhido] = useState<string | null>(null);
  const cupomId = cuponsAtivos.some((c) => c.id === cupomEscolhido) ? cupomEscolhido : null;
  // cupom-abate-no-resumo (André, 24/10): o cupom abate so os servicos; a multa nunca entra
  // no desconto. O botao usa servicos - cupom + multa.
  // desconto-para-novo-cliente-no-link: o visitante que veio de um link ve o desconto da previa publica.
  const descontoDaPrevia = usePreviaDoDesconto(selectedIds, !isAuthenticated);
  const desconto = isAuthenticated ? descontoDoCupom(cuponsAtivos.find((c) => c.id === cupomId), totalPrice) : Math.min(descontoDaPrevia, totalPrice);
  const conta = contaComMultas(totalPrice, multas, desconto);
  const totalMinutes = selectedServices.reduce(
    (sum, s) => sum + duracaoDoServico(s),
    0,
  );

  // Vai pra fila. Hoje sempre "agora" (sem targetTime): o agendamento #40 foi
  // revertido para "em breve" ate o backend honrar a intencao (HANDOFF §12.1). O
  // parametro targetTime segue aqui para religar o agendamento sem retrabalho.
  // Portao de auth: a verificacao de token acontece AQUI, ja com os servicos
  // escolhidos. Visitante -> login/cadastro levando a selecao (e o targetTime);
  // ao autenticar, o Login/SignUp redireciona pra queueStatus e cria o atendimento.
  function goToQueue(targetTime?: string) {
    const payload = {
      professionalId,
      professionalName,
      establishmentId,
      establishmentName,
      estimatedWaitMinutes,
      serviceItemIds: selectedIds,
      ...(targetTime ? { targetTime } : {}),
      ...(cupomId ? { couponCampaignId: cupomId } : {}),
    };
    if (!isAuthenticated) {
      navigation.navigate("login", { redirectTo: "queueStatus", ...payload });
      return;
    }
    medirEscolha();
    navigation.navigate("queueStatus", payload);
  }

  function handleConfirm() {
    if (!semPendencia()) return;
    // lembrar-multa-pendente-ao-entrar-na-fila (André, 24/10): a cada tentativa, quem tem multa pendente e lembrado
    // da fatura antes de seguir; Cancelar nao entra. A multa e cobrada no corte novo pelo Backend.
    const lembrete = lembreteDaMulta(multas);
    if (lembrete) {
      alertaTipado(lembrete.titulo, lembrete.mensagem, [
        { text: lembrete.cancelar, style: "cancel" },
        { text: lembrete.continuar, onPress: () => { void conferirCruzamentoEEntrar(); } },
      ], { tipo: "dinheiro", selo: "Multa", cancelable: false });
      return;
    }
    void conferirCruzamentoEEntrar();
  }

  // cliente-em-duas-lojas (DEC-600): quem tem horario em outra loja e avisado antes de entrar na fila. So avisa: sem a
  // resposta (visitante, servidor sem a rota, sem rede), a entrada segue como sempre.
  async function conferirCruzamentoEEntrar() {
    if (!isAuthenticated || !accessToken) {
      avisarChegadaEEntrar();
      return;
    }
    setConferindo(true);
    const cruzamento = await cruzamentoService
      .conferir({ professionalId, serviceItemIds: selectedIds }, accessToken)
      .then(({ data }) =>
        mensagemDoCruzamento(data, {
          servicos: selectedServices.map((x) => x.customName).join(", "),
          horario: new Date(agora() + estimatedWaitMinutes * 60000),
          fila: true,
        }),
      )
      .catch(() => null);
    setConferindo(false);
    if (!cruzamento) {
      avisarChegadaEEntrar();
      return;
    }
    Alert.alert(
      CRUZA_TITULO,
      cruzamento,
      [
        { text: CRUZA_ENTRAR, onPress: () => avisarChegadaEEntrar() },
        { text: CRUZA_FECHAR, style: "cancel" },
      ],
      // O fechar e o X da caixa, como no horario ocupado (DEC-535). O tipo do Alert so conhece o que e do sistema.
      { tipo: "atencao", cancelarNoX: true } as never,
    );
  }

  function avisarChegadaEEntrar() {
    // aviso-de-chegada-na-entrada (André, 22/10): com menos de 1 h de espera, um
    // aviso diz até que horas estar na loja; Cancelar não entra na fila.
    const aviso = avisoDeChegada(estimatedWaitMinutes, agora(), { filaLivre: estimatedWaitMinutes <= 0 });
    if (!aviso) {
      goToQueue();
      return;
    }
    alertaTipado(aviso.titulo, aviso.mensagem, [
      { text: aviso.cancelar, style: "cancel" },
      { text: aviso.confirmar, onPress: () => goToQueue() },
    ], { tipo: "atencao" });
  }

  // Portão de auth das ações que NÃO entram na fila (corte, troca): o visitante
  // volta pra ESTA tela com a seleção preservada, em vez de cair na fila.
  function goToLoginAndComeBack() {
    navigation.navigate("login", {
      redirectTo: "serviceSelection",
      professionalId,
      professionalName,
      establishmentId,
      establishmentName,
      estimatedWaitMinutes,
      serviceItemIds: selectedIds,
      establishmentOpen,
    });
  }

  // Troca (C13, fatia 2): quem está FORA da fila publica uma oferta EARLIER —
  // posição implícita = fim. Se alguém da fila aceitar, ele cede a vaga (vai pro
  // fim) e o atendimento do solicitante NASCE naquele lugar. Os serviços vão na
  // publicação porque a fila precisa da duração para recalcular os ETAs.
  // pedido-de-fora-da-fila (DEC-289): o "Entrar por troca" pergunta quanto a pessoa espera; o pedido sai na escolha.
  function abrirEsperaDaTroca() {
    if (selectedIds.length === 0 || isPublishingSwap) return;
    if (!semPendencia()) return;
    setShowMoreOptions(false);
    if (!isAuthenticated || !accessToken) {
      goToLoginAndComeBack();
      return;
    }
    setShowEsperaDaTroca(true);
  }

  async function handleRequestSwap(waitMinutes: EsperaDoPedido) {
    setShowEsperaDaTroca(false);
    if (selectedIds.length === 0 || isPublishingSwap || !accessToken) return;
    setIsPublishingSwap(true);
    try {
      const { data: offer } = await swapOfferService.create(
        { professionalId, serviceItemIds: selectedIds, direction: "EARLIER", waitMinutes },
        accessToken,
      );
      // Guarda o contexto: o atendimento nasce no ACEITE, sem passar pelo app —
      // sem isso não teríamos os nomes para montar a fila local depois.
      await addPendingSwap({
        offerId: offer.id,
        professionalId,
        professionalName,
        establishmentId,
        establishmentName,
        estimatedWaitMinutes,
        expiresAt: offer.expiresAt ?? null,
      });
      setShowMoreOptions(false);
      Alert.alert(
        "Pedido publicado",
        "Quem está na fila pode ceder o lugar para você. Se alguém aceitar, você entra na fila naquela posição — acompanhe em Atendimentos.",
      );
      navigation.navigate("home", undefined, { pop: true });
    } catch (error: any) {
      if (avisarCpfExigido(error)) return;
      Alert.alert(
        "Não foi possível publicar",
        outOfQueueOfferErrorMessage(
          error.response?.data?.code,
          error.response?.status,
        ),
      );
    } finally {
      setIsPublishingSwap(false);
    }
  }

  // Fila fechada agora: "Solicitar corte" (BUG5 C2) — pedido sob aprovação com
  // validade de 5min. Visitante loga e volta pra cá com a seleção intacta.
  // O menu so abre a escolha de quando; o pedido sai em handleRequestCut.
  function abrirPedidoDeCorte() {
    if (selectedIds.length === 0 || isRequestingCut) return;
    if (!semPendencia()) return;
    setShowMoreOptions(false);
    if (!isAuthenticated || !accessToken) {
      goToLoginAndComeBack();
      return;
    }
    medirEscolha();
    setShowCorte(true);
  }

  // `horario` null = "assim que abrir" (o desiredTime nao vai).
  async function handleRequestCut(horario: Date | null) {
    if (selectedIds.length === 0 || isRequestingCut || !accessToken) return;
    setIsRequestingCut(true);
    try {
      const { data: pedido } = await cutRequestService.create(
        {
          professionalId,
          establishmentId,
          serviceItemIds: selectedIds,
          ...(horario ? { desiredTime: comFuso(horario) } : {}),
          // cupom-ativado-nao-computado (24/10): o pedido de corte tambem leva o cupom do toggle; antes so a
          // fila e o agendar o enviavam e o corte saia sem desconto.
          ...(cupomId ? { coupon_campaign_id: cupomId } : {}),
        },
        accessToken,
      );
      void medir("solicitou", { tipo: horario ? "agendamento" : "atendimento" });
      // Guarda o pedido: e o que deixa o app avisar a RESPOSTA (usePedidoDeCorte).
      // Sem isto o cliente nunca sabia se foi aceito (teste de 25/09).
      const guardado = pedidoDaResposta(pedido, { professionalId, professionalName, establishmentId, establishmentName }, agora());
      await guardarPedidoDeCorte(guardado);
      // Pedido para outro dia (DEC-27): sem prazo — o profissional decide quando
      // abrir a agenda daquele dia (o aviso diz isso em vez da hora).
      // DEC-302: em dia sem agenda o servidor pode ter ajustado o horario (ate 10 min); mostra o que vale.
      const valendo = horarioDoPedido(pedido, horario);
      const enviado = avisoDoPedidoEnviado(
        guardado,
        valendo ? quandoDoPedido(valendo, agora()) : undefined,
        !!pedido.agenda_requested,
      );
      Alert.alert(enviado.titulo, enviado.mensagem, [{ text: "Ok" }]);
      navigation.navigate("home", undefined, { pop: true });
    } catch (error: any) {
      medirRecusa(error);
      // Pagamento pendente (CLI-30): o aviso com o "Pagar", no lugar do erro.
      const pendencias = pendenciasDoErro(error);
      if (pendencias) {
        usePendenciaStore.getState().avisar(pendencias);
        return;
      }
      // multa-bloqueia-entrada (DEC-83): com duas multas pendentes, o aviso com o "Pagar multa".
      if (avisarLimiteDeMultas(error) || avisarCpfExigido(error)) return;
      const code = error.response?.data?.code;
      // Cupom que nao vale mais (422 COUPON_NOT_ACTIVE): o pedido nao saiu; o cupom sai da escolha e o aviso diz por que.
      if (code === "COUPON_NOT_ACTIVE") {
        setCupomEscolhido(null);
        Alert.alert("Cupom", mensagemDoCupom(error));
        return;
      }
      // Promocao que acabou (409 CAMPAIGN_ENDED / CAMPAIGN_SOLD_OUT): o modal certo e o cupom sai da escolha.
      const fim = fimDoErro(error);
      if (fim) {
        setCupomEscolhido(null);
        avisoDeFimDaCampanha(fim);
        return;
      }
      const msg = error.response?.data?.fieldErrors?.desiredTime
        ? "Esse horário já passou. Escolha outro."
        : code === "PROFESSIONAL_AGENDA_ONLY"
          ? MENSAGEM_SO_AGENDA
          : code === "AGENDA_SLOT_REQUESTED"
          ? MENSAGEM_HORARIO_JA_PEDIDO
          : code === "AGENDA_SLOT_TAKEN" // DEC-515: o horario ja e de alguem
          ? MENSAGEM_HORARIO_OCUPADO
          : code === "CUT_REQUEST_NOT_ALLOWED"
          ? // Desde o Backend d8039b5 (DEC-27) o servidor aceita o pedido com o
            // profissional em Fora; o codigo so volta de backend anterior.
            `${professionalName || "Este profissional"} não está recebendo pedidos agora. Escolha outro horário, ou agende.`
          : mensagemDoErro(error, "Erro ao enviar o pedido de atendimento");
      Alert.alert("Erro", msg);
    } finally {
      setIsRequestingCut(false);
    }
  }

  // Menu "Mais opções": tudo que não é a ação primária da tela. Com a loja
  // fechada a primária é agendar, então o corte entra aqui; com a fila aberta o
  // agendar mora aqui (DEC-178). A troca vale nos dois.
  const todasAsOpcoes: Record<OpcaoDoMenu, MoreOption> = {
    schedule: {
      key: "schedule",
      icon: Calendar,
      title: "Agendar",
      description: "Escolha outro dia ou horário com este profissional.",
      onPress: () => {
        setShowMoreOptions(false);
        abrirAgendar();
      },
    },
    cut: {
      key: "cut",
      icon: Scissors,
      title: "Solicitar atendimento", // DEC-459: no lugar de "Solicitar corte" (serve so a corte)
      // DEC-27: o cliente sempre pode pedir; quem decide e o profissional.
      description: profissionalFora
        ? "A fila está fechada — solicite o atendimento e o profissional decide."
        : "A loja está fechada — solicite o atendimento e o profissional decide.",
      disabled: isRequestingCut,
      onPress: abrirPedidoDeCorte,
    },
    swap: {
      key: "swap",
      icon: Repeat2,
      title: "Entrar por troca",
      description: "Alguém que já está na fila pode ceder o lugar para você — sem custo.",
      disabled: isPublishingSwap,
      onPress: abrirEsperaDaTroca,
    },
  };
  // Com a fila fechada (DEC-6) a principal e agendar e o menu leva so o corte.
  // "So agenda" nao tem menu — nao ha nada alem de agendar.
  const opcoesDaSituacao: MoreOption[] = opcoesDoMenu(situacao).map((k) => todasAsOpcoes[k]);
  // pedir-encaixe (DEC-143): logo abaixo de agendar/pedir corte, antes da troca.
  const podeEncaixe = encaixeLigado && !soAgenda && !profissionalFora && storeOpen && intencao !== "agendar";
  const opcaoDoEncaixe: MoreOption = {
    key: "encaixe",
    icon: Clock,
    title: "Solicitar encaixe",
    description: "Peça um horário já ocupado na fila de hoje, oferecendo um valor a mais.",
    onPress: abrirEncaixe,
  };
  // vagas-e-monitoramento (DEC-191): a outra porta do menu Encaixe, sem chave; so para quem nao esta na fila dele.
  const podeAvisarVaga = !soAgenda && !profissionalFora && storeOpen && !naFilaDele && intencao !== "agendar";
  const opcaoDaVaga: MoreOption = {
    key: "vaga",
    icon: BellRing,
    title: "Avisar se abrir vaga",
    description: "Se a fila andar mais rápido e abrir um horário hoje, avisamos você.",
    onPress: avisarSeAbrirVaga,
  };
  const doEncaixe = [...(podeEncaixe ? [opcaoDoEncaixe] : []), ...(podeAvisarVaga ? [opcaoDaVaga] : [])];
  const moreOptions: MoreOption[] =
    doEncaixe.length > 0
      ? [...opcoesDaSituacao.filter((o) => o.key !== "swap"), ...doEncaixe, ...opcoesDaSituacao.filter((o) => o.key === "swap")]
      : opcoesDaSituacao;

  if (isLoading) {
    // O esqueleto tem de comecar na MESMA altura da tela pronta, senao o
    // conteudo PULA quando carrega. `pt={60}` era chute; o cabecalho real usa
    // `safe-area + 12`.
    return (
      <VStack flex={1} px={16} style={{ paddingTop: insets.top + 12 }} pb={30} bg="$brandBackground">
        <VStack mt="$6">
          <SkeletonList count={4} />
        </VStack>
      </VStack>
    );
  }

  if (error) {
    // O esqueleto tem de comecar na MESMA altura da tela pronta, senao o
    // conteudo PULA quando carrega. `pt={60}` era chute; o cabecalho real usa
    // `safe-area + 12`.
    return (
      <VStack flex={1} px={16} style={{ paddingTop: insets.top + 12 }} pb={30} bg="$brandBackground">
        <Center flex={1}>
          <Text color="$brandDanger" textAlign="center">{error}</Text>
          <Button title="Voltar" mt="$4" onPress={() => navigation.goBack()} />
        </Center>
      </VStack>
    );
  }

  return (
    <VStack flex={1} pb={30} bg="$brandBackground">
      <Box px={16}>
        <ScreenHeader title="SELECIONAR SERVIÇOS" />
        {/* O nome leva a "Informacoes do profissional" (foto, servicos, o
            telefone so como texto). O contato saiu daqui (Andre, 05/10). O
            recuo de 52 alinha com o titulo, como o subtitulo do cabecalho. */}
        <TouchableOpacity
          onPress={() =>
            navigation.navigate("professionalInfo", { professionalId, establishmentId, professionalName })
          }
          accessibilityRole="button"
          accessibilityLabel={`Ver informações de ${professionalName}`}
          testID="ver-profissional"
          style={{ marginLeft: 52, marginTop: -12 }}
        >
          <HStack alignItems="center" gap="$1.5">
            <Text size="sm" color="$brandTextSecondary" numberOfLines={2} flexShrink={1}>
              Com{" "}
              <Text size="sm" color="$brandTextPrimary" fontFamily="$heading" textDecorationLine="underline">
                {professionalName}
              </Text>
              {` · ${establishmentName}`}
            </Text>
            <Info size={14} color={cores.textPrimary} />
          </HStack>
        </TouchableOpacity>
      </Box>

      {services.length === 0 ? (
        <Center flex={1} px={16}>
          <Text color="$brandTextSecondary" textAlign="center">
            Nenhum serviço disponível para este profissional
          </Text>
          <Button title="Voltar" mt="$4" onPress={() => navigation.goBack()} />
        </Center>
      ) : (
        <>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 200 + (rodape - 30) }}
          >
            <VStack gap="$2.5">
              {services.map((service) => {
                const isSelected = selectedIds.includes(service.id);
                return (
                  <TouchableOpacity
                    key={service.id}
                    onPress={() => toggleService(service.id)}
                    testID={`service-${service.id}`}
                  >
                    <HStack
                      bg={isSelected ? "$greenTint" : "$brandSurface"}
                      p="$4"
                      borderRadius={16}
                      borderWidth={isSelected ? 1.5 : 0}
                      borderColor="$onGreenTint"
                      gap="$3"
                      alignItems="center"
                    >
                      {/* Caixa de selecao: cheia quando marcado, contorno quando
                          nao — o estado tem de ler sem depender so da cor. */}
                      <Center
                        width={22}
                        height={22}
                        borderRadius={6}
                        bg={isSelected ? "$selecionado" : "transparent"}
                        borderWidth={isSelected ? 0 : 1.5}
                        borderColor="$brandBorder"
                      >
                        {isSelected && <Check size={14} color={cores.onSelecionadoBranco} />}
                      </Center>
                      <VStack flex={1} gap="$0.5">
                        <Text fontFamily="$heading" fontSize="$sm" color="$brandTextPrimary">
                          {service.customName}
                        </Text>
                        <Text size="xs" color="$brandTextSecondary">
                          {duracaoDoServico(service)} min
                        </Text>
                      </VStack>
                      <Text fontFamily="$heading" fontSize="$sm" color="$brandTextPrimary">
                        {formatarReais(service.price)}
                      </Text>
                    </HStack>
                  </TouchableOpacity>
                );
              })}
            </VStack>

            {/* Resumo (Pencil): o que a escolha significa em tempo e posicao,
                ANTES de confirmar. So aparece com servico marcado — sem selecao
                nao ha duracao nem preco a resumir. */}
            {selectedIds.length > 0 && (
              <VStack
                // tema-fixo: o resumo e o forest com texto branco, igual nos dois temas.
                bg="$forest"
                borderRadius={18}
                gap="$2.5"
                p="$4.5"
                mt="$4"
                style={summaryShadow}
              >
                <HStack justifyContent="space-between" alignItems="center">
                  <Text size="sm" color={BRANCO_SOBRE_O_RESUMO}>
                    Duração estimada
                  </Text>
                  <Text fontFamily="$heading" fontSize="$sm" color="$brandGreen">
                    {formatWaitTime(totalMinutes)}
                  </Text>
                </HStack>
                {/* Posicao so entra quando a tela sabe o tamanho da fila. Quem
                    chega aqui por outro caminho (volta do login) nao recebe o
                    dado — melhor omitir a linha do que chutar um numero. */}
                {queueCount != null && vaiPraFila && mostraPosicao(snapshot, professionalId) && (
                  <HStack justifyContent="space-between" alignItems="center">
                    <Text size="sm" color={BRANCO_SOBRE_O_RESUMO}>
                      Sua posição
                    </Text>
                    <Text fontFamily="$heading" fontSize="$sm" color="$brandGreen">
                      {queueCount + 1}º da fila
                    </Text>
                  </HStack>
                )}
                {vaiPraFila && (
                  <HStack justifyContent="space-between" alignItems="center">
                    <Text size="sm" color={BRANCO_SOBRE_O_RESUMO}>
                      Começa por volta de
                    </Text>
                    <Text fontFamily="$heading" fontSize="$sm" color="$brandGreen">
                      {estimatedStartTime(openedAt, estimatedWaitMinutes)}
                    </Text>
                  </HStack>
                )}
                {/* cupom-abate-no-resumo: o total dos servicos SEM a multa; com o cupom ligado, o valor
                    cheio riscado e, abaixo, "Valor com cupom". */}
                <HStack justifyContent="space-between" alignItems="center" testID="total-dos-servicos">
                  <Text size="sm" color={BRANCO_SOBRE_O_RESUMO}>
                    Total dos serviços
                  </Text>
                  <Text
                    fontFamily="$heading"
                    fontSize="$sm"
                    color="$brandGreen"
                    textDecorationLine={desconto > 0 ? "line-through" : "none"}
                    testID="servicos-valor-cheio"
                  >
                    {formatarReais(totalPrice)}
                  </Text>
                </HStack>
                {desconto > 0 && (
                  <HStack justifyContent="space-between" alignItems="center" testID="valor-com-cupom">
                    <Text size="sm" color={BRANCO_SOBRE_O_RESUMO}>
                      Valor com cupom
                    </Text>
                    <Text fontFamily="$heading" fontSize="$sm" color="$brandGreen">
                      {formatarReais(conta.servicoComCupom)}
                    </Text>
                  </HStack>
                )}
                {/* DEC-1 (Andre, 01/10): a multa nao aparece na escolha — so no
                    total, numa linha somada ao valor, com o link para a explicacao
                    (cada multa: motivo, quem, quando). Nem a regra da saida
                    (Andre, 05/10): ela fica nos Termos e nos avisos da fila. */}
                {multas.length > 0 && (
                  <HStack justifyContent="space-between" alignItems="center" testID="multas-pendentes">
                    <TouchableOpacity onPress={() => setShowMultas(true)} testID="ver-multas">
                      <Text size="sm" color={BRANCO_SOBRE_O_RESUMO} textDecorationLine="underline">
                        Multa pendente · entenda
                      </Text>
                    </TouchableOpacity>
                    <Text fontFamily="$heading" fontSize="$sm" color="$brandGreen">+ {reais(conta.totalMultas)}</Text>
                  </HStack>
                )}
                {/* detalhes-do-pagamento (André, 24/10): o rotulo e "Detalhes do pagamento"; o
                    "Saiba mais" explica a taxa e que abatimento em multa nao conta em campanha,
                    com o artigo do Suporte (DEC-96) a um toque. */}
                <HStack justifyContent="space-between" alignItems="center" gap="$3" testID="preco-explicacao">
                  <Text size="xs" color={BRANCO_SOBRE_O_RESUMO} flex={1}>
                    Detalhes do pagamento
                  </Text>
                  <SaibaMaisDoPreco color="$brandGreen" detalhado />
                </HStack>
              </VStack>
            )}
            {/* cupom-abate-no-resumo: o toggle "usar cupom" logo abaixo do card verde. */}
            {selectedIds.length > 0 && (
              <EscolhaDeCupom cupons={cuponsAtivos} escolhido={cupomId} onEscolher={setCupomEscolhido} />
            )}
          </ScrollView>

          {selectedIds.length > 0 && (
            <VStack position="absolute" style={{ bottom: rodape }} left={20} right={20} gap="$2" testID="rodape-da-escolha">
              {/* Uma ação primária só (Andre 2026-08-01): loja aberta = entrar na
                  fila; fechada = agendar (badge AGENDAR). DEC-178 (André, 03/11):
                  sem segunda porta, o agendar também vai ao menu. O resto —
                  solicitar corte, entrar por troca — vive no menu "Mais opções". */}
              {/* Fila fechada (DEC-6, 02/10): a principal e agendar e o pedido de
                  corte fica no menu — nunca "Entrar na fila". */}
              {principal === "fila" ? (
                <Button
                  title={`Entrar na fila · ${formatarReais(conta.total)}`}
                  testID="primary-queue"
                  isLoading={conferindo}
                  onPress={handleConfirm}
                />
              ) : (
                <Button
                  title={`Agendar · ${formatarReais(conta.total)}`}
                  testID="primary-schedule"
                  onPress={abrirAgendar}
                />
              )}
              {/* DEC-178 (André, 03/11): sem a segunda porta; o agendar mora no "Mais opções". */}
              {soAgenda && (
                <Text size="xs" color="$brandTextSecondary" textAlign="center" testID="so-agenda">
                  {MENSAGEM_SO_AGENDA}
                </Text>
              )}
              {moreOptions.length > 0 && (
                <Button
                  title="Mais opções"
                  variant="outline"
                  testID="more-options"
                  onPress={() => setShowMoreOptions(true)}
                />
              )}
            </VStack>
          )}
        </>
      )}

      <MoreOptionsModal
        visible={showMoreOptions}
        subtitle={`${professionalName} · ${selectedIds.length} ${
          selectedIds.length === 1 ? "serviço selecionado" : "serviços selecionados"
        }`}
        options={moreOptions}
        onClose={() => setShowMoreOptions(false)}
      />

      {/* pedido-de-fora-da-fila (DEC-289): quanto espera alguém ceder o lugar. Sem entrar no fim nem agendar. */}
      <MoreOptionsModal
        visible={showEsperaDaTroca}
        title="Quanto você espera?"
        subtitle="Se ninguém da fila ceder o lugar até lá, o pedido acaba sozinho."
        options={ESPERAS_DO_PEDIDO.map((e) => ({
          key: `espera-${e.minutos}`,
          title: e.rotulo,
          icon: Clock,
          disabled: isPublishingSwap,
          onPress: () => void handleRequestSwap(e.minutos),
        }))}
        onClose={() => setShowEsperaDaTroca(false)}
      />

      {/* A explicacao das multas que entram no total (DEC-1). */}
      <Modal visible={showMultas} transparent animationType="fade" onRequestClose={() => setShowMultas(false)}>
        <Box flex={1} bg={veuDoTema(tema)} justifyContent="center" px={24}>
          <VStack bg="$painel" borderRadius="$card" p="$6" gap="$3" testID="explicacao-multas">
            <Text fontFamily="$heading" fontSize="$lg" color="$brandTextPrimary">Multa pendente</Text>
            <Text size="sm" color="$brandTextSecondary">
              Entra no valor do seu próximo atendimento, separada do serviço.
            </Text>
            {multas.map((m) => (
              <HStack key={m.penaltyId} justifyContent="space-between" alignItems="flex-start" gap="$2">
                <Text size="sm" color="$brandTextPrimary" flex={1}>{origemDaMulta(m)}</Text>
                <Text fontFamily="$heading" fontSize="$sm" color="$brandTextPrimary">{reais(Number(m.amount) || 0)}</Text>
              </HStack>
            ))}
            {/* pagar-multa-avulso (DEC-83): pagar a multa a qualquer momento. */}
            <Button
              title="Pagar multa"
              mt="$2"
              testID="pagar-multa-abrir"
              onPress={() => {
                setShowMultas(false);
                useMultaStore.getState().abrir();
              }}
            />
            <Button title="Entendi" variant="outline" onPress={() => setShowMultas(false)} />
          </VStack>
        </Box>
      </Modal>
      <ScheduleModal
        visible={showSchedule}
        onClose={() => setShowSchedule(false)}
        professionalId={professionalId}
        establishmentId={establishmentId}
        serviceItemIds={selectedIds}
        minutosDoServico={totalMinutes}
        nomesDosServicos={selectedServices.map((x) => x.customName).join(", ")}
        couponCampaignId={cupomId}
        onCupomInvalido={() => setCupomEscolhido(null)}
        onPrecisaLogin={goToLoginAndComeBack}
        onSolicitar={handleRequestCut}
        onAgendado={() => navigation.navigate("home", undefined, { pop: true })}
        encaixe={podeEncaixe ? { onPedir: setEncaixeEm } : undefined}
      />
      <PedirEncaixeModal
        visivel={!!encaixeEm}
        titulo="Solicitar encaixe"
        loja={establishmentName}
        detalhe={encaixeEm ? `${selectedServices.map((x) => x.customName).join(", ")} · ${horarioDoEncaixe(encaixeEm.toISOString())}` : null}
        textoDoBotao="Enviar pedido"
        enviando={enviandoEncaixe}
        onEnviar={pedirEncaixe}
        onFechar={() => setEncaixeEm(null)}
      />
      <ScheduleModal
        visible={showCorte}
        onClose={() => setShowCorte(false)}
        professionalId={professionalId}
        establishmentId={establishmentId}
        serviceItemIds={selectedIds}
        minutosDoServico={totalMinutes}
        nomesDosServicos={selectedServices.map((x) => x.customName).join(", ")}
        corte={{ onEscolher: handleRequestCut }}
        // DEC-460: no dia liberado esta janela tambem agenda direto.
        couponCampaignId={cupomId}
        onCupomInvalido={() => setCupomEscolhido(null)}
        onPrecisaLogin={goToLoginAndComeBack}
        onAgendado={() => navigation.navigate("home", undefined, { pop: true })}
      />
    </VStack>
  );
}
