import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Platform } from "react-native";
import { StatusBar } from "expo-status-bar";
import Constants from "expo-constants";

import { FontDisplay, useFonts } from "expo-font";
import { SafeAreaProvider } from "react-native-safe-area-context";

// Os TTFs vivem em `assets/fonts/`, NAO em `@expo-google-fonts/*`. O motivo e
// o build web: o `expo export --platform web` grava cada asset espelhando o
// caminho de origem, entao importar do pacote faz os arquivos sairem em
// `dist/assets/node_modules/@expo-google-fonts/...` — e a Cloudflare Pages
// DESCARTA `node_modules` do deploy, por design, sem avisar.
//
// O sintoma e traicoeiro: com o fallback de SPA o arquivo ausente responde
// 200, so que devolvendo o index.html. Quem testa por status code ve verde.
// O que distingue e o `content-type` (`text/html` em vez de `font/ttf`).
// Achado pelo front-partner em 2026-08-29 e confirmado no nosso deploy.
//
// De brinde, importar so os arquivos que usamos derruba o export de 42 fontes
// (o pacote inteiro do @expo-google-fonts entrava) para 6.
import { GluestackUIProvider } from "@gluestack-ui/themed";
import "./src/tasks/notificacaoEmSegundoPlano";
import { instalarDialogoNativo } from "@utils/alertNativo";
import { DialogoVupth } from "@components/DialogoVupth";
import { ConviteDeTroca } from "@components/ConviteDeTroca";
import { useConviteDeTroca } from "@hooks/useConviteDeTroca";
import { queryClient } from "@services/queryClient";
import { limparDadosDaConta } from "@services/dadosDaConta";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";

import { configComFonte } from "./config/gluestack-ui.config";
import { useFonteStore } from "@stores/fonteStore";
import { TemaDoApp, useBarraDeStatus } from "@components/TemaDoApp";

import { Routes } from "@routes/index";

import { PreparingServer } from "@components/PreparingServer";
import { EntradaDaHome } from "@components/EntradaDaHome";
import { useContextoDoSentry } from "@hooks/useContextoDoSentry";
import { useAuthStore } from "@stores/authStore";
import { useQueueStore } from "@stores/queueStore";
import { useRatedStore } from "@stores/ratedStore";
import { useCienciaStore } from "@stores/cienciaStore";
import { usePendingSwapStore } from "@stores/pendingSwapStore";
import { useFavoritesStore } from "@stores/favoritesStore";
import { useComingSoonStore } from "@stores/comingSoonStore";
import { useLocationStore } from "@stores/locationStore";
import { useFirstRunStore } from "@stores/firstRunStore";
import { useQueueNotifications } from "@hooks/useQueueNotifications";
import { usePushRegistration } from "@hooks/usePushRegistration";
import { useAvisosAoVivo } from "@hooks/useAvisosAoVivo";
import { useOutOfQueueSwap } from "@hooks/useOutOfQueueSwap";
import { usePedidoDeCorte } from "@hooks/usePedidoDeCorte";
import { usePedidoDeCorteStore } from "@stores/pedidoDeCorteStore";
import { useDeviceLocation } from "@hooks/useDeviceLocation";
import { useIndicacao } from "@hooks/useIndicacao";
import { FaixaAvaliar } from "@components/FaixaAvaliar";
import { ModalDePagamento } from "@components/ModalDePagamento";
import { ModalDeFeedback } from "@components/ModalDeFeedback";
import { ModalDeQuedaBrusca } from "@components/ModalDeQuedaBrusca";
import { ModalDeCruzamento } from "@components/ModalDeCruzamento";
import { ModalDaVaga } from "@components/ModalDaVaga";
import { ModalDePagarMulta } from "@components/ModalDePagarMulta";
import { useFeedbackStore } from "@stores/feedbackStore";
import { useLembreteDePendencia } from "@hooks/useLembreteDePendencia";
import { setupFocusManager, setupOnlineManager } from "@hooks/useNetwork";
import { waitForBackend } from "@services/healthService";
import { conferirAmbienteDaApi } from "@services/ambienteDaApi";
import { AmbienteErrado } from "@components/AmbienteErrado";
import { exigirServidor, marcarServidorPronto } from "@services/prontidaoDoServidor";
import { aplicarOtaNaAbertura } from "@services/otaNaAbertura";

import { useReconciliarFila } from "@hooks/useReconciliarFila";
import { useAvisoDeAtraso } from "@hooks/useAvisoDeAtraso";
import { useMedirAtendimento } from "@hooks/useMedirAtendimento";
import { devePersistir, persisterDaAbertura, VALIDADE_MS } from "@services/queryPersist";
import { medir } from "@services/medicao";
import { confirmarAbertura, CONFIRMA_POR_TEMPO_MS, iniciarAbertura } from "./src/boot/aberturas";
import { AvisoModoSeguro } from "@components/AvisoModoSeguro";
import { capturarErro, registrarMotivo } from "@utils/sentry";
import { ErrorBoundary } from "@components/ErrorBoundary";

import { instalarAlertWeb } from "./web-shims/alert";

// sentry (Andre, 24/10): agora sobe no index.js, ANTES do App (log-de-falha-na-abertura, DEC-152).
// Laco de queda: le a marca das aberturas anteriores e decide o modo seguro (nunca derruba a abertura).
iniciarAbertura().then((d) => {
  if (d.seguro) registrarMotivo(`modo seguro: o app caiu ${d.quedas} vezes seguidas na abertura`);
});

// Pausa/retoma as queries conforme a conexao real (netinfo). 1x no boot.
setupOnlineManager();
setupFocusManager();

// O React Native Web nao implementa `Alert`: a chamada nao falha, nao loga e
// nao pinta NADA. Eram 60 avisos mudos no navegador — inclusive o motivo de uma
// acao recusada, que e quando o usuario mais precisa de resposta.
//
// O patch troca o metodo no objeto que o react-native exporta, entao pega as 60
// chamadas existentes E as futuras, sem import novo em tela nenhuma. Roda no
// boot, antes de qualquer interacao poder disparar um Alert.
if (Platform.OS === "web") instalarAlertWeb(Alert);

// Exportado so para o smoke de boot limpar o cache no fim: cada query guarda um
// timer de coleta de 24h, e sem o `clear()` o jest nao sai depois dos testes.
export { queryClient };

// Substitui o `Alert.alert` para as ~65 chamadas passarem a desenhar a caixa da
// marca, sem tocar em nenhuma delas. A rede esta no proprio instalador: sem o
// <DialogoVupth /> montado, ele cai no Alert do sistema — feio e visivel e
// melhor que bonito e invisivel.
instalarDialogoNativo();

export default function App() {
  // `fontError` NAO pode ser ignorado. Segurar a tela so no `fontsLoaded`
  // transforma qualquer falha de fonte em spinner eterno — foi exatamente o
  // que derrubou o app publicado do parceiro. Fonte que nao carrega deve
  // degradar para a do sistema, nao prender o app.
  // app-web-rapido (29/11): `display: SWAP` no navegador o texto aparece já com a fonte do sistema e troca
  // quando a da marca chega (o PageSpeed contava 160 ms de texto invisível). No celular não muda nada.
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular: { uri: require("./assets/fonts/Inter_400Regular.ttf"), display: FontDisplay.SWAP },
    Inter_500Medium: { uri: require("./assets/fonts/Inter_500Medium.ttf"), display: FontDisplay.SWAP },
    Inter_700Bold: { uri: require("./assets/fonts/Inter_700Bold.ttf"), display: FontDisplay.SWAP },
    Archivo_700Bold: { uri: require("./assets/fonts/Archivo_700Bold.ttf"), display: FontDisplay.SWAP },
    Archivo_800ExtraBold: { uri: require("./assets/fonts/Archivo_800ExtraBold.ttf"), display: FontDisplay.SWAP },
    DMMono_500Medium: { uri: require("./assets/fonts/DMMono_500Medium.ttf"), display: FontDisplay.SWAP },
  });
  const fontGateOpen = fontsLoaded || Boolean(fontError);
  const restoreSession = useAuthStore((s) => s.restoreSession);
  const restoreQueue = useQueueStore((s) => s.restoreQueue);
  const restoreRated = useRatedStore((s) => s.restoreRated);
  const restoreCiencia = useCienciaStore((s) => s.restoreCiencia);
  const restoreComingSoon = useComingSoonStore((s) => s.restore);
  const restoreLocation = useLocationStore((s) => s.restoreLocation);
  const restoreFirstRun = useFirstRunStore((s) => s.restoreFirstRun);
  const restoreFeedback = useFeedbackStore((s) => s.restoreFeedback);
  const restorePendingSwap = usePendingSwapStore((s) => s.restorePending);
  const restorePedidosDeCorte = usePedidoDeCorteStore((s) => s.restaurar);
  const restoreFavorites = useFavoritesStore((s) => s.restoreFavorites);
  const restaurarFonte = useFonteStore((s) => s.restaurar);
  // O tamanho da letra das Configuracoes: o tema muda, e a arvore remonta para
  // que os tamanhos escritos direto nas telas (fs) tambem acompanhem.
  const passoDaFonte = useFonteStore((s) => s.passo);
  const configDoTema = useMemo(() => configComFonte(passoDaFonte), [passoDaFonte]);
  const estiloDaBarra = useBarraDeStatus();
  const activeQueue = useQueueStore((s) => s.activeQueue);
  const [backendReady, setBackendReady] = useState(false);
  // checar-ambiente-da-api (F20, DEC-184): a API disse ser de outro ambiente; o app para na tela propria.
  const [ambienteErrado, setAmbienteErrado] = useState(false);
  // A abertura continua montada por cima da Home até o V terminar de sair: a
  // troca seca de <PreparingServer /> por <Routes /> cortava a saída no meio.
  const [aberturaFechada, setAberturaFechada] = useState(false);
  // abrir-com-lista-salva (DEC-148): com a lista de lojas salva em disco, a Home abre sem esperar o portao de
  // readiness (so dados publicos); login, cadastro e tudo que grava seguem esperando o servidor (api.ts).
  // Sem cache (instalacao nova, ou depois de sair da conta), o portao segura a abertura como sempre.
  const [listaSalva, setListaSalva] = useState(false);
  const backendProntoRef = useRef(false);
  const pronto = fontGateOpen && (backendReady || listaSalva);

  // A abertura deu certo quando a primeira tela esta de pe — ou passados 10 s, o que vier primeiro. So entao a
  // marca de "abrindo" sai; se o app cair antes, ela fica e conta uma queda.
  useEffect(() => {
    const porTempo = setTimeout(() => void confirmarAbertura(), CONFIRMA_POR_TEMPO_MS);
    if (pronto) {
      clearTimeout(porTempo);
      void confirmarAbertura();
    }
    return () => clearTimeout(porTempo);
  }, [pronto]);

  useEffect(() => {
    // Quem saiu numa versao antiga ainda tem a fila e os pedidos da conta no disco: sem sessao, apaga.
    Promise.all([
      restoreSession(),
      restoreQueue(),
      restoreRated(),
      restoreCiencia(),
      restorePendingSwap(),
      restorePedidosDeCorte(),
    ]).then(() => {
      if (!useAuthStore.getState().isAuthenticated) void limparDadosDaConta();
      void medir("abriu_o_app", {});
    });
    restoreComingSoon();
    restoreLocation();
    restoreFirstRun();
    restoreFeedback();
    restoreFavorites();
    restaurarFonte();
    // Primeira abertura no bundle do APK: aplica o OTA novo na hora (card-oscila).
    aplicarOtaNaAbertura();
    // Portao de readiness (cold start do Render): acorda o backend ANTES de liberar
    // login/cadastro/listagem. A 1a cutucada acorda a instancia; segue mesmo se
    // estourar o teto (chamadas seguintes ja pegam a instancia quente). CLAUDE.md 18c.
    // Depois do UP, a API diz em que ambiente roda (GET /actuator/info): build de producao com API de staging
    // (ou o inverso) nao segue (checar-ambiente-da-api, F20). As gravacoes so saem depois desta conferencia.
    let active = true;
    waitForBackend()
      .then(() => conferirAmbienteDaApi())
      .catch(() => "ok" as const)
      .then((ambiente) => {
        if (ambiente === "errado") {
          // As gravacoes que esperavam o servidor ficam presas: nao saem para o banco errado.
          capturarErro(new Error("checar-ambiente-da-api: a API respondeu um ambiente diferente do deste build"));
          if (active) setAmbienteErrado(true);
          return;
        }
        backendProntoRef.current = true;
        marcarServidorPronto();
        if (active) setBackendReady(true);
      });
    return () => {
      active = false;
    };
  }, [
    restoreSession,
    restoreQueue,
    restoreRated,
    restoreCiencia,
    restoreFavorites,
    restaurarFonte,
    restoreComingSoon,
    restoreLocation,
    restorePendingSwap,
    restorePedidosDeCorte,
    restoreFirstRun,
    restoreFeedback,
  ]);

  // Aberto pela lista salva: quando o servidor responde, a lista se atualiza na hora (a busca feita enquanto
  // ele acordava pode ter falhado, e o proximo ciclo so viria em 60 s).
  useEffect(() => {
    if (backendReady && listaSalva) {
      queryClient.invalidateQueries({ queryKey: ["establishments"] });
      queryClient.invalidateQueries({ queryKey: ["establishments-paginas"] });
    }
  }, [backendReady, listaSalva]);

  // Notificacao pessoal "é a sua vez" (WebSocket) app-wide: vale em qualquer
  // tela enquanto houver fila ativa, nao so na QueueStatus (item #5, fatia 2).
  useQueueNotifications(!!activeQueue);

  // Se o servidor diz que ha atendimento ativo e o aparelho nao sabe, quem esta
  // errado e o aparelho. Sem isto, quem entrou na fila por ACEITE DE PEDIDO DE
  // CORTE nunca via a propria fila — o estado local so nascia quando o cliente
  // entrava pela tela, e esse caminho nao passa por la.
  useReconciliarFila();

  // Chamado e nao chegou: avisa e espera o toque ("nao podemos agir na
  // surdina", Andre 18/09). Fica aqui, e nao na tela da fila, porque o atraso
  // acontece justamente quando a pessoa nao esta olhando o app.
  useAvisoDeAtraso();
  useMedirAtendimento();
  useContextoDoSentry();

  // Push (background/fechado): registra o device (POST /devices) quando autentica
  // e trata o toque. Best-effort/guardado — inerte ate um build COM o modulo
  // nativo de push (expo-notifications).
  usePushRegistration();
  // modal-antes-de-push (DEC-305): com o app aberto, o aviso vem ao vivo e vira modal.
  useAvisosAoVivo();

  // GPS (Fase 3): na 1a abertura pede a localizacao e deriva bairro/cidade por
  // reverse geocode, para a Home ja abrir com as lojas perto. Guardado com
  // try/catch — inerte num binario sem expo-location. NAO usa react-query, pode
  // ficar aqui.
  useDeviceLocation();

  // Link de indicacao (/i/<codigo>, CLI-34): guarda o codigo e, logado, liga o
  // cliente a quem o indicou (POST /referrals/claim). Sem react-query.
  useIndicacao();

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: persisterDaAbertura,
        maxAge: VALIDADE_MS,
        // Versao nova do app invalida o cache salvo: se o formato de uma
        // resposta mudar entre versoes, o app nao abre lendo um objeto que nao
        // reconhece.
        buster: Constants.expoConfig?.version ?? "",
        dehydrateOptions: { shouldDehydrateQuery: devePersistir },
      }}
      onSuccess={() => {
        // O cache voltou do disco: com a lista de lojas nele e o servidor ainda sem responder, abre ja.
        const temLista = queryClient
          .getQueryCache()
          .findAll({ predicate: (q) => ["establishments", "establishments-paginas"].includes(String(q.queryKey[0])) && q.state.data != null })
          .length > 0;
        if (temLista && !backendProntoRef.current) {
          exigirServidor();
          setListaSalva(true);
        }
      }}
    >
      <GluestackUIProvider config={configDoTema} key={passoDaFonte}>
        <TemaDoApp>
        {/* preview-nao-abre (17/10): o FaixaAvaliar usa useSafeAreaInsets e fica
            fora do Routes (que ja traz o seu provider) — sem este, o render da
            abertura estoura "No safe area value available" e o app fecha. */}
        <SafeAreaProvider>
        <StatusBar style={estiloDaBarra.style} backgroundColor={estiloDaBarra.fundo} translucent={false} />

        <QueryScopedHooks />
        {/* Erro de render deixa de fechar o app e vira tela com mensagem. Fica
            DENTRO dos providers de proposito: a tela de erro usa `Button` e os
            tokens da marca, que precisam do Gluestack acima. */}
        <ErrorBoundary>
          {/* abertura-sem-retangulo-e-sem-tela-verde (17/10): o V pulsando ja na espera da fonte —
              sem o spinner/tela vazia entre o splash nativo e a abertura. A tela do V nao usa fonte. */}
          {ambienteErrado ? (
            <AmbienteErrado />
          ) : pronto ? (
            <EntradaDaHome>
              <Routes />
            </EntradaDaHome>
          ) : null}
          {aberturaFechada ? null : <PreparingServer pronto={pronto || (fontGateOpen && ambienteErrado)} onSaiu={() => setAberturaFechada(true)} />}
        </ErrorBoundary>
        {/* Um so na arvore, FORA do portao de fonte: um aviso disparado antes
            de a fonte carregar precisa aparecer do mesmo jeito. */}
        <DialogoVupth />
        <AvisoModoSeguro />
        <ConviteDeTroca />
        {/* pendencia-de-pagamento (CLI-30): o aviso do 409 e o Pix. */}
        <ModalDePagamento />
        {/* pedido-de-feedback (CLI-34): depois de avaliar, uma vez a cada 30 dias. */}
        <ModalDeFeedback />
        {/* queda-brusca-aviso-popup-e-opcoes (CLI-33, DEC-128): o popup do horário e as 4 opções. */}
        <ModalDeQuedaBrusca />
        {/* cliente-em-duas-lojas (DEC-599): os horários de duas lojas passaram a cruzar durante o dia. */}
        <ModalDeCruzamento />
        {/* vagas-e-monitoramento (CLI-1, DEC-191): a vaga aberta por queda, quem aceitar primeiro leva. */}
        <ModalDaVaga />
        {/* pagar-multa-avulso (DEC-83): o Pix das multas, a qualquer momento. */}
        <ModalDePagarMulta />
        {/* notificacao-avaliar (CLI-33): uma vez, no topo, depois do corte. */}
        {pronto ? (
          <ErrorBoundary>
            <FaixaAvaliar />
          </ErrorBoundary>
        ) : null}
        </SafeAreaProvider>
        </TemaDoApp>
      </GluestackUIProvider>
    </PersistQueryClientProvider>
  );
}

// Hooks app-wide que dependem do React Query TEM que rodar DENTRO do
// QueryClientProvider — no corpo do App eles ficam ACIMA do provider e o
// `useQuery` estoura "No QueryClient set" no boot (app fecha / tela branca).
function QueryScopedHooks() {
  // Troca publicada de FORA da fila (F8 fatia 2): sem WS conectado, o aceite
  // chega por poll — entra na fila local e avisa quando alguem ceder.
  useOutOfQueueSwap();
  // Pedido de corte: a resposta chega por poll e o app avisa o desfecho — nem o
  // WebSocket (so com fila ativa) nem o push chegavam a quem so pediu corte.
  usePedidoDeCorte();
  // Convite de troca como popup em qualquer tela (D16) — antes a oferta so era
  // buscada com a tela da fila aberta, e o outro cliente nao a achava.
  useConviteDeTroca();
  // Pagamento pendente (CLI-35): o modal uma vez a cada abertura do app.
  useLembreteDePendencia();
  return null;
}
