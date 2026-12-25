import { useState, useCallback, useEffect, useRef } from "react";
import { ActivityIndicator, FlatList, TouchableOpacity, RefreshControl, TextInput, Platform, TextStyle, ScrollView } from "react-native";
import { useNavigation, useRoute, useScrollToTop, RouteProp } from "@react-navigation/native";
import { VStack, Box, Text, HStack, Center } from "@gluestack-ui/themed";
import { Search, SlidersHorizontal, ChevronRight, Zap, X } from "lucide-react-native";

import { AppNavigatorRoutesProps, AppRoutes } from "@routes/auth.routes";
import { Establishment, ServiceType } from "@domain/establishment/types";
import { filterEstablishments, filtrarComBusca } from "@domain/establishment/filter";
import { orderForHome } from "@domain/establishment/proximity";
import { serviceTypeLabel } from "@domain/establishment/serviceType";
import { primeiroNome } from "@domain/auth/displayName";
import { useBuscaDeLojas, useEstablishments, usePraOntem, useVitrinePaginada } from "@hooks/useEstablishments";
import { vitrinePaginada } from "@domain/establishment/paginacao";
import { ordenarPraOntem, rotuloPraOntem } from "@domain/establishment/praOntem";
import { LimparBusca } from "@components/LimparBusca";
import { ScreenHeader } from "@components/ScreenHeader";
import { useClientAttendances } from "@hooks/useAttendances";
import { useCardFechado } from "@hooks/useCardFechado";
import { useCampanhasAtivas } from "@hooks/useCampanhasAtivas";
import { CarrosselDeCampanhas } from "@components/CarrosselDeCampanhas";
import { useTema } from "@hooks/useTema";
import { useAuthStore } from "@stores/authStore";
import { useLocationStore } from "@stores/locationStore";
import { consumirGostoDoInicio } from "@stores/gostoDoInicio";
import { addressService } from "@services/addressService";
import { useQueueCountdown } from "@hooks/useQueueCountdown";
import { useMostraPosicao } from "@hooks/useMostraPosicao";
import { posicaoVisivel } from "@domain/queue/posicao";
import { useDoubleBackExit } from "@hooks/useDoubleBackExit";
import { SkeletonList } from "@components/Skeleton";
import { PlaceAvatar } from "@components/PlaceAvatar";
import { CardDaLoja } from "@components/CardDaLoja";
import { LiveDot } from "@components/LiveDot";
import { FilterSheet } from "@components/FilterSheet";
import { useFavoritesStore } from "@stores/favoritesStore";
import { usePedidoDeCorteStore } from "@stores/pedidoDeCorteStore";
import { PilulaVoltarAoTopo } from "@components/PilulaVoltarAoTopo";
import { TextoQueCabe } from "@components/TextoQueCabe";
import { usePilulaDeTopo } from "@hooks/usePilulaDeTopo";
import { textoDaHora } from "@domain/establishment/fusoDaLoja";
import { formatWaitTime } from "@domain/queue/types";
import { fs } from "@stores/fonteStore";
import { marcarPosicaoNaLista } from "@domain/establishment/posicaoNaLista";

/** Largura que o nome do "Recentes" pede antes de "Repetir" e o X passarem para a linha de baixo. */
const LARGURA_MINIMA_DO_NOME = 135;

// [marca-vupth] Saudacao por horario do dia (Pencil CLIENT · 06 Home).
function greetingForHour(hour: number): string {
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

// O <input> do navegador traz borda e anel de foco proprios, que roubam a altura
// do campo — o mesmo reset do Partner (nw/Input, RESET_WEB).
// `outlineStyle: "none"` existe no CSS mas nao no tipo do React Native — o cast
// e o mesmo que o Partner faz.
const RESET_WEB = (Platform.OS === "web"
  ? { outlineStyle: "none", outlineWidth: 0, borderWidth: 0 }
  : null) as unknown as TextStyle | null;

// "há N dias/semanas/meses" — so usado no card "Recentes", nao vale um
// util compartilhado ainda (uso unico).
function timeAgoLabel(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return "hoje";
  if (days === 1) return "ontem";
  if (days < 7) return `há ${days} dias`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `há ${weeks} semana${weeks > 1 ? "s" : ""}`;
  const months = Math.floor(days / 30);
  return `há ${months} ${months > 1 ? "meses" : "mês"}`;
}


// As categorias da faixa do Inicio, na ordem em que o cliente mais procura.
const CATEGORIAS_DA_FAIXA: ServiceType[] = ["BARBER", "BEAUTY_SALON", "NAIL_SALON", "EYEBROW", "SPA", "CLINIC"];

function PilulaDeFiltro({
  ativa,
  onPress,
  rotulo,
  icone,
  testID,
  accessibilityLabel,
}: {
  ativa: boolean;
  onPress: () => void;
  rotulo: string;
  icone?: React.ReactNode;
  testID: string;
  accessibilityLabel: string;
}) {
  const { cores, escuro } = useTema();
  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: ativa }}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      <HStack
        bg={ativa ? "$selecionado" : "$brandSurface"}
        borderWidth={!ativa && escuro ? 1 : 0}
        borderColor="$brandBorder"
        borderRadius="$full"
        gap={6}
        px={12}
        py={7}
        alignItems="center"
      >
        {icone}
        <Text
          fontFamily={ativa ? "$display" : "$body"}
          fontSize={fs(13)}
          color={ativa ? (escuro ? "$onGreen" : "$brandGreen") : cores.textSecondary}
        >
          {rotulo}
        </Text>
      </HStack>
    </TouchableOpacity>
  );
}

export function Home() {
  const [search, setSearch] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<ServiceType | "ALL">("ALL");
  const [showFilter, setShowFilter] = useState(false);
  // "Pra ontem" (Andre, 26/09): quem tem compromisso e precisa cortar ja ve so
  // as lojas abertas e livres, de quem atende primeiro, contando o caminho.
  const [praOntem, setPraOntem] = useState(false);

  const navigation = useNavigation<AppNavigatorRoutesProps>();
  // Tocar na aba JA ATIVA volta ao topo da lista (Andre, 18/09): e o gesto que
  // todo app de lista tem, e o caminho natural de quem desceu demais. O
  // `useScrollToTop` do React Navigation ja faz o combinado com o partner —
  // sobe com animacao e, se ja estiver no topo, nao faz nada.
  const listaRef = useRef<FlatList<Establishment>>(null);
  useScrollToTop(listaRef as never);
  const pilula = usePilulaDeTopo();
  const route = useRoute<RouteProp<AppRoutes, "home">>();
  // Lista paginada (03/10): a vitrine vem de 20 em 20, e a categoria vai ao servidor (CLI-18, 14/11); com
  // busca, a lista inteira, filtrada aqui como antes.
  const paginada = vitrinePaginada({ busca: search, praOntem });
  const vitrine = useVitrinePaginada(paginada, selectedFilter);
  const todas = useEstablishments(!praOntem && !paginada);
  // busca-alem-do-teto (04/11): o nome tambem vai ao servidor (a vitrine tem teto de 200 lojas).
  const daBusca = useBuscaDeLojas(search, !praOntem).data;
  const livres = usePraOntem(praOntem);
  const { data: establishments = [], isLoading, isError, refetch, isRefetching } = praOntem
    ? livres
    : paginada
      ? vitrine
      : todas;
  // DEC-148: a lista aberta do disco ainda nao foi confirmada pelo Backend nesta abertura (o "Pra ontem" nunca vem do disco).
  const frescos = praOntem ? true : paginada ? vitrine.frescos : todas.frescos;
  const carregarMais = useCallback(() => {
    if (paginada && vitrine.hasNextPage && !vitrine.isFetchingNextPage) vitrine.fetchNextPage();
  }, [paginada, vitrine]);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  const { activeQueue, remaining, isInQueue, isLate } = useQueueCountdown();
  // "Faltam N" so com o profissional deixando mostrar (fonte unica, 05/09).
  const mostraPosicao = useMostraPosicao(activeQueue?.establishmentId, activeQueue?.professionalId);
  const posicao = posicaoVisivel(activeQueue?.position, mostraPosicao);
  const pedidosDeCorte = usePedidoDeCorteStore((s) => s.pedidos);
  // "Recentes": ultimo atendimento CONCLUIDO de verdade. O backend nao tem
  // "favorito", entao usamos o historico. Sem historico, a secao nao aparece.
  // So o ultimo interessa: uma pagina de 1 (teto-de-busca-12-meses, CLI-18), nao o historico inteiro.
  const { data: history = [] } = useClientAttendances({ status: "FINISHED" }, 1);
  const lastVisit = history[0];
  const { cores, escuro } = useTema();
  const campanhas = useCampanhasAtivas();
  const repetirFechado = useCardFechado(lastVisit ? `repetir_${lastVisit.id}` : null);

  // Home é a raiz do stack: evita que um único "voltar" do Android feche o app.
  useDoubleBackExit();

  // Filtro vindo da aba Serviços (navigate("home", { filter })).
  const filterParam = route.params?.filter;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (filterParam) setSelectedFilter(filterParam);
  }, [filterParam]);

  // gosto-do-inicio (onboarding, 24/11): a categoria que a pessoa escolheu na
  // apresentacao vale para o PRIMEIRO Inicio — e so para ele. A escolha e
  // consumida ao ler (nao persiste): amanha o app abre sem filtro que ninguem
  // pediu de novo, e o chip da faixa continua sendo o unico jeito de filtrar.
  useEffect(() => {
    const gosto = consumirGostoDoInicio();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (gosto !== "ALL") setSelectedFilter(gosto);
  }, []);

  // Ordena por proximidade (bairro→cidade→resto) quando o cliente definiu uma
  // localização; senão, ordem padrão (menor espera).
  const location = useLocationStore((s) => s.location);
  const locationResolved = useLocationStore((s) => s.resolved);
  const setLocation = useLocationStore((s) => s.setLocation);
  const accessToken = useAuthStore((s) => s.accessToken);

  // Polimento: cliente logado sem localidade ainda resolvida → usa o endereço
  // principal dele automaticamente. Uma vez por sessão; quem limpou o filtro
  // ("Ver todos") já está `resolved` e não tem a localidade de volta sozinho.
  const didAutoLocate = useRef(false);
  useEffect(() => {
    if (didAutoLocate.current || !isAuthenticated || !accessToken || locationResolved) return;
    didAutoLocate.current = true;
    addressService
      .getMain(accessToken)
      .then(({ data }) => {
        if (data?.city) {
          setLocation({ city: data.city, neighborhood: data.neighborhood, state: data.state });
        }
      })
      .catch(() => {});
  }, [isAuthenticated, accessToken, locationResolved, setLocation]);

  // GPS: quando ha coordenadas, `useEstablishments` ja pediu a lista com
  // `lat`/`lng` e o BACKEND devolveu ordenada por distancia — nao reordenamos.
  const coords = useLocationStore((s) => s.coords);
  // Favoritos sobem ao topo — e o que faz o coracao da tela da loja valer
  // alguma coisa (do contrario ele preenche um icone e nao muda nada).
  const favoriteIds = useFavoritesStore((s) => s.ids);
  const filteredEstablishments = praOntem
    ? ordenarPraOntem(filterEstablishments(establishments, search, selectedFilter))
    : orderForHome(
        filtrarComBusca(establishments, daBusca, search, selectedFilter),
        coords != null,
        location,
        favoriteIds,
      );

  const onRefresh = useCallback(() => {
    refetch();
  }, [refetch]);

  // Estavel entre renders: e o que deixa a linha memorizada nao redesenhar.
  const lojasRef = useRef<Establishment[]>([]);
  useEffect(() => {
    lojasRef.current = filteredEstablishments;
  }, [filteredEstablishments]);
  const handleEstablishmentPress = useCallback(
    (establishment: Establishment) => {
      // posicao-na-lista (DEC-176): a posicao da loja na lista vai na busca dela, so como metrica.
      marcarPosicaoNaLista(establishment.id, lojasRef.current.findIndex((e) => e.id === establishment.id));
      navigation.navigate("establishmentDetail", { establishmentId: establishment.id, origem: "busca" });
    },
    [navigation],
  );
  const renderLoja = useCallback(
    ({ item }: { item: Establishment }) => (
      <Box px={16}>
        <CardDaLoja
          establishment={item}
          distanceKm={item.distance_km ?? null}
          semGps={coords == null}
          destaque={praOntem ? rotuloPraOntem(item) : null}
          volatilPendente={!frescos}
          onPress={handleEstablishmentPress}
        />
      </Box>
    ),
    [handleEstablishmentPress, praOntem, coords, frescos],
  );

  // Sem nome cadastrado, cai no apelido do e-mail — NUNCA no texto de
  // visitante. "Estabelecimentos" e o que quem nao entrou ve; usar o mesmo
  // titulo pra quem entrou fazia o login parecer que nao funcionou (aconteceu
  // no teste visual de 2026-08-26). Ver `domain/auth/displayName`.
  const firstName = primeiroNome(user);

  return (
    <VStack flex={1} bg="$brandBackground">
      {/* A Home ROLA INTEIRA. Antes, tudo daqui até "Perto de você" ficava FORA
          da lista — saudação, busca, card da fila e Recentes ficavam colados no
          topo e só os estabelecimentos rolavam, o que dava a sensação de uma
          página presa com uma janelinha rolando dentro. Agora tudo é
          `ListHeaderComponent`: um scroll só, do topo ao fim. */}
      <FlatList
        ref={listaRef}
        onScroll={pilula.onScroll}
        onLayout={pilula.onLayout}
        scrollEventThrottle={32}
        data={isLoading || isError ? [] : filteredEstablishments}
        keyExtractor={(item) => item.id}
        onEndReached={carregarMais}
        onEndReachedThreshold={0.5}
        ListFooterComponent={
          paginada && vitrine.isFetchingNextPage ? (
            <ActivityIndicator color={cores.textPrimary} style={{ paddingVertical: 16 }} testID="carregando-mais-lojas" />
          ) : null
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 20 }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={onRefresh}
            colors={[cores.textPrimary]}
            tintColor={cores.textPrimary}
          />
        }
        // limpar-a-busca (DEC-369): sem isto, com o teclado aberto, o 1o toque no X so fecharia o teclado.
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <>
      {/* A saudacao e o TITULO da Home, nao um par sobreposto: como eyebrow
          (linha pequena por cima) ela empurrava o nome pra baixo e a Home
          comecava numa altura diferente de todas as outras telas. */}
      <Box px={16}>
        <ScreenHeader
          root
          title={
            isAuthenticated && firstName
              ? `${greetingForHour(new Date().getHours())}, ${firstName}`
              : "Estabelecimentos"
          }
          action={
            isAuthenticated ? (
              // O avatar vai DIRETO pra aba Perfil. Antes ele abria uma tela
              // intermediaria (`Profile`) cujos dois atalhos — "Atendimentos" e
              // "Configuracoes" — ja eram abas da barra de baixo: o avatar
              // levava a uma tela cujo trabalho era te mandar pra outra tela.
              <TouchableOpacity
                onPress={() =>
                  navigation.getParent()?.navigate("settingsTab", { screen: "settings" })
                }
                testID="profile-icon"
              >
                <PlaceAvatar name={firstName ?? "?"} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={() => navigation.navigate("signUp", {})}>
                <Text fontFamily="$display" fontSize={fs(14)} fontWeight="$bold" color="$brandTextPrimary">
                  Cadastrar
                </Text>
              </TouchableOpacity>
            )
          }
        />
      </Box>

      {/* Busca */}
      <Box px={16} pt={16}>
        {/* 🔴 Andre, 24/09: "o texto fica espremido no input de buscar". O campo
            tinha `padding: 0` e nenhuma altura: no Android a caixa ficava do
            tamanho do glifo e cortava acento e descendente; na web o <input> do
            navegador ainda trazia borda e anel de foco proprios. Agora: altura
            minima no campo, altura de linha, sem o respiro de fonte do Android,
            e o mesmo reset de web do Partner (b829ad5). */}
        <HStack
          bg="$brandSurface"
          borderRadius="$full"
          gap={10}
          px={16}
          minHeight={50}
          alignItems="center"
        >
          <Search size={18} color={cores.textSecondary} />
          <Box flex={1}>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Buscar serviço ou lugar"
              placeholderTextColor={cores.textSecondary}
              style={[
                {
                  fontFamily: "Inter_400Regular",
                  fontSize: fs(15),
                  lineHeight: fs(20),
                  color: cores.textPrimary,
                  paddingVertical: 12,
                  paddingHorizontal: 0,
                  includeFontPadding: false,
                  textAlignVertical: "center",
                },
                RESET_WEB,
              ]}
              returnKeyType="search"
              testID="busca-home"
            />
          </Box>
          <LimparBusca texto={search} aoLimpar={() => setSearch("")} />
          {/* Era um icone SOLTO: parecia botao e nao fazia nada (QA Alexia).
              Agora abre o filtro e MOSTRA quando ha um ativo — lista filtrada
              sem indicacao visivel e o usuario achando que sumiu loja. */}
          <TouchableOpacity
            onPress={() => setShowFilter(true)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={
              selectedFilter === "ALL"
                ? "Filtrar por categoria"
                : `Filtro ativo: ${serviceTypeLabel(selectedFilter)}. Tocar para mudar`
            }
            testID="open-filter"
          >
            <Box
              bg={selectedFilter === "ALL" ? "transparent" : "$selecionado"}
              borderRadius="$full"
              px={selectedFilter === "ALL" ? 0 : 8}
              py={selectedFilter === "ALL" ? 0 : 6}
            >
              <SlidersHorizontal
                size={18}
                color={selectedFilter === "ALL" ? cores.textPrimary : cores.onSelecionado}
              />
            </Box>
          </TouchableOpacity>
        </HStack>
      </Box>

      {/* "Pra ontem" e as categorias numa faixa so, que rola de lado (Andre,
          26/09: "volte os filtros ao lado do pra ontem" e "diminua a pilula").
          Tocar na categoria ativa desliga o filtro. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, gap: 8 }}
      >
        <PilulaDeFiltro
          ativa={praOntem}
          onPress={() => setPraOntem((v) => !v)}
          accessibilityLabel={
            praOntem
              ? "Pra ontem ligado: só lojas abertas e livres. Tocar para ver todas"
              : "Pra ontem: tenho um compromisso e preciso ser atendido já"
          }
          testID="pra-ontem"
          icone={<Zap size={13} color={praOntem ? (escuro ? cores.onGreen : cores.green) : cores.textSecondary} />}
          rotulo="Pra ontem"
        />
        {CATEGORIAS_DA_FAIXA.map((c) => (
          <PilulaDeFiltro
            key={c}
            ativa={selectedFilter === c}
            onPress={() => setSelectedFilter((atual) => (atual === c ? "ALL" : c))}
            accessibilityLabel={`Filtrar por ${serviceTypeLabel(c)}`}
            testID={`filtro-${c}`}
            rotulo={serviceTypeLabel(c)}
          />
        ))}
      </ScrollView>

      <CarrosselDeCampanhas campanhas={campanhas} />

      {/* Fila ativa. O atrasado (LATE) tambem: ele segue na fila — sem o card,
          o Inicio dizia que nao havia nada, e o teste de 25/09 leu "acabou". */}
      {(isInQueue || isLate) && activeQueue && (
        <Box px={16} pt={20}>
          <TouchableOpacity
            testID="card-da-fila"
            onPress={() =>
              navigation.navigate("queueStatus", {
                professionalId: activeQueue.professionalId,
                professionalName: activeQueue.professionalName,
                establishmentId: activeQueue.establishmentId,
                establishmentName: activeQueue.establishmentName,
                estimatedWaitMinutes: activeQueue.estimatedMinutes ?? undefined,
                serviceItemIds: [],
              })
            }
          >
            <VStack bg="$brandGreen" borderRadius={24} gap={14} p={20}>
              <HStack justifyContent="space-between" alignItems="center">
                <Text
                  fontFamily="$body"
                  fontSize={fs(12)}
                  fontWeight="$bold"
                  letterSpacing={0.8}
                  color="$onGreen"
                >
                  {isLate ? "VOCÊ FOI CHAMADO" : "VOCÊ ESTÁ NA FILA"}
                </Text>
                <HStack
                  // tema-fixo: a pilula e o forest sobre o card verde, igual nos dois temas.
                  bg="$forest"
                  borderRadius="$full"
                  gap={6}
                  px={12}
                  py={6}
                  alignItems="center"
                >
                  <LiveDot size={8} color={cores.green} />
                  <Text fontFamily="$display" fontSize={fs(12)} fontWeight="$bold" color="$brandGreen">
                    Ao vivo
                  </Text>
                </HStack>
              </HStack>
              <HStack gap={16} alignItems="center">
                <VStack flex={1}>
                  {/* Uma linha que ENCOLHE em tela estreita: quebrava no meio da palavra ("Calculand" / "o..."). */}
                  <TextoQueCabe
                    fontFamily="$display"
                    fontSize={fs(46)}
                    fontWeight="$extrabold"
                    letterSpacing={-2}
                    lineHeight={fs(46)}
                    color="$onGreen"
                  >
                    {/* Posicao real (GET wait-time). Ate o 1o poll chegar, cai no
                        tempo — nunca inventa um numero de pessoas. */}
                    {posicao != null
                      ? posicao <= 1
                        ? "É a sua vez"
                        : `Faltam ${posicao - 1}`
                      : remaining == null
                        ? "Calculando..."
                        : formatWaitTime(remaining)}
                  </TextoQueCabe>
                  <Text fontFamily="$body" fontSize={fs(14)} color="$onGreen">
                    {remaining == null ? "" : `~${formatWaitTime(remaining)} · `}
                    {activeQueue.establishmentName}
                  </Text>
                </VStack>
                <ChevronRight size={24} color={cores.onGreen} />
              </HStack>
            </VStack>
          </TouchableOpacity>
        </Box>
      )}

      {/* Pedido de corte esperando resposta. Sem isto o cliente pedia e ficava no
          escuro ate o fim dos 5 minutos (teste de 25/09); o desfecho chega em
          aviso pelo usePedidoDeCorte. */}
      {pedidosDeCorte.map((p) => (
        <Box px={16} pt={20} key={p.id}>
          <VStack bg="$brandSurface" borderRadius={24} gap={6} p={20} testID="pedido-de-corte">
            <Text
              fontFamily="$body"
              fontSize={fs(12)}
              fontWeight="$bold"
              letterSpacing={0.8}
              color="$brandTextPrimary"
            >
              PEDIDO DE ATENDIMENTO ENVIADO
            </Text>
            <Text fontFamily="$display" fontSize={fs(18)} letterSpacing={-0.4} color="$brandTextPrimary">
              Aguardando {p.professionalName || "o profissional"} responder
            </Text>
            <Text fontFamily="$body" fontSize={fs(14)} color="$brandTextSecondary">
              {p.establishmentName ? `${p.establishmentName} · ` : ""}
              {/* Pedido para outro dia (DEC-27): sem prazo — ele decide quando abrir a agenda. */}
              {p.expiraEm != null ? `resposta até ${textoDaHora(p.expiraEm, p.time_zone)}` : "o profissional responde quando abrir a agenda"}
            </Text>
          </VStack>
        </Box>
      ))}

      {/* Recentes */}
      {lastVisit && !repetirFechado.fechado && (
        <VStack px={16} pt={22} gap={12}>
          <Text
            fontFamily="$display"
            fontSize={fs(17)}
            fontWeight="$bold"
            letterSpacing={-0.3}
            color="$brandTextPrimary"
          >
            Recentes
          </Text>
          <TouchableOpacity
            onPress={() =>
              navigation.navigate("establishmentDetail", {
                establishmentId: lastVisit.establishmentId,
                origem: "recentes",
              })
            }
          >
            {/* Em tela estreita a linha QUEBRA: o nome pede ao menos LARGURA_MINIMA_DO_NOME e "Repetir" e o X (um grupo so)
                descem para a linha de baixo. Antes o nome dividia a linha (`flex={1}`, base 0) com a pilula e o X e, a 360 px,
                ficava numa coluna de ~100 px, quebrando em 4 linhas curtas. */}
            <HStack bg="$brandSurface" borderRadius={18} gap={14} p={14} alignItems="center" flexWrap="wrap">
              <PlaceAvatar name={lastVisit.professionalName} bg="$accentPeach" />
              <VStack flexGrow={1} flexShrink={1} flexBasis={LARGURA_MINIMA_DO_NOME} gap={3}>
                <Text fontFamily="$display" fontSize={fs(15)} fontWeight="$bold" color="$brandTextPrimary">
                  {lastVisit.professionalName}
                  {lastVisit.services?.length
                    ? ` · ${lastVisit.services.map((s) => s.customName).join(" + ")}`
                    : ""}
                </Text>
                {timeAgoLabel(lastVisit.endTime ?? lastVisit.scheduledTime) && (
                  <Text fontFamily="$body" fontSize={fs(13)} color="$brandTextSecondary">
                    Última vez {timeAgoLabel(lastVisit.endTime ?? lastVisit.scheduledTime)}
                  </Text>
                )}
              </VStack>
              <HStack gap={14} alignItems="center" marginLeft="auto">
                <Box
                  // tema-fixo: o "Repetir" e a pilula forest com texto verde, igual nos dois temas.
                  bg="$forest"
                  borderRadius="$full"
                  px={14}
                  py={9}
                >
                  <Text fontFamily="$display" fontSize={fs(13)} fontWeight="$bold" color="$brandGreen">
                    Repetir
                  </Text>
                </Box>
                <TouchableOpacity
                  onPress={repetirFechado.fechar}
                  hitSlop={8}
                  accessibilityLabel="Fechar"
                  testID="repetir-fechar"
                >
                  <X size={16} color={cores.textSecondary} />
                </TouchableOpacity>
              </HStack>
            </HStack>
          </TouchableOpacity>
        </VStack>
      )}

      {/* A secao lista o que esta PERTO, aberto ou nao — a ordem e distancia
          pura (decisao do Andre, 2026-08-06). "Livres agora" prometia so as
          abertas e listava fechada logo abaixo; quem diz quem esta aberto e a
          tag de cada linha. */}
        <VStack px={16} pt={22} gap={12}>
        <HStack justifyContent="space-between" alignItems="center">
          <Text
            fontFamily="$display"
            fontSize={fs(17)}
            fontWeight="$bold"
            letterSpacing={-0.3}
            color="$brandTextPrimary"
          >
            {praOntem ? "Pra ontem" : "Perto de você"}
          </Text>
          {/* Leva a lista cheia (Pencil CLIENT · 07), carregando o filtro de
              categoria que estiver ativo aqui. Antes apontava para a propria
              Home — era um link morto. */}
          {praOntem ? (
            <TouchableOpacity onPress={() => setPraOntem(false)} testID="pra-ontem-sair">
              <Text fontFamily="$body" fontSize={fs(14)} fontWeight="$semibold" color="$brandTextSecondary">
                Ver todas
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => navigation.navigate("establishmentList", { filter: selectedFilter })}
              testID="see-all"
            >
              <Text fontFamily="$body" fontSize={fs(14)} fontWeight="$semibold" color="$brandTextSecondary">
                Ver todos
              </Text>
            </TouchableOpacity>
          )}
        </HStack>
        {praOntem && (
          <Text fontFamily="$body" fontSize={fs(13)} color="$brandTextSecondary">
            {coords
              ? "Abertas agora, de quem te atende primeiro — já contando o caminho até lá."
              : "Abertas agora, da menor espera. Ligue a localização para contar o caminho."}
          </Text>
        )}
        </VStack>
          </>
        }
        renderItem={renderLoja}
        // Desenha a primeira dobra ja e o resto em lotes, conforme rola (Andre,
        // 18/09). Com 59 lojas em producao, desenhar tudo de uma vez segurava a
        // tela; a paginacao da chamada e a outra metade, do Backend.
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        updateCellsBatchingPeriod={50}
        windowSize={7}
        removeClippedSubviews={Platform.OS === "android"}
        ListEmptyComponent={
          isLoading ? (
            <Box px={16}>
              <SkeletonList count={4} />
            </Box>
          ) : isError ? (
            <Center mt={40}>
              <Text color="$brandDanger">Erro ao carregar estabelecimentos</Text>
            </Center>
          ) : (
            <Center mt={40}>
              <Text color="$brandTextSecondary">
                {praOntem ? "Nenhuma loja aberta e livre agora" : "Nenhum estabelecimento encontrado"}
              </Text>
            </Center>
          )
        }
      />

      <FilterSheet
        visible={showFilter}
        value={selectedFilter}
        onSelect={setSelectedFilter}
        onClose={() => setShowFilter(false)}
      />
      <PilulaVoltarAoTopo
        visivel={pilula.visivel}
        onPress={() => listaRef.current?.scrollToOffset({ offset: 0, animated: true })}
      />
    </VStack>
  );
}
