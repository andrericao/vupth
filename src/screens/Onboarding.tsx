import { useState } from "react";
import { Animated as RNAnimated, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { VStack, HStack, Text, Box, Center, ScrollView } from "@gluestack-ui/themed";
import { Users } from "lucide-react-native";

import { goToLoginAfterOnboarding } from "@routes/navigationRef";
import { Button } from "@components/Button";
import { LinksLegais } from "@components/LinksLegais";
import { VersaoDoApp } from "@components/VersaoDoApp";
import { useFirstRunStore } from "@stores/firstRunStore";
import { useEstablishments } from "@hooks/useEstablishments";
import { isEffectivelyOpen } from "@domain/establishment/types";
import type { ServiceType } from "@domain/establishment/types";
import { fs } from "@stores/fonteStore";
import { guardarGostoDoInicio, type CategoriaDoInicio } from "@stores/gostoDoInicio";
import { useEntrada } from "@utils/motion";
import { useTema } from "@hooks/useTema";
import { bordasDaEntrada } from "@utils/bordasDaEntrada";
import {
  PASSOS_DO_ONBOARDING,
  PRIMEIRO_PASSO,
  ULTIMO_PASSO,
  fraseDoUltimoPasso,
  passoDoOnboarding,
  tituloDoUltimoPasso,
} from "@domain/passosDoOnboarding";
import { CabecalhoDoOnboarding } from "@components/onboarding/CabecalhoDoOnboarding";
import { TituloMarcado } from "@components/onboarding/TituloMarcado";
import { EscolhaDoOnboarding } from "@components/onboarding/EscolhaDoOnboarding";
import { Vinheta } from "@components/onboarding/Vinhetas";

// O piso das bordas (insets zeradas na primeira abertura) mora em
// @utils/bordasDaEntrada: a tela 10 tambem fica fora do navegador e usa o mesmo.
export { bordasDaEntrada, PISO_BARRA_DE_NAVEGACAO } from "@utils/bordasDaEntrada";

/**
 * Abertura do app na PRIMEIRA vez: quatro passos, uma ideia por tela.
 *
 * Por que passos e nao um cartao so (o que existia antes): uma tela unica
 * entrega tudo de uma vez e a pessoa nao le nada disso — o texto vira
 * wallpaper. Cada passo responde a uma pergunta na ordem em que ela aparece na
 * cabeca de quem chega:
 *
 *   1. "o que eu ganho?"        — a fila no bolso (dor)
 *   2. "e a espera?"            — o aviso, chegar na hora (controle)
 *   3. "o que eu procuro?"      — a escolha que personaliza (compromisso)
 *   4. "onde eu uso isso?"      — quem esta aberto perto de voce (descoberta)
 *
 * O que sustenta a escolha, em uma linha cada: um assunto por tela (carga
 * cognitiva), uma coisa colorida e uma palavra no marca-texto (isolamento), o
 * produto desenhado em vez de descrito (imagem), a pergunta no meio e a prova
 * social no fim, junto da decisao (pico-fim), e a saida a vista em todo passo
 * ("Pular") — ninguem fica preso (reatancia).
 *
 * A conta continua DEPOIS do valor: "Ver filas perto de mim" entra como
 * visitante, sem pedir cadastro. Quem ja tem conta tem "Entrar" no ultimo
 * passo. Pedir conta antes de mostrar o produto e o erro classico deste tipo
 * de tela.
 */
export function Onboarding() {
  const markOnboardingSeen = useFirstRunStore((s) => s.markOnboardingSeen);
  const { top, bottom } = bordasDaEntrada(useSafeAreaInsets());
  const { cores } = useTema();
  const { data: establishments } = useEstablishments();

  // Altura do painel da arte por faixa de tela: no telefone pequeno o painel
  // encolhe para o titulo caber acima do rodape. Altura unica cortava o titulo
  // no meio no iPhone SE — na primeira tela do app, o pior primeiro quadro
  // possivel. As faixas sao degraus, nao formula: cada uma tem um numero que
  // cabe na tela inteira com o rodape de cada passo.
  const alturaDaTela = useWindowDimensions().height;
  const alturaDoPainel =
    alturaDaTela >= 900 ? 340 : alturaDaTela >= 780 ? 300 : alturaDaTela >= 700 ? 260 : 220;

  const [passo, setPasso] = useState(PRIMEIRO_PASSO);
  // A escolha do passo 3. `null` e "nao escolheu": o fluxo segue generico, e o
  // Inicio abre sem filtro.
  const [escolha, setEscolha] = useState<ServiceType | null>(null);

  const atual = passoDoOnboarding(passo);
  const ultimo = passo >= ULTIMO_PASSO;
  const gosto: CategoriaDoInicio = escolha ?? "ALL";

  // O ultimo passo fala a lingua da escolha ("Barbearias perto de voce"). O
  // resto da tela e o mesmo: so o texto muda, e ele vem do dominio.
  const titulo = atual.id === "perto" ? tituloDoUltimoPasso(gosto) : atual;
  const frase = atual.id === "perto" ? fraseDoUltimoPasso(gosto) : atual.frase;

  // Cada passo entra como se a tela tivesse sido trocada: opacidade e um
  // deslize curto. Com movimento reduzido o bloco ja nasce pronto.
  const entrada = useEntrada({ chave: passo, dy: 14, duracao: 380 });

  // Prova social com dado REAL: quantas lojas estao abertas agora. O desenho
  // pedia "1.284 pessoas na fila agora", mas o backend nao expoe contagem
  // global de gente em fila — inventar um numero desses e o tipo de coisa que
  // destroi confianca quando alguem percebe.
  //
  // `Array.isArray` porque a lista chega de fora: ja quebrou a abertura inteira
  // (ErrorBoundary, "establishments.filter is not a function") quando a
  // resposta veio num formato que nao era array. Uma tela de entrada nao pode
  // depender do formato da resposta pra abrir.
  const abertas = Array.isArray(establishments)
    ? establishments.filter(isEffectivelyOpen).length
    : 0;

  // Marcar como visto DESMONTA esta tela e monta o navegador (routes/index).
  async function go(to: "home" | "login") {
    await markOnboardingSeen();
    if (to === "login") goToLoginAfterOnboarding();
  }

  /** Entrega a escolha pro primeiro Inicio antes de sair da apresentacao. */
  function sair(to: "home" | "login") {
    guardarGostoDoInicio(gosto);
    return go(to);
  }

  function continuar() {
    if (atual.opcoes) guardarGostoDoInicio(gosto);
    if (!ultimo) setPasso((p) => p + 1);
    else go("home");
  }

  return (
    <VStack flex={1} bg="$brandBackground">
      {/* Cabecalho fixo: o progresso e a saida precisam estar a vista o tempo
          todo, inclusive com a rolagem no fim. */}
      <Box px={20} style={{ paddingTop: top + 8 }}>
        <CabecalhoDoOnboarding
          passo={passo}
          total={PASSOS_DO_ONBOARDING.length}
          onPular={() => sair("home")}
          // No ultimo passo o proprio botao leva pro app: um segundo caminho
          // pro mesmo lugar so somaria escolha (Hick) na hora da decisao.
          mostrarPular={!ultimo}
        />
      </Box>

      {/* Rolagem obrigatoria (regra do projeto, nasceu de bug em device): a
          arte tem altura fixa e num telefone pequeno o texto passa da altura
          util. So a arte e o texto rolam; o rodape fica fixo embaixo
          (rodape-fixo). */}
      <ScrollView
        // `key` por passo: o passo novo nasce no topo. Quem rolou ate o fim do
        // anterior nao pode cair no meio do texto seguinte (o telefone pequeno
        // rola; o grande nao). Remontar e mais barato que um `scrollTo` — e o
        // `ref` do ScrollView do Gluestack nao tipa a instancia.
        key={passo}
        flex={1}
        bg="$brandBackground"
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        testID="onboarding-rolagem"
      >
        <RNAnimated.View style={[entrada, { flex: 1 }]}>
          <Box px={16} pt="$1" testID="onboarding-painel">
            {atual.opcoes ? (
              // No passo da pergunta o painel E o controle: as opcoes ficam
              // dentro dele, no mesmo lugar onde a arte dos outros passos esta.
              // Assim a tela nao muda de forma no meio da conversa.
              <VStack bg="$greenTint" borderRadius={28} p={14}>
                <EscolhaDoOnboarding
                  opcoes={atual.opcoes}
                  escolhida={escolha}
                  onEscolher={setEscolha}
                />
              </VStack>
            ) : (
              <Center
                height={alturaDoPainel}
                borderRadius={28}
                overflow="hidden"
                bg="$greenTint"
              >
                <Vinheta id={atual.id} />
              </Center>
            )}
          </Box>

          <VStack flex={1} px={16} pt="$6" gap="$3">
            <TituloMarcado titulo={titulo.titulo} destaque={titulo.destaque} />
            <Text
              testID="onboarding-frase"
              fontSize={fs(15)}
              lineHeight={fs(22)}
              color="$brandTextSecondary"
            >
              {frase}
            </Text>

            {/* A prova social fecha o ultimo passo: numero real, do lado do
                botao, no momento em que a pessoa decide entrar. */}
            {atual.id === "perto" && abertas > 0 && (
              <HStack gap="$2" alignItems="center" mt="$1" testID="onboarding-prova">
                <Users size={16} color={cores.textPrimary} />
                <Text fontFamily="$heading" fontSize={fs(13)} color="$brandTextPrimary">
                  {abertas === 1
                    ? "1 lugar aberto agora perto de você"
                    : `${abertas} lugares abertos agora perto de você`}
                </Text>
              </HStack>
            )}
          </VStack>
        </RNAnimated.View>
      </ScrollView>

      {/* Esta tela fica FORA do navegador (routes/index): nao ha tab bar nem
          cabecalho reservando as bordas. Sem as insets, no Android de ponta a
          ponta o "Entrar" nascia atras da barra de navegacao do celular e o
          toque nao chegava (Andre, 05/10, no aparelho).
          Fixo, fora da rolagem (entrar-atras-da-barra, Andre 09/10): dentro
          dela, o rodape descia ate a barra quando a inset chegava depois da
          primeira pintura. A inset ja vem pronta (initialMetrics no
          SafeAreaProvider) e o rodape nao depende do tamanho do conteudo. */}
      <VStack
        px={16}
        pt="$3"
        gap="$3"
        alignItems="center"
        style={{ paddingBottom: bottom + 32 }}
        testID="onboarding-rodape"
      >
        <Button title={atual.acao} onPress={continuar} testID="onboarding-cta" />

        {/* O par de botoes do ultimo passo e o mesmo da entrada do Partner
            (design-entrada, 17/10): duas pilulas da MESMA altura, a primaria e
            a secundaria. O espaco NAO fica reservado nos passos do meio: os 66
            px do par viravam um buraco no rodape e, no telefone pequeno,
            empurravam o titulo para fora da tela. O primario sobe uma vez, no
            ultimo passo, quando o rotulo e outro e a tela inteira ja mudou —
            nao e o mesmo toque repetido no mesmo lugar. */}
        {ultimo && (
          <Button
            title="Entrar"
            variant="outline"
            bg="$brandSurface"
            borderWidth="$0"
            $active-bg="$brandBorder"
            onPress={() => sair("login")}
            testID="onboarding-login"
          />
        )}

        {/* termos-sempre-no-rodape (André, 14/11): os links são o último elemento da tela, em todos os fronts. */}
        <VersaoDoApp testID="versao-entrada" />
        <LinksLegais />
      </VStack>
    </VStack>
  );
}
