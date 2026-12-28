import { useEffect, useRef } from "react";
import { Alert, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";

import {
  acquireExpoPushToken,
  atendimentoParaAvaliar,
  agendaAbertaDoPush,
  avisoDeAberturaDoPush,
  inicioSemCodigoDoPush,
  pagamentoDoPush,
  recebiDoPush,
  CANAL_ALERTAS,
  CATEGORIAS_SEM_BOTAO,
  CATEGORIAS_COM_BOTAO,
  mapPlatform,
  notificationRoute,
  registrarComRetentativa,
  tocouNoOk,
} from "@domain/push";
import { pushService } from "@services/pushService";
import { mostrarAvisoComAppAberto } from "@utils/avisoComAppAberto";
import { perguntarInicioSemCodigo } from "@utils/inicioSemCodigo";
import { responderPeloPush } from "@utils/trocaPeloPush";
import {
  ACAO_ACEITAR,
  ACAO_AGORA_NAO,
  ACAO_CONFIRMAR,
  ACAO_MANTER,
  ACAO_RECUSAR,
  ACAO_TROCAR,
  ehAcaoQueResponde,
  CATEGORIA_ACEITAR_MANTER,
  CATEGORIA_TROCA,
  CATEGORIA_TROCAR_RECUSAR,
} from "@domain/trocaPeloPush";
import { abrirAvaliacao, abrirLoja, navigateFromNotification } from "@routes/navigationRef";
import { useAuthStore } from "@stores/authStore";
import { usePendenciaStore } from "@stores/pendenciaStore";
import { useConviteDeTrocaStore } from "@stores/conviteDeTrocaStore";
import { avisoDaVaga } from "@domain/vaga/vaga";
import { mostrarVaga } from "@utils/mostrarVaga";
import { avisarRecusaDoPedido, recusaDoPedido } from "@domain/queue/recusaDoPedido";
import { horarioOcupado } from "@domain/queue/horarioOcupado";
import { abrirDoHorarioOcupado } from "@utils/horarioOcupado";
import { useQuedaBruscaStore } from "@stores/quedaBruscaStore";
import { quedaBruscaDoPush } from "@domain/queda/quedaBrusca";
import { cruzamentoDoAviso } from "@domain/attendance/cruzamento";
import { mostrarCruzamento } from "@utils/mostrarCruzamento";
import { useModoSeguroStore } from "@stores/modoSeguroStore";
import { useFirstRunStore } from "@stores/firstRunStore";
import { PUSH_PERGUNTADO_KEY } from "@hooks/ofertaDePush";
import { usePushDiagnosticsStore } from "@stores/pushDiagnosticsStore";

// Chave onde o Expo Push Token registrado é guardado, p/ o logout desregistrar
// (authStore.logout → DELETE /devices). Mesmo valor do authStore.
const PUSH_TOKEN_KEY = "vupth_push_token";
// A chave "a caixa do sistema ja apareceu" e a tela 10 moram em ofertaDePush.

// Push em foreground: só o som e o modal (DEC-305); a notificação não vai para a barra.
// Registrado uma vez no módulo.
//
// ⚠️ RESILIÊNCIA OTA: este arquivo pode carregar num binário SEM o módulo nativo
// (ex.: OTA novo — que já tem este código — rodando sobre um APK antigo, buildado
// antes do expo-notifications). Sem guarda, a chamada nativa lança no eval do
// módulo e o app inteiro cai (rollback pro bundle embutido velho). O try/catch
// deixa o resto do app (JS) rodar; push só funciona num build COM o módulo.
try {
  Notifications.setNotificationHandler({
    // Com o app aberto o push vira modal (listener abaixo), sem notificacao na barra (DEC-305). Os dois campos em
    // false: no Android o expo-notifications junta banner e lista, e um so em true publica a notificacao inteira.
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
} catch {
  // binário sem o módulo nativo de push — segue sem handler.
}

/**
 * Registra o device para push quando o cliente está autenticado (POST /devices)
 * e trata o toque na notificação. Best-effort: nenhuma falha de push quebra o app.
 */
export function usePushRegistration() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const accessToken = useAuthStore((s) => s.accessToken);
  const didRegister = useRef(false);
  const registrarTentativa = usePushDiagnosticsStore((s) => s.registrarTentativa);
  const registrarEnvio = usePushDiagnosticsStore((s) => s.registrarEnvio);
  // A caixa do sistema so vem depois da tela 10 (ligar-push-permission): antes
  // dela, quem nunca respondeu fica sem token — o efeito roda de novo quando a
  // tela e respondida.
  const pushAsked = useFirstRunStore((s) => s.pushAsked);
  // log-de-falha-na-abertura: em modo seguro (duas quedas seguidas na abertura) o push em segundo plano fica desligado
  // nesta abertura; antes de o aparelho responder se e seguro, tambem espera (`lido`).
  const modoSeguroLido = useModoSeguroStore((s) => s.lido);
  const modoSeguro = useModoSeguroStore((s) => s.seguro);

  // Android exige um canal para exibir notificações.
  useEffect(() => {
    if (!modoSeguroLido || modoSeguro) return;
    if (Platform.OS === "android") {
      try {
        // HIGH (Andre, 02/10): aparece no topo na hora, sem esperar. O Backend
        // manda o push com prioridade alta; o canal precisa acompanhar.
        Notifications.setNotificationChannelAsync("default", {
          name: "default",
          importance: Notifications.AndroidImportance.HIGH,
        }).catch(() => {});
        // ⚠️ O Android NAO muda a importancia de um canal que ja existe: quem
        // instalou antes segue com o "default" em DEFAULT. O canal "alertas"
        // nasce HIGH em todo aparelho — o Backend passa a mandar channelId "alertas".
        Notifications.setNotificationChannelAsync(CANAL_ALERTAS, {
          name: "Avisos",
          importance: Notifications.AndroidImportance.HIGH,
        }).catch(() => {});
      } catch {
        // binário sem o módulo nativo de push.
      }
    }
  }, [modoSeguroLido, modoSeguro]);

  // O botao "OK" na propria notificacao (app fechado): so fecha, nao abre o app.
  // Aparece quando o push vem com categoryId "CIENCIA" (Backend).
  useEffect(() => {
    if (!modoSeguroLido || modoSeguro) return;
    try {
      for (const categoria of CATEGORIAS_SEM_BOTAO) {
        Notifications.deleteNotificationCategoryAsync(categoria).catch(() => {});
      }
      // Os botoes que abrem a tela: o toque neles cai no mesmo `tratar` do
      // corpo (nao e o OK), que navega pelo data.type.
      // A oferta de troca (troca-pela-notificacao): Trocar abre o app e aceita; Recusar so fecha.
      // DEC-321: uma palavra cada, igual ao pedido direto (os ids seguem os combinados com o Backend).
      Notifications.setNotificationCategoryAsync(CATEGORIA_TROCA, [
        { identifier: ACAO_CONFIRMAR, buttonTitle: "Trocar", options: { opensAppToForeground: true } },
        { identifier: ACAO_AGORA_NAO, buttonTitle: "Recusar", options: { opensAppToForeground: false } },
      ]).catch(() => {});
      // push-acoes-por-pergunta + push-resolve-sem-abrir-o-app: a pergunta da tela vira botao e responde
      // SEM abrir o app (a tarefa em segundo plano chama a API; ver tasks/notificacaoEmSegundoPlano).
      Notifications.setNotificationCategoryAsync(CATEGORIA_TROCAR_RECUSAR, [
        { identifier: ACAO_TROCAR, buttonTitle: "Trocar", options: { opensAppToForeground: false } },
        { identifier: ACAO_RECUSAR, buttonTitle: "Recusar", options: { opensAppToForeground: false } },
      ]).catch(() => {});
      Notifications.setNotificationCategoryAsync(CATEGORIA_ACEITAR_MANTER, [
        { identifier: ACAO_ACEITAR, buttonTitle: "Aceitar", options: { opensAppToForeground: false } },
        { identifier: ACAO_MANTER, buttonTitle: "Manter", options: { opensAppToForeground: false } },
      ]).catch(() => {});
      for (const c of CATEGORIAS_COM_BOTAO) {
        Notifications.setNotificationCategoryAsync(c.categoria, [
          { identifier: c.acao, buttonTitle: c.titulo, options: { opensAppToForeground: true } },
        ]).catch(() => {});
      }
    } catch {
      // binário sem o módulo nativo de push.
    }
  }, [modoSeguroLido, modoSeguro]);

  // Aquisição de token + POST /devices (uma vez por sessão autenticada).
  useEffect(() => {
    if (!isAuthenticated || !accessToken || didRegister.current) return;
    if (!modoSeguroLido || modoSeguro) return;
    let cancelled = false;
    // A espera entre tentativas precisa morrer junto com a sessão: um timer de
    // 25s solto depois do logout seguraria o processo e dispararia um POST com
    // o token velho.
    let timer: ReturnType<typeof setTimeout> | undefined;
    let acordar: (() => void) | undefined;
    const esperar = (ms: number) =>
      new Promise<void>((resolve) => {
        acordar = resolve;
        timer = setTimeout(resolve, ms);
      });

    (async () => {
      try {
        const projectId =
          Constants.expoConfig?.extra?.eas?.projectId ??
          (Constants as { easConfig?: { projectId?: string } }).easConfig?.projectId;

        const { token, motivo, detalhe } = await acquireExpoPushToken({
          isDevice: Device.isDevice,
          getPermissionsAsync: Notifications.getPermissionsAsync,
          requestPermissionsAsync: Notifications.requestPermissionsAsync,
          jaPerguntou: async () =>
            !pushAsked || (await SecureStore.getItemAsync(PUSH_PERGUNTADO_KEY)) === "1",
          marcarPerguntado: () => SecureStore.setItemAsync(PUSH_PERGUNTADO_KEY, "1"),
          getExpoPushTokenAsync: Notifications.getExpoPushTokenAsync,
          projectId,
        });
        // Grava SEMPRE, inclusive o fracasso: o painel das Configurações e o
        // QA dependem disto para separar "nao chegou push" de "nem tentamos".
        registrarTentativa({ motivo, detalhe, token });
        if (!token || cancelled) return;

        try {
          // Com novas tentativas: logo depois do login o Render pode estar
          // hibernando, e uma chamada so deixava o aparelho sem push ate o
          // proximo login (teste de 15/09).
          const desfecho = await registrarComRetentativa({
            enviar: () => pushService.registerDevice(token, mapPlatform(Platform.OS), accessToken),
            esperar,
            cancelado: () => cancelled,
            aoTentarDeNovo: (tentativa, e) =>
              registrarEnvio("tentando", `tentativa ${tentativa} — ${(e as Error)?.message ?? String(e)}`),
          });
          if (desfecho === "cancelado") return;
          registrarEnvio("ok");
        } catch (e) {
          // Token adquirido mas o backend nao ficou sabendo: o push nunca vai
          // chegar, e o sintoma e identico ao de nao ter token.
          registrarEnvio("falhou", (e as Error)?.message ?? String(e));
          throw e;
        }
        await SecureStore.setItemAsync(PUSH_TOKEN_KEY, token);
        didRegister.current = true;
      } catch {
        // best-effort — push nunca deve derrubar o fluxo de login. O motivo já
        // ficou no store acima.
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(timer);
      acordar?.();
    };
  }, [isAuthenticated, accessToken, pushAsked, registrarTentativa, registrarEnvio, modoSeguroLido, modoSeguro]);

  // Ao deslogar, permitir novo registro na próxima sessão.
  useEffect(() => {
    if (!isAuthenticated) didRegister.current = false;
  }, [isAuthenticated]);

  // Push com o app aberto → aviso com "OK" (Andre, 26/09).
  useEffect(() => {
    try {
      const sub = Notifications.addNotificationReceivedListener((notificacao) => {
        mostrarAvisoComAppAberto(notificacao.request.content);
      });
      return () => sub.remove();
    } catch {
      // binário sem o módulo nativo de push — sem aviso.
    }
  }, []);

  // Toque na notificação → navega conforme o data.type.
  useEffect(() => {
    // O mesmo toque pode chegar pelos dois caminhos (o listener e a ultima
    // resposta da abertura): navega uma vez so.
    const tratadas = new Set<string>();
    const tratar = (response: Notifications.NotificationResponse) => {
      const id = response.notification.request.identifier;
      if (tratadas.has(id)) return;
      tratadas.add(id);
      // "OK" e "AGORA NÃO" só fecham a notificação — não navegam.
      if (tocouNoOk(response) || response.actionIdentifier === ACAO_AGORA_NAO || response.actionIdentifier === ACAO_MANTER) {
        Notifications.dismissNotificationAsync(id).catch(() => {});
        return;
      }
      const data = response.notification.request.content.data;
      // CONFIRMAR da troca: abre a fila e aceita dali.
      // Trocar, Aceitar e Recusar (e o CONFIRMAR antigo da oferta) respondem pela API, sem levar o cliente a outra
      // tela; so o CONFIRMAR antigo abre a fila. A tarefa em segundo plano pode ter respondido antes: uma vez so.
      if (ehAcaoQueResponde(response.actionIdentifier)) {
        Notifications.dismissNotificationAsync(id).catch(() => {});
        if (response.actionIdentifier === ACAO_CONFIRMAR) navigateFromNotification("fila");
        void responderPeloPush(id, response.actionIdentifier, data);
        return;
      }
      // AGENDA_OPENED (categoria CIENCIA): o profissional abriu o dia; o toque no corpo leva ao agendamento dele.
      const agendaAberta = agendaAbertaDoPush(data);
      if (agendaAberta) {
        Notifications.dismissNotificationAsync(id).catch(() => {});
        abrirLoja(agendaAberta.establishmentId, agendaAberta.professionalId);
        return;
      }
      // CUT_EXPIRED com SLOT_TAKEN (DEC-515): o horario pedido foi ocupado; o toque leva aos horarios do profissional.
      const ocupado = horarioOcupado(data);
      if (ocupado) {
        Notifications.dismissNotificationAsync(id).catch(() => {});
        abrirDoHorarioOcupado(ocupado);
        return;
      }
      // OPEN_WATCH_* (avisar-quando-abrir, DEC-160): o aviso pedido disparou; o toque leva a loja, no profissional.
      const avisoDeAbertura = avisoDeAberturaDoPush(data);
      if (avisoDeAbertura) {
        Notifications.dismissNotificationAsync(id).catch(() => {});
        abrirLoja(avisoDeAbertura.establishmentId, avisoDeAbertura.professionalId);
        return;
      }
      // VACANCY_OPEN (DEC-191): o toque abre o convite da vaga; o "preenchida" so fecha a notificacao.
      const vagaDoToque = avisoDaVaga(data);
      if (vagaDoToque) {
        Notifications.dismissNotificationAsync(id).catch(() => {});
        if (vagaDoToque.tipo === "aberta") void mostrarVaga(vagaDoToque.vacancyId);
        return;
      }
      // SUDDEN_DROP (categoria OK_MAIS_TEMPO): o toque no corpo abre o popup do horário (DEC-128).
      const queda = quedaBruscaDoPush(data);
      if (queda) {
        Notifications.dismissNotificationAsync(id).catch(() => {});
        useQuedaBruscaStore.getState().abrir(queda);
        return;
      }
      // ATTENDANCES_OVERLAP (DEC-599): o toque abre o aviso com as saidas.
      const cruzamento = cruzamentoDoAviso(data);
      if (cruzamento) {
        Notifications.dismissNotificationAsync(id).catch(() => {});
        void mostrarCruzamento(cruzamento);
        return;
      }
      // PAYMENT_REFUSED e PAYMENT_PENDING (categoria PAGAR): o toque, no corpo ou no "Pagar", abre o pagamento.
      const pagamento = pagamentoDoPush(data);
      if (pagamento) {
        Notifications.dismissNotificationAsync(id).catch(() => {});
        usePendenciaStore.getState().pagar(pagamento.attendanceId, pagamento.recusado);
        return;
      }
      // PAYMENT_CONFIRMED ("Recebi"): o toque abre o pagamento, onde o cliente confirma ou contesta (F4).
      const recebi = recebiDoPush(data);
      if (recebi) {
        Notifications.dismissNotificationAsync(id).catch(() => {});
        usePendenciaStore.getState().pagar(recebi.attendanceId);
        return;
      }
      // START_WITHOUT_CODE (DEC-303): o toque abre a pergunta "Foi você?".
      const semCodigoDoToque = inicioSemCodigoDoPush(data);
      if (semCodigoDoToque) {
        Notifications.dismissNotificationAsync(id).catch(() => {});
        perguntarInicioSemCodigo(semCodigoDoToque);
        return;
      }
      // Concluido (notificacao-avaliar): o toque abre a avaliacao dele.
      const avaliar = atendimentoParaAvaliar(data);
      if (avaliar) {
        abrirAvaliacao(avaliar);
        return;
      }
      // pedido-unico-de-troca (DEC-294, 7): o toque na recusa mostra o aviso (se ainda nao saiu).
      const recusadoNoToque = recusaDoPedido(data);
      if (recusadoNoToque) {
        Notifications.dismissNotificationAsync(id).catch(() => {});
        avisarRecusaDoPedido(Alert.alert, recusadoNoToque);
        return;
      }
      // pedido-unico-de-troca (DEC-294): o toque no push de um pedido de troca abre a tela da troca de novo.
      if ((data as { type?: unknown } | null)?.type === "SWAP_OFFER_CREATED") useConviteDeTrocaStore.getState().reabrir();
      navigateFromNotification(notificationRoute(data));
    };
    try {
      const sub = Notifications.addNotificationResponseReceivedListener(tratar);
      // Com o app FECHADO, o toque que o abriu nao passa pelo listener (ele
      // ainda nao existia): vem na ultima resposta (Andre, 05/10 — abria a Home).
      Notifications.getLastNotificationResponseAsync()
        .then((ultima) => { if (ultima) tratar(ultima); })
        .catch(() => {});
      return () => sub.remove();
    } catch {
      // binário sem o módulo nativo de push — sem listener de toque.
    }
  }, []);
}
